// src/validators/gitea.js
const { body } = require('express-validator');

const linkSchema = [
  body('owner').trim().notEmpty().withMessage('repo owner required'),
  body('repo').trim().notEmpty().withMessage('repo name required'),
  body('issueId').optional().isInt({ min: 1 }),
  body('title').optional().trim().isLength({ min: 1 }),
  body('body').optional().trim(),
];

module.exports = { linkSchema };
