// src/validators/doc.js
const { body, param } = require("express-validator");

const createSchema = [
  param("workspaceId").matches(/^c[a-z0-9]{24}$/),
  body("title").optional().trim().isLength({ min: 1, max: 200 }),
  body("content").optional().isString(),
  body("parentId").optional({ nullable: true }).isString(),
];

const updateSchema = [
  param("id").matches(/^c[a-z0-9]{24}$/),
  body("title").optional().trim().isLength({ min: 1, max: 200 }),
  body("content").optional().isString(),
  body("parentId").optional({ nullable: true }).isString(),
  body("position").optional().isInt({ min: 0 }),
];

module.exports = { createSchema, updateSchema };
