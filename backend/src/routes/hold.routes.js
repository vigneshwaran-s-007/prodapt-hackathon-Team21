// src/routes/hold.routes.js — /api/holds (require auth)

const express = require('express');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const ctrl = require('../controllers/hold.controller');

const router = express.Router();

router.post('/', requireAuth, validate({ body: ctrl.holdSchema }), asyncHandler(ctrl.create));
router.delete('/', requireAuth, validate({ body: ctrl.holdSchema }), asyncHandler(ctrl.remove));

module.exports = router;
