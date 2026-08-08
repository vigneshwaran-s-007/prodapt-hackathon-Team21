// server/src/services/aiService.js — AIService interface & implementations
const Anthropic = require('@anthropic-ai/sdk');

/**
 * Mock implementation of AIService.
 * Does not require any API keys. Resolves known demo phrases and returns deterministic outputs.
 */
class MockAIService {
  async parseIntent(message, contextData) {
    const msg = message.toLowerCase().trim();

    // 1. Cheapest Friday evening show flow
    if ((msg.includes('cheapest') && msg.includes('friday')) || msg.includes('cheapest show')) {
      return {
        intent: 'navigate_to_seatmap',
        params: {
          day: 'Friday',
          time_pref: 'evening',
          optimize: 'cost',
          movie_title: 'Nebula Dawn'
        }
      };
    }

    // 2. Filter showcase flow (e.g., "show me sci-fi movies")
    if (msg.includes('sci-fi') || msg.includes('scifi')) {
      return {
        intent: 'filter_showcase',
        params: {
          genre: 'sci-fi'
        }
      };
    }
    if (msg.includes('comedy') || msg.includes('comedies')) {
      return {
        intent: 'filter_showcase',
        params: {
          genre: 'comedy'
        }
      };
    }

    // 3. Seat selection/recommendation flows
    if (msg.includes('premium') || msg.includes('recliner') || msg.includes('best seat') || msg.includes('pick seats') || msg.includes('suggest')) {
      // Check if we have context of a current showId, or default
      const seatType = msg.includes('recliner') ? 'recliner' : (msg.includes('regular') ? 'regular' : 'premium');
      return {
        intent: 'navigate_to_seatmap',
        params: {
          seat_type: seatType,
          count: 2
        }
      };
    }

    // 4. Suggest theatre flow
    if (msg.includes('theatre') || msg.includes('theater') || msg.includes('nearby') || msg.includes('map')) {
      return {
        intent: 'suggest_theatre',
        params: {}
      };
    }

    // Fallback
    return {
      intent: 'unknown',
      params: {}
    };
  }

  async recommend(userId, prefs, history, moviesList) {
    // Return mock list of recommended movie IDs based on known user IDs
    const uid = Number(userId);
    if (uid === 1) {
      // Aarav likes sci-fi & thriller. In seed data: id 1 (Nebula Dawn), id 3 (Silent Verdict), id 8 (Marina Nights)
      return [1, 3, 8];
    } else if (uid === 2) {
      // Diya likes comedy & romance. In seed data: id 2 (The Last Laugh), id 9 (Chennai Express Lane), id 10 (Monsoon Letters)
      return [2, 9, 10];
    }
    
    // Default fallback to first 3 now_showing movies in database
    return [1, 2, 3];
  }
}

/**
 * Claude Haiku implementation of AIService.
 * Calls the Anthropic Messages API.
 */
class HaikuAIService {
  constructor() {
    this.client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY || ''
    });
  }

  async parseIntent(message, contextData) {
    const today = new Date();
    const todayStr = today.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const systemPrompt = `You are a movie booking assistant. Analyze the user's message and extract the user's intent and parameters as structured JSON.
Today is: ${todayStr}. Use this date to resolve relative dates (like "Friday", "tomorrow", "this weekend").

You MUST return ONLY a raw JSON block. Do not include markdown code block syntax (like \`\`\`json), explanations, or any extra text.

JSON Schema:
{
  "intent": "navigate_to_seatmap" | "filter_showcase" | "suggest_theatre" | "unknown",
  "params": {
    "genre": "string (optional)",
    "language": "string (optional)",
    "seat_type": "regular" | "premium" | "recliner" (optional),
    "count": number (optional),
    "day": "string (optional, e.g., 'Friday')",
    "time_pref": "morning" | "afternoon" | "evening" | "night" (optional),
    "optimize": "cost" | "view" (optional),
    "movie_title": "string (optional)",
    "theatre_name": "string (optional)"
  }
}

Guidelines:
1. Use "navigate_to_seatmap" if the user is interested in buying tickets, checking a seat map, seeing showtimes, or picking seats for a movie.
2. Use "filter_showcase" if they want to browse movies by genre or language.
3. Use "suggest_theatre" if they are looking for nearby theaters.
4. Use "unknown" if you cannot classify the user request.`;

    const userMessage = `User Message: "${message}"\nContext: ${JSON.stringify(contextData || {})}`;

    try {
      const response = await this.client.messages.create({
        model: 'claude-3-haiku-20240307',
        max_tokens: 1000,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }]
      });

      let responseText = response.content[0].text.trim();
      
      // Clean up markdown block wrapping if returned by model
      responseText = responseText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
      
      return JSON.parse(responseText);
    } catch (err) {
      console.error('[HaikuAIService] error parsing intent, falling back to mock parser:', err);
      // Fallback to mock parser to ensure resilience
      const mock = new MockAIService();
      return mock.parseIntent(message, contextData);
    }
  }

  async recommend(userId, prefs, history, moviesList) {
    if (!process.env.ANTHROPIC_API_KEY) {
      const mock = new MockAIService();
      return mock.recommend(userId, prefs, history, moviesList);
    }

    try {
      const systemPrompt = `You are a movie recommendation engine. Based on the user's preferences and booking history, return a JSON array of recommended movie IDs from the provided movie list.
Return ONLY a valid JSON array of numbers, e.g. [1, 5, 8]. Do not include markdown code block formatting or explanations.

Preferences: ${JSON.stringify(prefs || {})}
History: ${JSON.stringify(history || [])}`;

      const userMessage = `Movies list: ${JSON.stringify(moviesList || [])}`;

      const response = await this.client.messages.create({
        model: 'claude-3-haiku-20240307',
        max_tokens: 500,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }]
      });

      let responseText = response.content[0].text.trim();
      responseText = responseText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
      
      const ids = JSON.parse(responseText);
      if (Array.isArray(ids)) {
        return ids.map(Number);
      }
      return [1, 2, 3];
    } catch (err) {
      console.error('[HaikuAIService] recommend error, falling back to mock:', err);
      const mock = new MockAIService();
      return mock.recommend(userId, prefs, history, moviesList);
    }
  }
}

// Export the active service based on config
const provider = (process.env.AI_PROVIDER || 'mock').toLowerCase();
const aiServiceInstance = provider === 'haiku' ? new HaikuAIService() : new MockAIService();

module.exports = aiServiceInstance;
