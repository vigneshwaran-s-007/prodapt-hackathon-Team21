// server/src/controllers/recommendationController.js — handles personalized recommendations requests
const recommendationService = require('../services/recommendationService');

async function handleGetRecommendations(req, res) {
  // Ensure we have a valid authenticated user ID
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'You must be logged in to view recommendations.'
      }
    });
  }

  const userId = req.user.id;

  try {
    const recommendations = await recommendationService.getRecommendations(userId);
    return res.status(200).json(recommendations);
  } catch (err) {
    console.error('[RecommendationController] error fetching recommendations:', err);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred while generating recommendations.'
      }
    });
  }
}

module.exports = {
  handleGetRecommendations
};
