// db/generate-seed.js — writes db/seed.sql deterministically.
//
// Why a generator instead of hand-written SQL? The seed needs ~29 shows ×
// 100 seats = ~2900 seat rows plus per-show demo bookings. Generating them
// keeps ids consistent and the golden-path demo guaranteed. Re-run with:
//   npm run seed:generate
// The output (db/seed.sql) is a plain SQL file with literal INSERTs, executed
// by db/migrate.js after schema.sql.

const fs = require('fs');
const path = require('path');

// --- helpers ---------------------------------------------------------------
const q = (s) => (s === null || s === undefined ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);
const money = (n) => Number(n).toFixed(2);

// Base date = real "today" (midnight UTC), so showtimes are always current:
// every run re-anchors the next 7 days to whenever the seed is generated.
const _now = new Date();
const BASE = new Date(Date.UTC(_now.getUTCFullYear(), _now.getUTCMonth(), _now.getUTCDate()));
function showDateTime(dayOffset, hhmmss) {
  const d = new Date(BASE);
  d.setUTCDate(d.getUTCDate() + dayOffset);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day} ${hhmmss}`;
}

// --- static data -----------------------------------------------------------
const movies = [
  // --- now_showing (get shows, have ratings) -------------------------------
  [1, 'Nebula Dawn', 'A deep-space salvage crew wakes a dormant intelligence that remembers Earth better than they do.', 'sci-fi', 'English', 142, 8.4, 'now_showing'],
  [2, 'The Last Laugh', 'A washed-up stand-up comic fakes his own retirement tour and accidentally becomes a sensation.', 'comedy', 'English', 108, 7.6, 'now_showing'],
  [3, 'Silent Verdict', 'A deaf forensic analyst is the only witness who can place a senator at a murder scene.', 'thriller', 'English', 126, 8.1, 'now_showing'],
  [4, 'Crimson Horizon', 'A disgraced pilot must fly a stolen jet across a war zone to deliver a ceasefire before dawn.', 'action', 'English', 134, 7.9, 'now_showing'],
  [5, 'Hearts in Transit', 'Two strangers keep missing the same train and, somehow, keep meeting anyway.', 'romance', 'Hindi', 118, 7.2, 'now_showing'],
  [6, 'The Hollow House', 'A grief-stricken family moves into a home that rearranges itself around their worst memories.', 'horror', 'English', 99, 6.8, 'now_showing'],
  [7, 'Paper Kingdoms', 'Three generations fight over a crumbling printing press and the truths it once printed.', 'drama', 'English', 151, 8.6, 'now_showing'],
  [8, 'Marina Nights', 'A night-shift cab driver on the ECR stumbles into a conspiracy that owns the whole coast.', 'thriller', 'Tamil', 139, 8.0, 'now_showing'],
  [9, 'Chennai Express Lane', 'A gig-economy delivery rider bets he can cross the city at rush hour in under an hour.', 'comedy', 'Tamil', 122, 7.4, 'now_showing'],
  [10, 'Monsoon Letters', 'Two pen-pals who have never met agree to meet the day the first rains hit Chennai.', 'romance', 'Tamil', 130, 7.8, 'now_showing'],
  [11, 'Iron Reef', 'A salvage diver races a corporate fleet to a sunken wreck holding more than gold.', 'action', 'English', 128, 7.1, 'now_showing'],
  [12, 'The Cartographer', 'A mapmaker inherits a chart of places that do not exist yet — but soon will.', 'adventure', 'English', 145, 8.2, 'now_showing'],
  [13, 'Whisper of Ash', 'A widow follows a voice in the smoke of her husband’s pyre back to a village that burned.', 'horror', 'Hindi', 104, 6.9, 'now_showing'],
  [14, 'Zero Divide', 'A quant trader finds a number the market keeps deleting from every ledger.', 'sci-fi', 'English', 137, 8.3, 'now_showing'],
  [15, 'Kolam', 'A grandmother’s doorstep art quietly holds a family and a street together through one long year.', 'drama', 'Tamil', 148, 8.5, 'now_showing'],
  [16, 'Midnight Batter', 'A failing bakery reinvents itself as a 2 a.m. dessert speakeasy — and success is exhausting.', 'comedy', 'English', 96, 7.0, 'now_showing'],
  [17, 'The Ninth Raga', 'A conservatory prodigy chases a lost composition said to be too beautiful to finish.', 'musical', 'Hindi', 133, 7.7, 'now_showing'],
  [18, 'Undertow', 'A homicide detective realizes every victim was already declared dead years earlier.', 'crime', 'English', 141, 7.9, 'now_showing'],
  [19, 'Glass Menagerie 2049', 'In a flooded megacity, a memory-restorer takes one job she is warned never to accept.', 'sci-fi', 'English', 150, 8.1, 'now_showing'],
  [20, 'Vanakkam Vegas', 'A Chennai auto driver wins a trip to Vegas and brings the whole neighborhood’s luck with him.', 'comedy', 'Tamil', 119, 7.3, 'now_showing'],
  [21, 'The Silent Coast', 'A retired lighthouse keeper is the only one who noticed the fishing boats stopped coming back.', 'mystery', 'Malayalam', 127, 8.4, 'now_showing'],
  [22, 'Thunder Route', 'A lorry convoy must outrun a cartel across three states with a witness in the cab.', 'action', 'Telugu', 152, 7.6, 'now_showing'],
  [23, 'Paper Boats', 'Estranged siblings reunite to sail their late father’s handmade boats down the river he loved.', 'drama', 'Hindi', 124, 8.0, 'now_showing'],
  [24, 'Neon Alibi', 'A forger who fakes alibis for a living needs one himself when a client turns up dead.', 'crime', 'English', 131, 7.5, 'now_showing'],
  [25, 'The Wandering Star', 'A teenage astronomer and a runaway map the night sky one rooftop at a time.', 'adventure', 'English', 143, 7.8, 'now_showing'],
  [26, 'Second Serve', 'A tennis coach and her oldest rival are forced to partner for one last doubles title.', 'romance', 'English', 111, 7.1, 'now_showing'],
  [27, 'Ghost Frequency', 'A late-night radio host starts receiving calls from listeners who died decades ago.', 'horror', 'English', 101, 6.7, 'now_showing'],
  [28, 'Emperor of Small Things', 'A courier who carries other people’s secrets finally has to face his own.', 'drama', 'Tamil', 156, 8.7, 'now_showing'],
  // --- coming_soon (no shows yet, rating null) -----------------------------
  [29, 'Quantum Drift', 'A physicist discovers her memories are being edited one timeline at a time.', 'sci-fi', 'English', 137, null, 'coming_soon'],
  [30, 'Midnight Giggles', 'A haunted comedy club where every joke has to be funny — or else.', 'comedy', 'English', 102, null, 'coming_soon'],
  [31, 'Iron Requiem', 'A retired bodyguard is pulled back in to protect the one person he swore he never would.', 'action', 'English', 145, null, 'coming_soon'],
  [32, 'The Tenth Door', 'A locksmith is hired to open a door that appears in a different house every night.', 'horror', 'Hindi', 108, null, 'coming_soon'],
  [33, 'Starfall Protocol', 'When satellites begin falling on schedule, a stranded engineer finds the schedule is a message.', 'sci-fi', 'English', 149, null, 'coming_soon'],
  [34, 'Kaveri', 'A river-town family measures three generations by the rise and fall of one sacred river.', 'drama', 'Tamil', 141, null, 'coming_soon'],
  [35, 'Heist in G Minor', 'A washed-up orchestra plans the perfect robbery scored entirely to their final concert.', 'crime', 'English', 126, null, 'coming_soon'],
  [36, 'The Paper Crown', 'A palace scribe forges one royal decree and accidentally starts a very polite revolution.', 'fantasy', 'English', 138, null, 'coming_soon'],
  [37, 'Laugh Track', 'A sitcom actor wakes to find his ordinary life now comes with a studio audience.', 'comedy', 'English', 97, null, 'coming_soon'],
  [38, 'Velvet Thunder', 'A stunt double takes over his missing star’s life — and his very real enemies.', 'action', 'Telugu', 147, null, 'coming_soon'],
  [39, 'Cinnamon Skies', 'A spice trader and a monsoon forecaster fall for each other one shipment at a time.', 'romance', 'Hindi', 121, null, 'coming_soon'],
  [40, 'The Last Cartographer', 'The sequel: the final unmapped place on Earth turns out to be mapping us back.', 'adventure', 'English', 144, null, 'coming_soon'],
];

const theatres = [
  [1, 'PVR Sky Walk', 'Aminjikarai, Chennai', 13.070900, 80.220500, 5],
  [2, 'Sathyam Cinemas', 'Royapettah, Chennai', 13.056900, 80.260700, 6],
  [3, 'INOX Chennai Citi Centre', 'Mylapore, Chennai', 13.038900, 80.273500, 4],
  [4, 'Luxe Cinemas, Phoenix Marketcity', 'Velachery, Chennai', 12.990800, 80.217600, 8],
  [5, 'AGS Cinemas', 'T. Nagar, Chennai', 13.041600, 80.234000, 4],
  [6, 'PVR Grand Galada', 'Pallavaram, Chennai', 12.967800, 80.150300, 5],
  [7, 'Escape Cinemas, Express Avenue', 'Royapettah, Chennai', 13.059600, 80.263900, 7],
  [8, 'Rohini Silver Screens', 'Koyambedu, Chennai', 13.069400, 80.194800, 4],
  [9, 'Kasi Theatre', 'Ashok Nagar, Chennai', 13.035300, 80.211000, 3],
  [10, 'INOX Marina Mall', 'Egattur, OMR, Chennai', 12.846000, 80.227000, 6],
  [11, 'PVR VR Chennai', 'Anna Nagar, Chennai', 13.085000, 80.210100, 8],
  [12, 'Jazz Cinemas LUXE', 'Vadapalani, Chennai', 13.050900, 80.212100, 5],
];

// genre -> demo user who "likes" it (drives personalised history).
// user 1 (Aarav) leans sci-fi/thriller/action; user 2 (Diya) leans comedy/romance/drama.
// Any genre not listed falls back to user 1 (see `|| 1` below).
const genreOwner = {
  'sci-fi': 1, thriller: 1, action: 1, horror: 1, crime: 1, mystery: 1, adventure: 1, fantasy: 1,
  comedy: 2, romance: 2, drama: 2, musical: 2,
};

const users = [
  [1, 'demo-google-aarav', 'aarav@example.com', 'Aarav Sharma'],
  [2, 'demo-google-diya', 'diya@example.com', 'Diya Menon'],
];
const preferences = [
  // user_id, genres, languages, seat_position, seat_side, budget_tier
  [1, '["sci-fi","thriller"]', '["English"]', 'back', 'center', 'premium'],
  [2, '["comedy","romance"]', '["English","Hindi"]', 'middle', 'aisle', 'regular'],
];

// --- show generation -------------------------------------------------------
const slots = ['11:30:00', '15:00:00', '18:45:00', '21:30:00'];
const basePrices = [160, 190, 220, 250, 180, 210, 300];
const nowShowing = movies.filter((m) => m[7] === 'now_showing');

const shows = []; // [id, movie_id, theatre_id, screen, start_time, base_price]
let showId = 0;
for (const m of nowShowing) {
  const movieId = m[0];
  for (let i = 0; i < 4; i++) {
    showId++;
    const dayOffset = (movieId + i) % 7;
    const theatreId = ((movieId + i) % theatres.length) + 1;
    const slot = slots[i % slots.length];
    const base = basePrices[(movieId + i) % basePrices.length];
    shows.push([showId, movieId, theatreId, `Screen ${((movieId + i) % 4) + 1}`, showDateTime(dayOffset, slot), base]);
  }
}
// Guaranteed CHEAPEST Friday-evening show, priced far below every other show
// so the assistant's "cheapest Friday evening show" demo has one obvious winner.
// Compute the offset to the upcoming Friday (UTC day 5) from the real base date.
const fridayOffset = (5 - BASE.getUTCDay() + 7) % 7;
showId++;
shows.push([showId, 1, 5, 'Screen 1', showDateTime(fridayOffset, '18:45:00'), 99.0]);

// --- seat + booking generation --------------------------------------------
const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
function seatMeta(row, base) {
  if (['A', 'B', 'C'].includes(row)) return ['regular', money(base)];
  if (['D', 'E', 'F', 'G'].includes(row)) return ['premium', money(base * 1.6)];
  return ['recliner', money(base * 2.4)]; // H, I, J
}
// 15 seats pre-booked per show, spread across all three tiers.
const bookedLabels = ['A1', 'A2', 'A3', 'A4', 'A5', 'D3', 'D4', 'D5', 'D6', 'D7', 'H1', 'H2', 'H3', 'H4', 'H5'];

const seatRows = [];        // [id, show_id, row, number, seat_type, price]
const bookingRows = [];     // [id, user_id, show_id, status, total_amount]
const bookingSeatRows = []; // [booking_id, seat_id, show_id]
const paymentRows = [];     // [id, booking_id, provider, provider_ref, status, amount]

let seatId = 0;
let bookingId = 0;
let paymentId = 0;

for (const s of shows) {
  const [sid, movieId, , , , base] = s;
  const genre = movies.find((m) => m[0] === movieId)[3];
  const ownerId = genreOwner[genre] || 1;

  const seatIdByLabel = {};
  for (const row of rows) {
    for (let n = 1; n <= 10; n++) {
      seatId++;
      const [type, price] = seatMeta(row, base);
      seatRows.push([seatId, sid, row, n, type, price]);
      seatIdByLabel[`${row}${n}`] = { id: seatId, price };
    }
  }

  // One confirmed demo booking per show holding the pre-booked seats.
  bookingId++;
  let total = 0;
  const seatsForBooking = bookedLabels.map((lbl) => seatIdByLabel[lbl]);
  for (const seat of seatsForBooking) total += Number(seat.price);
  bookingRows.push([bookingId, ownerId, sid, 'confirmed', money(total)]);
  for (const seat of seatsForBooking) bookingSeatRows.push([bookingId, seat.id, sid]);

  paymentId++;
  paymentRows.push([paymentId, bookingId, 'mock', `seed_mock_ref_${bookingId}`, 'succeeded', money(total)]);
}

// --- emit SQL --------------------------------------------------------------
const out = [];
out.push('-- seed.sql — GENERATED by db/generate-seed.js. Do not edit by hand.');
out.push('-- Re-generate with: npm run seed:generate');
out.push('SET NAMES utf8mb4;');
out.push('');

out.push('-- users');
out.push('INSERT INTO users (id, google_id, email, name) VALUES');
out.push(users.map((u) => `  (${u[0]}, ${q(u[1])}, ${q(u[2])}, ${q(u[3])})`).join(',\n') + ';');
out.push('');

out.push('-- user_preferences');
out.push('INSERT INTO user_preferences (user_id, genres, languages, seat_position, seat_side, budget_tier) VALUES');
out.push(preferences.map((p) => `  (${p[0]}, ${q(p[1])}, ${q(p[2])}, ${q(p[3])}, ${q(p[4])}, ${q(p[5])})`).join(',\n') + ';');
out.push('');

out.push('-- movies');
out.push('INSERT INTO movies (id, title, synopsis, genre, language, runtime, rating, poster_url, status) VALUES');
out.push(movies.map((m) => {
  const [id, title, synopsis, genre] = [m[0], m[1], m[2], m[3]];
  const prompt = `Cinematic ${genre} movie poster art, high quality, no text: ${synopsis}`;
  const poster = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=300&height=450&nologo=true&seed=${id}`;
  return `  (${m[0]}, ${q(m[1])}, ${q(m[2])}, ${q(m[3])}, ${q(m[4])}, ${m[5]}, ${m[6] === null ? 'NULL' : m[6]}, ${q(poster)}, ${q(m[7])})`;
}).join(',\n') + ';');
out.push('');

