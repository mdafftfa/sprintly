// src/validators/workspace.js
const { body, param, query } = require("express-validator");

const createSchema = [
  body("name")
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Name 1-100 chars"),
  body("description").optional().trim().isLength({ max: 500 }),
];

const updateSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid workspace id"),
  body("name")
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("name must be between 1 and 100 characters"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("description must be at most 500 characters"),
];

module.exports = { createSchema, updateSchema };
