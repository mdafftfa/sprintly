// src/controllers/commentController.js
const commentService = require('../services/commentService');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const comments = await commentService.listByCard(req.params.cardId, req.user.id);
  res.json({ comments });
});

exports.create = asyncHandler(async (req, res) => {
  const { content } = req.body;
  const comment = await commentService.create(req.params.cardId, req.user.id, { content });
  res.status(201).json({ comment });
});

exports.remove = asyncHandler(async (req, res) => {
  await commentService.remove(req.params.id, req.user.id);
  res.status(204).send();
});