out.push('-- theatres');
out.push('INSERT INTO theatres (id, name, location, lat, lng, screens) VALUES');
out.push(theatres.map((t) => `  (${t[0]}, ${q(t[1])}, ${q(t[2])}, ${t[3].toFixed(6)}, ${t[4].toFixed(6)}, ${t[5]})`).join(',\n') + ';');
out.push('');

out.push('-- shows');
out.push('INSERT INTO shows (id, movie_id, theatre_id, screen, start_time, base_price) VALUES');
out.push(shows.map((s) => `  (${s[0]}, ${s[1]}, ${s[2]}, ${q(s[3])}, ${q(s[4])}, ${money(s[5])})`).join(',\n') + ';');
out.push('');

// seats — chunk into batches so no single statement gets unwieldy.
out.push('-- seats (rows A-J, numbers 1-10 per show)');
const seatChunk = 200;
for (let i = 0; i < seatRows.length; i += seatChunk) {
  const batch = seatRows.slice(i, i + seatChunk);
  out.push('INSERT INTO seats (id, show_id, `row`, number, seat_type, price) VALUES');
  out.push(batch.map((s) => `  (${s[0]}, ${s[1]}, ${q(s[2])}, ${s[3]}, ${q(s[4])}, ${s[5]})`).join(',\n') + ';');
}
out.push('');

