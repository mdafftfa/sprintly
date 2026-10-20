// src/validators/list.js
const { body, param } = require("express-validator");

const createSchema = [
  body("boardId")
    .exists({ checkFalsy: true })
    .withMessage("boardId is required")
    .bail()
    .isString()
    .withMessage("boardId must be a string")
    .bail()
    .trim()
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("boardId must be a valid board id"),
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
];

const updateSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid list id"),
  body("title")
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("title must be between 1 and 100 characters"),
  body("position")
    .optional()
    .isInt({ min: 0 })
    .withMessage("position must be a non-negative integer"),
];

module.exports = {
  createSchema,
  updateSchema,
};
