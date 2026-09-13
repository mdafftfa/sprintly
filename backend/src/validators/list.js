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

// --- Checklist level list ---
const checklistItemCreateSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid list id"),
  body("content")
    .exists({ checkFalsy: true })
    .withMessage("content is required")
    .bail()
    .isString()
    .withMessage("content must be a string")
    .bail()
    .trim()
    .isLength({ min: 1, max: 300 })
    .withMessage("content must be between 1 and 300 characters"),
  // null = item tanpa tautan Gitea (default), angka = langsung tautkan ke issue.
  body("giteaIssueId")
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage("giteaIssueId must be a positive integer"),
];

const checklistItemUpdateSchema = [
  param("id")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("id must be a valid list id"),
  param("itemId")
    .matches(/^c[a-z0-9]{24}$/)
    .withMessage("itemId must be a valid checklist item id"),
  body("content")
    .optional()
    .trim()
    .isLength({ min: 1, max: 300 })
    .withMessage("content must be between 1 and 300 characters"),
  body("isDone").optional().isBoolean().withMessage("isDone must be a boolean"),
  // null = lepas tautan, angka = tautkan/ganti issue.
  body("giteaIssueId")
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage("giteaIssueId must be a positive integer"),
];

module.exports = {
  createSchema,
  updateSchema,
  checklistItemCreateSchema,
  checklistItemUpdateSchema,
};