out.push('-- bookings (one confirmed demo booking per show)');
out.push('INSERT INTO bookings (id, user_id, show_id, status, total_amount) VALUES');
out.push(bookingRows.map((b) => `  (${b[0]}, ${b[1]}, ${b[2]}, ${q(b[3])}, ${b[4]})`).join(',\n') + ';');
out.push('');

out.push('-- booking_seats (the pre-booked ~15 seats per show)');
const bsChunk = 200;
for (let i = 0; i < bookingSeatRows.length; i += bsChunk) {
  const batch = bookingSeatRows.slice(i, i + bsChunk);
  out.push('INSERT INTO booking_seats (booking_id, seat_id, show_id) VALUES');
  out.push(batch.map((r) => `  (${r[0]}, ${r[1]}, ${r[2]})`).join(',\n') + ';');
}
out.push('');

out.push('-- payments (mock provider, one per demo booking)');
out.push('INSERT INTO payments (id, booking_id, provider, provider_ref, status, amount) VALUES');
out.push(paymentRows.map((p) => `  (${p[0]}, ${p[1]}, ${q(p[2])}, ${q(p[3])}, ${q(p[4])}, ${p[5]})`).join(',\n') + ';');
out.push('');

const target = path.join(__dirname, 'seed.sql');
fs.writeFileSync(target, out.join('\n'), 'utf8');
console.log(`Wrote ${target}`);
console.log(`  movies=${movies.length} theatres=${theatres.length} shows=${shows.length}`);
console.log(`  seats=${seatRows.length} bookings=${bookingRows.length} booking_seats=${bookingSeatRows.length} payments=${paymentRows.length}`);
