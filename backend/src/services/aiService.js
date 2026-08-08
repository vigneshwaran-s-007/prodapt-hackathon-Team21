const Anthropic = require('@anthropic-ai/sdk');

class MockAIService {
  async parseIntent(message) {
    const msg = message.toLowerCase().trim();
    if ((msg.includes('cheapest') && msg.includes('friday')) || msg.includes('cheapest show')) {
      return { intent: 'navigate_to_seatmap', params: { day: 'Friday', time_pref: 'evening', optimize: 'cost', movie_title: 'Nebula Dawn' } };
    }
    if (msg.includes('sci-fi') || msg.includes('scifi')) return { intent: 'filter_showcase', params: { genre: 'sci-fi' } };
    if (msg.includes('comedy') || msg.includes('comedies')) return { intent: 'filter_showcase', params: { genre: 'comedy' } };
    if (msg.includes('premium') || msg.includes('recliner') || msg.includes('best seat') || msg.includes('pick seats') || msg.includes('suggest')) {
      const seatType = msg.includes('recliner') ? 'recliner' : (msg.includes('regular') ? 'regular' : 'premium');
      return { intent: 'navigate_to_seatmap', params: { seat_type: seatType, count: 2 } };
    }
    if (msg.includes('theatre') || msg.includes('theater') || msg.includes('nearby') || msg.includes('map')) {
      return { intent: 'suggest_theatre', params: {} };
    }
    return { intent: 'unknown', params: {} };
  }

  async recommend(userId) {
    const uid = Number(userId);
    if (uid === 1) return [1, 3, 8];
    if (uid === 2) return [2, 9, 10];
    return [1, 2, 3];
  }
}

class HaikuAIService {
  constructor() {
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || '' });
  }

  async parseIntent(message, contextData) {
    const todayStr = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const systemPrompt = `You are a movie booking assistant. Analyze the user's message and extract intent as structured JSON.
Today is: ${todayStr}.
Return ONLY raw JSON (no markdown). Schema:
{"intent":"navigate_to_seatmap"|"filter_showcase"|"suggest_theatre"|"unknown","params":{"genre":"string?","language":"string?","seat_type":"regular"|"premium"|"recliner"?,"count":number?,"day":"string?","time_pref":"morning"|"afternoon"|"evening"|"night"?,"optimize":"cost"|"view"?,"movie_title":"string?","theatre_name":"string?"}}`;
    try {
      const response = await this.client.messages.create({
        model: 'claude-haiku-4-5',
        max_tokens: 512,
        system: systemPrompt,
        messages: [{ role: 'user', content: `Message: "${message}"\nContext: ${JSON.stringify(contextData || {})}` }],
      });
      let text = response.content[0].text.trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
      return JSON.parse(text);
    } catch (err) {
      console.error('[HaikuAIService] parseIntent error, falling back to mock:', err.message);
      return new MockAIService().parseIntent(message, contextData);
    }
  }

  async recommend(userId, prefs, history, moviesList) {
    if (!process.env.ANTHROPIC_API_KEY) return new MockAIService().recommend(userId);
    try {
      const response = await this.client.messages.create({
        model: 'claude-haiku-4-5',
        max_tokens: 256,
        system: `Return ONLY a JSON array of movie IDs from the list. Prefs: ${JSON.stringify(prefs)}. History: ${JSON.stringify(history)}.`,
        messages: [{ role: 'user', content: `Movies: ${JSON.stringify(moviesList)}` }],
      });
      let text = response.content[0].text.trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
      const ids = JSON.parse(text);
      return Array.isArray(ids) ? ids.map(Number) : [1, 2, 3];
    } catch (err) {
      console.error('[HaikuAIService] recommend error, falling back to mock:', err.message);
      return new MockAIService().recommend(userId);
    }
  }
}

const provider = (process.env.AI_PROVIDER || 'mock').toLowerCase();
module.exports = provider === 'haiku' ? new HaikuAIService() : new MockAIService();
