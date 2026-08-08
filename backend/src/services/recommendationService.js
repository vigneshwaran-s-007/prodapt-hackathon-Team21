// server/src/services/recommendationService.js — recommendation engine using Repositories and CacheService
const userRepository = require('../repositories/userRepository');
const movieRepository = require('../repositories/movieRepository');
const bookingRepository = require('../repositories/bookingRepository');
const cacheService = require('./cacheService');
const aiService = require('./aiService');

class RecommendationService {
  /**
   * Fetches personalized recommendations for a user.
   * 
   * @param {number} userId - The user ID from auth JWT
   * @returns {Promise<Array>} - Array of movie objects: [{ id, title, poster_url, reason }]
   */
  async getRecommendations(userId) {
    const cacheKey = `cache:recs:${userId}`;

    // 1. Check CacheService first
    try {
      const cachedData = await cacheService.get(cacheKey);
      if (cachedData) {
        return JSON.parse(cachedData);
      }
    } catch (err) {
      console.error('[RecommendationService] Cache read error:', err.message);
    }

    // 2. Cache miss: Fetch user preferences via Repository
    const preferences = await userRepository.getPreferences(userId);

    // Default fallbacks if no preferences found
    const genresList = (preferences && preferences.genres) || [];
    const languagesList = (preferences && preferences.languages) || [];

    // 3. Fetch user's booking history via Repository
    const historyRows = await bookingRepository.getConfirmedHistory(userId);
    const watchedMovieIds = new Set(historyRows.map(r => Number(r.movie_id)));

    // 4. Calculate interest weights based on preferences + history
    const genreWeights = {};
    const langWeights = {};

    // Base weights from preferences
    genresList.forEach(g => { genreWeights[g] = 15; });
    languagesList.forEach(l => { langWeights[l] = 15; });

    // History weights (add 10 per watched movie genre/language)
    historyRows.forEach(h => {
      if (h.genre) {
        genreWeights[h.genre] = (genreWeights[h.genre] || 0) + 10;
      }
      if (h.language) {
        langWeights[h.language] = (langWeights[h.language] || 0) + 10;
      }
    });

    // 5. Fetch all now_showing movies via Repository
    const allMovies = await movieRepository.getNowShowing();

    // 6. Score now showing movies
    const candidates = allMovies.map(movie => {
      let score = 0;

      // Match genre weight
      if (movie.genre && genreWeights[movie.genre]) {
        score += genreWeights[movie.genre];
      }
      
      // Match language weight
      if (movie.language && langWeights[movie.language]) {
        score += langWeights[movie.language];
      }

      // Add rating bonus to boost high-quality films
      if (movie.rating) {
        score += Number(movie.rating) * 2;
      }

      // De-prioritize already watched movies
      if (watchedMovieIds.has(Number(movie.id))) {
        score -= 50; 
      }

      return { ...movie, score };
    });

    // Sort by score descending
    candidates.sort((a, b) => b.score - a.score);

    // 7. Get recommended movie IDs (Top 4)
    const topCandidates = candidates.slice(0, 4);

    // 8. Generate personalized reasons (Hybrid AI / Rule-based)
    let recommendations = [];
    const useAI = process.env.AI_PROVIDER === 'haiku' && process.env.ANTHROPIC_API_KEY;

    if (useAI) {
      try {
        const payloadPrefs = { genres: genresList, languages: languagesList };
        const payloadHistory = historyRows.map(h => ({ title: h.title, genre: h.genre, language: h.language }));
        const movieBriefs = topCandidates.map(m => ({ id: m.id, title: m.title, genre: m.genre }));
        
        // Let Claude pick/sort and write creative reasons
        const recommendedIds = await aiService.recommend(userId, payloadPrefs, payloadHistory, movieBriefs);
        
        // Map selected IDs and generate reasons
        const idSet = new Set(recommendedIds);
        const selectedMovies = candidates.filter(m => idSet.has(Number(m.id)));
        
        recommendations = selectedMovies.map(movie => {
          let reason = `Top pick for your weekend!`;
          // If genre matches user preference
          if (genresList.includes(movie.genre)) {
            reason = `Since you enjoy ${movie.genre} films.`;
          } else if (historyRows.length > 0) {
            reason = `Similar to movies you watched recently.`;
          }
          
          return {
            id: movie.id,
            title: movie.title,
            poster_url: movie.poster_url || `https://placehold.co/300x450?text=${encodeURIComponent(movie.title)}`,
            reason
          };
        });
      } catch (err) {
        console.error('[RecommendationService] AI recommendation failed, falling back to rule-based:', err);
      }
    }

    // Rule-based fallback if AI was disabled or failed
    if (recommendations.length === 0) {
      recommendations = topCandidates.map(movie => {
        let reason = 'A highly rated choice now showing.';

        if (genresList.includes(movie.genre)) {
          reason = `Recommended because you enjoy ${movie.genre} movies.`;
        } else if (languagesList.includes(movie.language)) {
          reason = `Now showing in your preferred language (${movie.language}).`;
        } else if (historyRows.some(h => h.genre === movie.genre)) {
          const matchedWatched = historyRows.find(h => h.genre === movie.genre);
          reason = `Since you previously watched ${matchedWatched.title}.`;
        }

        return {
          id: movie.id,
          title: movie.title,
          poster_url: movie.poster_url || `https://placehold.co/300x450?text=${encodeURIComponent(movie.title)}`,
          reason
        };
      });
    }

    // 9. Cache in Redis via CacheService (1 hour = 3600 seconds)
    try {
      await cacheService.set(cacheKey, JSON.stringify(recommendations), 3600);
    } catch (err) {
      console.error('[RecommendationService] Cache write error:', err.message);
    }

    return recommendations;
  }
}

module.exports = new RecommendationService();
