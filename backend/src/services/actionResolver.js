const showRepo = require('../repositories/ai.showRepo');
const seatRepo = require('../repositories/ai.seatRepo');
const cacheService = require('./cacheService');

function resolveDateFromDay(dayStr) {
  if (!dayStr) return null;
  const today = new Date();
  const day = dayStr.toLowerCase().trim();
  if (day === 'today') return today.toISOString().split('T')[0];
  if (day === 'tomorrow') {
    const d = new Date(today); d.setDate(today.getDate() + 1);
    return d.toISOString().split('T')[0];
  }
  const days = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  const idx = days.indexOf(day);
  if (idx !== -1) {
    let diff = idx - today.getDay();
    if (diff < 0) diff += 7;
    const d = new Date(today); d.setDate(today.getDate() + diff);
    return d.toISOString().split('T')[0];
  }
  return null;
}

class ActionResolver {
  async resolve(parsedIntent, context = {}, userPreferences = null) {
    const { intent, params = {} } = parsedIntent;

    if (intent === 'filter_showcase') return { action: 'filter_showcase', genre: params.genre || null, language: params.language || null };
    if (intent === 'suggest_theatre') return { action: 'suggest_theatre', lat: context.lat || null, lng: context.lng || null };

    if (intent === 'navigate_to_seatmap') {
      let showId = context.seatSelectionContext?.showId ? Number(context.seatSelectionContext.showId) : null;

      const isCheapestFriday = params.optimize === 'cost' && params.day?.toLowerCase() === 'friday' && params.time_pref === 'evening';
      if (!showId && isCheapestFriday) {
        const s = await showRepo.getCheapestFridayEveningShow();
        if (s) showId = s.id;
      }
      if (!showId) {
        const s = await showRepo.findShowByCriteria(params.movie_title, resolveDateFromDay(params.day), params.time_pref, params.optimize);
        if (s) showId = s.id;
        else {
          const fb = await showRepo.findShowByCriteria(null, null, null, 'date');
          if (fb) showId = fb.id;
        }
      }
      if (!showId) return { action: 'unknown' };

      const count = params.count || context.seatSelectionContext?.count || 0;
      const suggestedSeatIds = count > 0 ? await this.suggestSeats(showId, count, userPreferences, params.seat_type) : [];
      return { action: 'navigate_to_seatmap', showId, suggestedSeatIds };
    }

    return { action: 'unknown' };
  }

  async suggestSeats(showId, count, userPrefs, requestedSeatType) {
    const prefs = userPrefs || { seat_position: 'middle', seat_side: 'center', budget_tier: 'regular' };
    const targetType = requestedSeatType || prefs.budget_tier;
    const allSeats = await seatRepo.getSeatsByShowId(showId);
    const bookedIds = new Set(await seatRepo.getBookedSeatIds(showId));

    const freeSeats = [];
    await Promise.all(allSeats.map(async (seat) => {
      if (bookedIds.has(Number(seat.id))) return;
      const held = await cacheService.get(`hold:show:${showId}:seat:${seat.id}`);
      if (!held) freeSeats.push(seat);
    }));
    if (!freeSeats.length) return [];

    const scored = freeSeats.map((seat) => {
      let score = 100;
      if (seat.seat_type === targetType) score += 50;
      const row = seat.row.toUpperCase();
      const pos = ['A','B','C'].includes(row) ? 'front' : ['H','I','J'].includes(row) ? 'back' : 'middle';
      if (pos === prefs.seat_position) score += 30;
      const isAisle = [1,2,9,10].includes(Number(seat.number));
      if ((isAisle ? 'aisle' : 'center') === prefs.seat_side) score += 20;
      if ([5,6].includes(Number(seat.number))) score += 10;
      return { ...seat, score };
    });

    if (count > 1) {
      const byRow = {};
      for (const s of scored) { (byRow[s.row] = byRow[s.row] || []).push(s); }
      let best = null, bestScore = -1;
      for (const row of Object.values(byRow)) {
        row.sort((a, b) => a.number - b.number);
        for (let i = 0; i <= row.length - count; i++) {
          const block = row.slice(i, i + count);
          const contiguous = block.every((s, j) => j === 0 || s.number - block[j-1].number === 1);
          if (contiguous) {
            const bs = block.reduce((sum, s) => sum + s.score, 0);
            if (bs > bestScore) { bestScore = bs; best = block; }
          }
        }
      }
      if (best) return best.map((s) => s.id);
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, count).map((s) => s.id);
  }
}

module.exports = new ActionResolver();
