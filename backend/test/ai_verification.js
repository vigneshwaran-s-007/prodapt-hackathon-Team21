// test/ai_verification.js — automated verification script for AI and recommendation layers
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { query } = require('../db/pool');
const redis = require('../db/redis');
const aiService = require('../server/src/services/aiService');
const actionResolver = require('../server/src/services/actionResolver');
const recommendationService = require('../server/src/services/recommendationService');

// Simple assertion helper
function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`  ✓ ${message}`);
}

async function runTests() {
  console.log('=== STARTING AI ASSISTANT VERIFICATION ===\n');

  try {
    // -------------------------------------------------------------------------
    // Test 1: AI Intent Parser (Mock Mode)
    // -------------------------------------------------------------------------
    console.log('1. Testing AI Intent Parser...');
    
    const cheapestFridayResult = await aiService.parseIntent('find the cheapest Friday evening show');
    assert(cheapestFridayResult.intent === 'navigate_to_seatmap', 'Parse "cheapest Friday evening show" intent');
    assert(cheapestFridayResult.params.day === 'Friday', 'Parse "cheapest Friday evening show" day parameter');
    assert(cheapestFridayResult.params.time_pref === 'evening', 'Parse "cheapest Friday evening show" time preference');
    assert(cheapestFridayResult.params.optimize === 'cost', 'Parse "cheapest Friday evening show" optimization parameter');

    const scifiResult = await aiService.parseIntent('show me sci-fi movies');
    assert(scifiResult.intent === 'filter_showcase', 'Parse "show me sci-fi movies" intent');
    assert(scifiResult.params.genre === 'sci-fi', 'Parse "show me sci-fi movies" genre parameter');

    const seatResult = await aiService.parseIntent('pick standard premium seats for me please');
    assert(seatResult.intent === 'navigate_to_seatmap', 'Parse seat selection intent');
    assert(seatResult.params.seat_type === 'premium', 'Parse seat selection seat type');

    console.log('');

    // -------------------------------------------------------------------------
    // Test 2: Action Resolver & DB query checks
    // -------------------------------------------------------------------------
    console.log('2. Testing Action Resolver...');
    
    // Resolve cheapest Friday evening show from seed database
    const resolvedFriday = await actionResolver.resolve(cheapestFridayResult, {}, null);
    assert(resolvedFriday.action === 'navigate_to_seatmap', 'Resolve cheapest show action');
    assert(resolvedFriday.showId !== null && resolvedFriday.showId > 0, `Resolve cheapest show ID: ${resolvedFriday.showId}`);

    // Fetch details of resolved show to verify it is indeed the cheapest Friday evening show
    const showDetails = await query(`
      SELECT s.id, m.title, t.name as theatre, s.start_time, s.base_price
      FROM shows s
      JOIN movies m ON m.id = s.movie_id
      JOIN theatres t ON t.id = s.theatre_id
      WHERE s.id = ?
    `, [resolvedFriday.showId]);

    assert(showDetails.length > 0, 'Resolved show exists in database');
    const show = showDetails[0];
    console.log(`     Resolved to: ${show.title} at ${show.theatre} (${show.start_time}) for ₹${show.base_price}`);
    assert(Number(show.base_price) === 99.00, `Resolved show price matches cheapest Friday show (₹99.00 vs ₹${show.base_price})`);

    console.log('');

    // -------------------------------------------------------------------------
    // Test 3: Seat selection / picker scoring
    // -------------------------------------------------------------------------
    console.log('3. Testing Seat Picker Scorer...');
    
    // Suggest 2 premium seats for Nebula Dawn (showId = resolvedFriday.showId)
    // Aarav prefers center seat, premium tier, back position
    const aaravPrefs = {
      seat_position: 'back',
      seat_side: 'center',
      budget_tier: 'premium'
    };

    const suggestedSeats = await actionResolver.suggestSeats(resolvedFriday.showId, 2, aaravPrefs, 'premium');
    assert(suggestedSeats.length === 2, `Suggests exactly 2 seats: [${suggestedSeats.join(', ')}]`);

    // Fetch properties of suggested seats
    const seatDetails = await query("SELECT id, `row`, number, seat_type FROM seats WHERE id IN (?)", [suggestedSeats]);
    assert(seatDetails.length === 2, 'Fetched details for recommended seats');
    
    seatDetails.forEach(seat => {
      assert(seat.seat_type === 'premium', `Recommended seat ${seat.row}${seat.number} is in preferred tier (premium)`);
    });

    console.log('');

    // -------------------------------------------------------------------------
    // Test 4: Recommendation Engine (with Redis caching)
    // -------------------------------------------------------------------------
    console.log('4. Testing Recommendation Engine & Cache...');

    // Clear any previous cache
    const testUserId = 1; // Aarav Sharma
    const cacheKey = `cache:recs:${testUserId}`;
    await redis.del(cacheKey);

    // Get recommendations for Aarav (cache miss)
    const recs1 = await recommendationService.getRecommendations(testUserId);
    assert(Array.isArray(recs1) && recs1.length > 0, `Returned ${recs1.length} recommendations (cache miss)`);
    console.log(`     Recommendations for Aarav: ${recs1.map(m => m.title).join(', ')}`);
    assert(recs1[0].reason.toLowerCase().includes('sci-fi') || recs1[0].reason.toLowerCase().includes('thriller') || recs1[0].reason.toLowerCase().includes('recently'), 'First recommendation is tailored to Aarav\'s genres');

    // Get recommendations again (cache hit)
    const cachedExists = await redis.get(cacheKey);
    assert(cachedExists !== null, 'Recommendations are cached in Redis');

    const recs2 = await recommendationService.getRecommendations(testUserId);
    assert(JSON.stringify(recs1) === JSON.stringify(recs2), 'Cached recommendations match original');

    console.log('');

    console.log('=== ALL AI AND RECOMMENDATION TESTS COMPLETED SUCCESSFULLY ===');
  } catch (err) {
    console.error('\n❌ Test execution failed with error:');
    console.error(err);
    process.exit(1);
  } finally {
    // Release resources
    await redis.quit();
    const { pool } = require('../db/pool');
    await pool.end();
  }
}

runTests();
