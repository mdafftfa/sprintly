// src/validators/timeTracking.js
const { body, param } = require("express-validator");

const cardIdParam = param("cardId")
  .matches(/^c[a-z0-9]{24}$/)
  .withMessage("cardId must be a valid card id");

const startSchema = [
  cardIdParam,
  body("note").optional().trim().isLength({ max: 500 }),
];

const stopSchema = [body("note").optional().trim().isLength({ max: 500 })];

const manualSchema = [
  cardIdParam,
  body("startedAt").isISO8601().withMessage("startedAt harus ISO 8601"),
  body("endedAt").isISO8601().withMessage("endedAt harus ISO 8601"),
  body("note").optional().trim().isLength({ max: 500 }),
  body("billable").optional().isBoolean(),
];

const updateSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id tidak valid"),
  body("startedAt").optional().isISO8601(),
  body("endedAt").optional().isISO8601(),
  body("note").optional().trim().isLength({ max: 500 }),
  body("billable").optional().isBoolean(),
];

module.exports = { startSchema, stopSchema, manualSchema, updateSchema };
