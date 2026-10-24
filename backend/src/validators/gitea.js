// src/validators/gitea.js
const { body, query } = require("express-validator");

const linkSchema = [
  // owner/repo TIDAK diminta lagi dari body — selalu ikut repo yang sudah
  // terhubung ke workspace card ini (lihat giteaService.getWorkspaceGiteaRepo).
  body("issueId").optional().isInt({ min: 1 }),
  body("title").optional().trim().isLength({ min: 1 }),
  body("body").optional().trim(),
];

const listReposSchema = [
  query("q")
    .optional()
    .isString()
    .withMessage("q must be a string")
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage("q must be at most 100 characters"),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be a positive integer")
    .toInt(),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage("limit must be between 1 and 50")
    .toInt(),
];

// Query buat GET /boards/:boardId/commits — branch opsional (kosong = branch
// default repo), limit dibatasi 50 supaya satu request tidak menarik terlalu
// banyak commit sekaligus.
const commitListSchema = [
  query("branch")
    .optional()
    .isString()
    .withMessage("branch must be a string")
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage("branch must be at most 100 characters"),
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("page must be a positive integer")
    .toInt(),
  query("limit")
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage("limit must be between 1 and 50")
    .toInt(),
];

module.exports = { linkSchema, listReposSchema, commitListSchema };
