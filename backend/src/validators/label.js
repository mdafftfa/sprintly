// src/validators/label.js
const { body, param } = require("express-validator");

const createSchema = [
  body("boardId")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("boardId must be a valid board id"),
  body("name")
    .exists({ checkFalsy: true })
    .withMessage("name is required")
    .bail()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage("name must be between 1 and 50 characters"),
  body("color").isHexColor().withMessage("color must be a valid hex color"),
];

const updateSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid label id"),
  body("name")
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage("name must be between 1 and 50 characters"),
  body("color")
    .optional()
    .isHexColor()
    .withMessage("color must be a valid hex color"),
];

module.exports = { createSchema, updateSchema };
