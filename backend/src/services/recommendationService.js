const userRepo = require('../repositories/ai.userRepo');
const movieRepo = require('../repositories/ai.movieRepo');
const bookingRepo = require('../repositories/ai.bookingRepo');
const cacheService = require('./cacheService');
const aiService = require('./aiService');

class RecommendationService {
  async getRecommendations(userId) {
    const cacheKey = `cache:recs:${userId}`;
    try {
      const cached = await cacheService.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (_) {}

    const prefs = await userRepo.getPreferences(userId);
    const genres = (prefs && prefs.genres) || [];
    const langs = (prefs && prefs.languages) || [];
    const history = await bookingRepo.getConfirmedHistory(userId);
    const watchedIds = new Set(history.map((r) => Number(r.movie_id)));

    const gw = {}, lw = {};
    genres.forEach((g) => { gw[g] = 15; });
    langs.forEach((l) => { lw[l] = 15; });
    history.forEach((h) => {
      if (h.genre) gw[h.genre] = (gw[h.genre] || 0) + 10;
      if (h.language) lw[h.language] = (lw[h.language] || 0) + 10;
    });

    const all = await movieRepo.getNowShowing();
    const candidates = all
      .map((m) => ({
        ...m,
        score: (gw[m.genre] || 0) + (lw[m.language] || 0) + Number(m.rating || 0) * 2 - (watchedIds.has(Number(m.id)) ? 50 : 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    let recs = [];
    if (process.env.AI_PROVIDER === 'haiku' && process.env.ANTHROPIC_API_KEY) {
      try {
        const ids = await aiService.recommend(userId, { genres, languages: langs }, history.map((h) => ({ title: h.title, genre: h.genre })), candidates.map((m) => ({ id: m.id, title: m.title, genre: m.genre })));
        const idSet = new Set(ids);
        recs = all.filter((m) => idSet.has(Number(m.id))).map((m) => ({
          id: m.id, title: m.title,
          poster_url: m.poster_url || `https://placehold.co/300x450?text=${encodeURIComponent(m.title)}`,
          reason: genres.includes(m.genre) ? `Since you enjoy ${m.genre} films.` : 'Top pick for your weekend!',
        }));
      } catch (_) {}
    }

    if (!recs.length) {
      recs = candidates.map((m) => ({
        id: m.id, title: m.title,
        poster_url: m.poster_url || `https://placehold.co/300x450?text=${encodeURIComponent(m.title)}`,
        reason: genres.includes(m.genre) ? `Recommended because you enjoy ${m.genre} movies.`
          : langs.includes(m.language) ? `Now showing in your preferred language (${m.language}).`
          : 'A highly rated choice now showing.',
      }));
    }

    try { await cacheService.set(cacheKey, JSON.stringify(recs), 3600); } catch (_) {}
    return recs;
  }
}

module.exports = new RecommendationService();
