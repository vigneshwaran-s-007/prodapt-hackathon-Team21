// src/routes/movie.routes.js — /api/movies/* (public browsing, no auth)

const express = require('express');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const ctrl = require('../controllers/movie.controller');

const router = express.Router();

router.get('/', validate({ query: ctrl.listQuery }), asyncHandler(ctrl.list));
router.get('/:id', validate({ params: ctrl.idParams }), asyncHandler(ctrl.detail));

module.exports = router;
