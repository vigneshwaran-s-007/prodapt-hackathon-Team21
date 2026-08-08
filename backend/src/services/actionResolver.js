// server/src/services/actionResolver.js — maps AI parsed params to DB entities via Repositories
const userRepository = require('../repositories/userRepository');
const showRepository = require('../repositories/showRepository');
const seatRepository = require('../repositories/seatRepository');
const cacheService = require('./cacheService');

/**
 * Resolves a date string or day name to a YYYY-MM-DD date string.
 * Uses today's date as a reference.
 */
function resolveDateFromDay(dayStr) {
  if (!dayStr) return null;
  const today = new Date();
  const day = dayStr.toLowerCase().trim();

  if (day === 'today') {
    return today.toISOString().split('T')[0];
  }
  if (day === 'tomorrow') {
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  }

  const daysOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const targetDayIndex = daysOfWeek.indexOf(day);
  if (targetDayIndex !== -1) {
    const currentDayIndex = today.getDay();
    let diff = targetDayIndex - currentDayIndex;
    if (diff < 0) diff += 7; // Nearest upcoming day
    
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + diff);
    return targetDate.toISOString().split('T')[0];
  }

  return null;
}

/**
 * Main Action Resolver class
 */
class ActionResolver {
  /**
   * Resolves raw parsed AI parameters into a database-verified directive.
   * 
   * @param {Object} parsedIntent — { intent, params }
   * @param {Object} context — Additional UI state/user coordinates
   * @param {Object} userPreferences — User preference settings from database
   * @returns {Promise<Object>} — { action, showId?, suggestedSeatIds? }
   */
  async resolve(parsedIntent, context = {}, userPreferences = null) {
    const { intent, params = {} } = parsedIntent;

    if (intent === 'filter_showcase') {
      return {
        action: 'filter_showcase',
        genre: params.genre || null,
        language: params.language || null
      };
    }

    if (intent === 'suggest_theatre') {
      return {
        action: 'suggest_theatre',
        lat: context.lat || null,
        lng: context.lng || null
      };
    }

    if (intent === 'navigate_to_seatmap') {
      let showId = null;

      // 1. Check if context already has a showId (user is already looking at it)
      if (context.seatSelectionContext && context.seatSelectionContext.showId) {
        showId = Number(context.seatSelectionContext.showId);
      }

      // 2. Resolve cheapest Friday evening show if specified
      const isCheapestFriday = params.optimize === 'cost' && 
                               (params.day === 'Friday' || (params.day && params.day.toLowerCase() === 'friday')) &&
                               params.time_pref === 'evening';

      if (!showId && isCheapestFriday) {
        // Query guaranteed cheapest Friday evening show via Repository
        const resolvedShow = await showRepository.getCheapestFridayEveningShow();
        if (resolvedShow) {
          showId = resolvedShow.id;
        }
      }

      // 3. Resolve show ID based on movie, day, time_pref via Repository
      if (!showId) {
        const targetDate = resolveDateFromDay(params.day);
        const resolvedShow = await showRepository.findShowByCriteria(
          params.movie_title,
          targetDate,
          params.time_pref,
          params.optimize
        );
        if (resolvedShow) {
          showId = resolvedShow.id;
        } else {
          // Fallback to first now_showing show in database
          const fallbackShow = await showRepository.findShowByCriteria(null, null, null, 'date');
          if (fallbackShow) {
            showId = fallbackShow.id;
          }
        }
      }

      // If we still don't have a show ID, we cannot navigate
      if (!showId) {
        return { action: 'unknown' };
      }

      // 4. Resolve seats if requested or we have a count
      const seatCount = params.count || (context.seatSelectionContext && context.seatSelectionContext.count) || 0;
      let suggestedSeatIds = [];

      if (seatCount > 0) {
        suggestedSeatIds = await this.suggestSeats(showId, seatCount, userPreferences, params.seat_type);
      }

      return {
        action: 'navigate_to_seatmap',
        showId,
        suggestedSeatIds
      };
    }

    return { action: 'unknown' };
  }

