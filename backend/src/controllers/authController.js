// src/controllers/authController.js
const authService = require('../services/authService');
const { signToken } = require('../utils/jwt');
const asyncHandler = require('../utils/asyncHandler');

exports.register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  const token = signToken(user);
  res.status(201).json({ user, token });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await authService.login(req.body);
  const token = signToken(user);
  res.json({ user, token });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

exports.updateGitea = asyncHandler(async (req, res) => {
  const { pat, username } = req.body;
  const user = await authService.updateGiteaPat(req.user.id, pat, username);
  res.json({ user });
});

exports.disconnectGitea = asyncHandler(async (req, res) => {
  const user = await authService.removeGiteaPat(req.user.id);
  res.json({ user });
});
