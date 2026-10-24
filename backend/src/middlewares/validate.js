// src/middlewares/validate.js
const { validationResult } = require('express-validator');
const ApiError = require('../utils/apiError');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map((e) => ({ field: e.path, message: e.msg }));
    throw ApiError.badRequest('Validation failed', details);
  }
  next();
}

module.exports = { validate };
