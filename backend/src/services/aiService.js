const Anthropic = require('@anthropic-ai/sdk');

// Shared intent-extraction prompt. The routing rules matter: without them the
// model labels seat/showtime requests as `filter_showcase` with no genre, which
// resolves to a no-op `/showcase?genre=` navigation and looks like "the AI did
// nothing". Anything naming seats, a showtime, or a specific movie is a booking
// action (navigate_to_seatmap); filter_showcase is only for browsing by
// genre/language.
function buildIntentSystemPrompt(todayStr) {
  return `You are a movie booking assistant. Analyze the user's message and extract intent as structured JSON.
Today is: ${todayStr}.

Choose "intent" using these rules, in order:
1. "navigate_to_seatmap" — the user wants to BOOK or pick seats, or names a showtime/day/time/price preference or a specific movie title. Examples: "2 recliner seats tonight", "cheapest Friday evening show", "best seats for Nebula Dawn", "book me a ticket".
2. "suggest_theatre" — the user asks about theatres, cinemas, locations, or what is nearby.
3. "filter_showcase" — the user only wants to BROWSE a category, with no seat or showtime. Use ONLY when a genre or language is present. Examples: "show me sci-fi movies", "any Tamil films".
4. "unknown" — none of the above.

Never return "filter_showcase" without a genre or language; if neither is present use "navigate_to_seatmap".
When the user mentions a number of seats/tickets/people, set params.count to that number.

Return ONLY raw JSON (no markdown). Schema:
{"intent":"navigate_to_seatmap"|"filter_showcase"|"suggest_theatre"|"unknown","params":{"genre":"string?","language":"string?","seat_type":"regular"|"premium"|"recliner"?,"count":number?,"day":"string?","time_pref":"morning"|"afternoon"|"evening"|"night"?,"optimize":"cost"|"view"?,"movie_title":"string?","theatre_name":"string?"}}`;
}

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
    const systemPrompt = buildIntentSystemPrompt(todayStr);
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

// Groq — OpenAI-compatible chat completions. Free-tier friendly; used when the
// Anthropic account is out of credits. Same intent/recommend contract as Haiku.
class GroqAIService {
  constructor() {
    this.apiKey = process.env.GROQ_API_KEY || '';
    this.model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
    this.url = 'https://api.groq.com/openai/v1/chat/completions';
  }

  async _chat(system, user, maxTokens) {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Groq ${res.status}: ${body.slice(0, 200)}`);
    }
    const data = await res.json();
    return (data.choices?.[0]?.message?.content || '').trim();
  }

  async parseIntent(message, contextData) {
    const todayStr = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const systemPrompt = buildIntentSystemPrompt(todayStr);
    try {
      const raw = await this._chat(systemPrompt, `Message: "${message}"\nContext: ${JSON.stringify(contextData || {})}`, 512);
      const text = raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
      return JSON.parse(text);
    } catch (err) {
      console.error('[GroqAIService] parseIntent error, falling back to mock:', err.message);
      return new MockAIService().parseIntent(message, contextData);
    }
  }

  async recommend(userId, prefs, history, moviesList) {
    if (!this.apiKey) return new MockAIService().recommend(userId);
    try {
      const raw = await this._chat(
        `Return ONLY a JSON array of movie IDs from the list. Prefs: ${JSON.stringify(prefs)}. History: ${JSON.stringify(history)}.`,
        `Movies: ${JSON.stringify(moviesList)}`,
        256
      );
      const text = raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
      const ids = JSON.parse(text);
      return Array.isArray(ids) ? ids.map(Number) : [1, 2, 3];
    } catch (err) {
      console.error('[GroqAIService] recommend error, falling back to mock:', err.message);
      return new MockAIService().recommend(userId);
    }
  }
}

const provider = (process.env.AI_PROVIDER || 'mock').toLowerCase();
function buildService() {
  if (provider === 'groq') return new GroqAIService();
  if (provider === 'haiku') return new HaikuAIService();
  return new MockAIService();
}
module.exports = buildService();
