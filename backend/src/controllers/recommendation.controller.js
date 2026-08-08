const recommendationService = require('../services/recommendationService');

async function handleGetRecommendations(req, res) {
  if (!req.user?.id) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Login required' } });
  try {
    const recs = await recommendationService.getRecommendations(req.user.id);
    res.json(recs);
  } catch (err) {
    console.error('[RecommendationController]', err);
    res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Unexpected error' } });
  }
}

module.exports = { handleGetRecommendations };
