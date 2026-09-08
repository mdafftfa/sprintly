// src/validators/comment.js
const { body, param } = require("express-validator");

const createSchema = [
  param("cardId")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("cardId must be a valid card id"),
  body("content")
    .exists({ checkFalsy: true })
    .withMessage("content is required")
    .bail()
    .trim()
    .isLength({ min: 1, max: 5000 })
    .withMessage("content must be between 1 and 5000 characters"),
];

module.exports = { createSchema };
