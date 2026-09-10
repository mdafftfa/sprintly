// src/validators/auth.js
const { body } = require("express-validator");

const registerSchema = [
  body("email").isEmail().withMessage("Valid email required").normalizeEmail(),
  body("name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Name 2-100 chars"),
  body("password").isLength({ min: 6 }).withMessage("Password min 6 chars"),
];

const loginSchema = [
  body("email").isEmail().withMessage("Valid email required").normalizeEmail(),
  body("password").notEmpty().withMessage("Password required"),
];

const giteaSchema = [
  body("pat").isString().withMessage("PAT is required"),
  body("username").optional().isString(),
];

const forgotPasswordSchema = [
  body("email").isEmail().withMessage("Valid email required").normalizeEmail(),
];

const resetPasswordSchema = [
  body("token")
    .isString()
    .isLength({ min: 32 })
    .withMessage("Token tidak valid"),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password minimal 6 karakter"),
];

module.exports = {
  registerSchema,
  loginSchema,
  giteaSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};
