// src/validators/board.js
const { body, param } = require("express-validator");

const createSchema = [
  body("workspaceId")
    .exists({ checkFalsy: true })
    .withMessage("workspaceId is required")
    .bail()
    .isString()
    .withMessage("workspaceId must be a string")
    .bail()
    .trim()
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("workspaceId must be a valid workspace id"),
  body("title")
    .exists({ checkFalsy: true })
    .withMessage("title is required")
    .bail()
    .isString()
    .withMessage("title must be a string")
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("title must be between 1 and 100 characters"),
  body("color")
    .optional()
    .matches(/^#[0-9A-Fa-f]{6}$/)
    .withMessage("color must be a 6-digit hex color such as #FACC15"),
];

const updateSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid board id"),
  body("title")
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("title must be between 1 and 100 characters"),
  body("color")
    .optional()
    .isHexColor()
    .withMessage("color must be a valid hex color"),
];

module.exports = { createSchema, updateSchema };
