const { postIntentSchema, modelOutputSchema } = require('../validation/aiValidator');
const aiService = require('../services/aiService');
const actionResolver = require('../services/actionResolver');
const userRepo = require('../repositories/ai.userRepo');

async function handleAIIntent(req, res) {
  const parsed = postIntentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'INVALID_INPUT', message: parsed.error.issues.map((i) => i.message).join(', ') } });
  }
  const { message, context = {} } = parsed.data;
  try {
    const userPreferences = req.user?.id ? await userRepo.getPreferences(req.user.id) : null;
    let intent = await aiService.parseIntent(message, context);
    const v = modelOutputSchema.safeParse(intent);
    intent = v.success ? v.data : { intent: 'unknown', params: {} };
    const directive = await actionResolver.resolve(intent, context, userPreferences);
    return res.json({ intent: intent.intent, params: intent.params, directive });
  } catch (err) {
    console.error('[AIController]', err);
    return res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Unexpected error' } });
  }
}

module.exports = { handleAIIntent };
