// server/src/controllers/aiController.js — handles AI intent parsing & action resolution
const { postIntentSchema, modelOutputSchema } = require('../validation/aiValidator');
const aiService = require('../services/aiService');
const actionResolver = require('../services/actionResolver');
const userRepository = require('../repositories/userRepository');

async function handleAIIntent(req, res) {
  // 1. Validate request body with Zod
  const validationResult = postIntentSchema.safeParse(req.body);
  if (!validationResult.success) {
    return res.status(400).json({
      error: {
        code: 'INVALID_INPUT',
        message: 'Request validation failed: ' + validationResult.error.issues.map(i => i.message).join(', ')
      }
    });
  }

  const { message, context = {} } = validationResult.data;

  try {
    // 2. Retrieve user preferences via Repository if authenticated
    let userPreferences = null;
    if (req.user && req.user.id) {
      userPreferences = await userRepository.getPreferences(req.user.id);
    }

    // 3. Call AIService to parse intent
    let parsedIntent = await aiService.parseIntent(message, context);

    // 4. Validate AI model output with Zod
    let parsedValidation = modelOutputSchema.safeParse(parsedIntent);
    if (!parsedValidation.success) {
      console.warn('[AIController] Model output validation failed. Using fallback.', parsedValidation.error.format());
      // Fallback to unknown intent
      parsedIntent = { intent: 'unknown', params: {} };
    } else {
      parsedIntent = parsedValidation.data;
    }

    // 5. Resolve parsed intent to action directive
    const directive = await actionResolver.resolve(parsedIntent, context, userPreferences);

    // 6. Return response
    return res.status(200).json({
      intent: parsedIntent.intent,
      params: parsedIntent.params,
      directive
    });
  } catch (err) {
    console.error('[AIController] error handling intent:', err);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred while parsing intent.'
      }
    });
  }
}

module.exports = {
  handleAIIntent
};
