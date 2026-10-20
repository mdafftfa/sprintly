// src/validators/card.js
const { body, param } = require("express-validator");

const createSchema = [
  body("listId")
    .exists({ checkFalsy: true })
    .withMessage("listId is required")
    .bail()
    .isString()
    .withMessage("listId must be a string")
    .bail()
    .trim()
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("listId must be a valid list id"),
  body("title")
    .exists({ checkFalsy: true })
    .withMessage("title is required")
    .bail()
    .isString()
    .withMessage("title must be a string")
    .bail()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage("title must be between 1 and 200 characters"),
  body("description").optional().trim(),
  body("priority")
    .optional()
    .isIn(["low", "normal", "high", "urgent"])
    .withMessage("priority must be low, normal, high, or urgent"),
  body("dueDate")
    .optional()
    .isISO8601()
    .withMessage("dueDate must be a valid ISO 8601 date"),
];

const updateSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid card id"),
  body("title")
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage("title must be between 1 and 200 characters"),
  body("description").optional().trim(),
  body("priority")
    .optional()
    .isIn(["low", "normal", "high", "urgent"])
    .withMessage("priority must be low, normal, high, or urgent"),
  body("dueDate")
    .optional()
    .isISO8601()
    .withMessage("dueDate must be a valid ISO 8601 date"),
  body("isDone")
    .optional()
    .isBoolean()
    .withMessage("isDone must be a boolean"),
  body("position").optional().isInt({ min: 0 }),
  body("listId")
    .optional()
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("listId must be a valid list id"),
];

const addLabelSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid card id"),
  body("labelId")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("labelId must be a valid label id"),
];

const addAssigneeSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid card id"),
  body("userId")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("userId must be a valid user id"),
];

module.exports = {
  createSchema,
  updateSchema,
  addLabelSchema,
  addAssigneeSchema,
};
