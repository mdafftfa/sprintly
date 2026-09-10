// src/validators/gitea.js
const { body } = require("express-validator");

const linkSchema = [
  // owner/repo TIDAK diminta lagi dari body — selalu ikut repo yang sudah
  // terhubung ke workspace card ini (lihat giteaService.getWorkspaceGiteaRepo).
  body("issueId").optional().isInt({ min: 1 }),
  body("title").optional().trim().isLength({ min: 1 }),
  body("body").optional().trim(),
];

module.exports = { linkSchema };