  /**
   * Seat scoring and selection algorithm.
   */
  async suggestSeats(showId, count, userPrefs = null, requestedSeatType = null) {
    // 1. Fetch user preferences or set defaults
    const prefs = userPrefs || {
      seat_position: 'middle',
      seat_side: 'center',
      budget_tier: 'regular'
    };

    const targetSeatType = requestedSeatType || prefs.budget_tier;

    // 2. Fetch all seats for the show via Repository
    const allSeats = await seatRepository.getSeatsByShowId(showId);

    // 3. Fetch booked seat IDs via Repository
    const bookedSeatIds = new Set(await seatRepository.getBookedSeatIds(showId));

    // 4. Filter free seats and check cache holds in parallel
    const freeSeats = [];
    const holdPromises = allSeats.map(async (seat) => {
      if (bookedSeatIds.has(Number(seat.id))) return;

      const holdKey = `hold:show:${showId}:seat:${seat.id}`;
      const heldByUser = await cacheService.get(holdKey);
      
      if (!heldByUser) {
        freeSeats.push(seat);
      }
    });

    await Promise.all(holdPromises);

    if (freeSeats.length === 0) return [];

    // 5. Score free seats
    const scoredSeats = freeSeats.map(seat => {
      let score = 100;

      // Budget tier / Seat Type match
      if (seat.seat_type === targetSeatType) {
        score += 50;
      }

      // Position match (row mapping)
      const rowChar = seat.row.toUpperCase();
      let position = 'middle';
      if (['A', 'B', 'C'].includes(rowChar)) position = 'front';
      else if (['H', 'I', 'J'].includes(rowChar)) position = 'back';

      if (position === prefs.seat_position) {
        score += 30;
      }

      // Side match
      const isAisle = [1, 2, 9, 10].includes(Number(seat.number));
      const targetSide = isAisle ? 'aisle' : 'center';

      if (targetSide === prefs.seat_side) {
        score += 20;
      }

      // Screen center bonus (middle seat numbers 5 & 6)
      if ([5, 6].includes(Number(seat.number))) {
        score += 10;
      }

      return { ...seat, score };
    });

    // 6. Try to find contiguous seats in the same row
    if (count > 1) {
      // Group seats by row
      const seatsByRow = {};
      for (const seat of scoredSeats) {
        if (!seatsByRow[seat.row]) seatsByRow[seat.row] = [];
        seatsByRow[seat.row].push(seat);
      }

      let bestContiguousBlock = null;
      let highestBlockScore = -1;

      for (const row in seatsByRow) {
        // Sort seats by number
        const rowSeats = seatsByRow[row].sort((a, b) => a.number - b.number);

        // Find blocks of adjacent seats
        for (let i = 0; i <= rowSeats.length - count; i++) {
          const candidateBlock = rowSeats.slice(i, i + count);
          
          // Verify if they are contiguous (differences in seat numbers are 1)
          let isContiguous = true;
          for (let j = 0; j < count - 1; j++) {
            if (candidateBlock[j + 1].number - candidateBlock[j].number !== 1) {
              isContiguous = false;
              break;
            }
          }

          if (isContiguous) {
            // Score block as sum of seat scores
            const blockScore = candidateBlock.reduce((sum, s) => sum + s.score, 0);
            if (blockScore > highestBlockScore) {
              highestBlockScore = blockScore;
              bestContiguousBlock = candidateBlock;
            }
          }
        }
      }

      if (bestContiguousBlock) {
        return bestContiguousBlock.map(s => s.id);
      }
    }

    // 7. Fallback: Sort individually and pick top N
    scoredSeats.sort((a, b) => b.score - a.score);
    return scoredSeats.slice(0, count).map(s => s.id);
  }
}

module.exports = new ActionResolver();
