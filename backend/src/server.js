// server/src/server.js — Entry point to start the Node.js server
const app = require('./app');

const PORT = Number(process.env.PORT || 3000);

app.listen(PORT, () => {
  console.log(`[Server] Movie Ticket Booking API is active on port ${PORT}`);
  console.log(`[Server] Database target: ${process.env.MYSQL_HOST}:${process.env.MYSQL_PORT}`);
  console.log(`[Server] Active AI Provider: ${process.env.AI_PROVIDER || 'mock'}`);
});
