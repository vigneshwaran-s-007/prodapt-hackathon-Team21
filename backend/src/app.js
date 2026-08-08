// src/app.js — the Express application (no listen here, so tests can import it).

const express = require('express');
const cors = require('cors');
const passport = require('./config/passport');
const routes = require('./routes');
const errorHandler = require('./middleware/error');
const env = require('./config/env');

const app = express();

app.use(cors({ origin: env.frontendUrl, credentials: true }));
app.use(express.json());
app.use(passport.initialize());

app.use('/api', routes);

// 404 for anything unmatched, in the frozen error shape.
app.use((_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
});

app.use(errorHandler);

module.exports = app;
