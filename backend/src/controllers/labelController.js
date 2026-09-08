// src/controllers/labelController.js
const labelService = require('../services/labelService');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const { boardId } = req.query;
  const labels = await labelService.listByBoard(boardId, req.user.id);
  res.json({ labels });
});

exports.create = asyncHandler(async (req, res) => {
  const { boardId, name, color } = req.body;
  const label = await labelService.create(boardId, req.user.id, { name, color });
  res.status(201).json({ label });
});

exports.update = asyncHandler(async (req, res) => {
  const label = await labelService.update(req.params.id, req.user.id, req.body);
  res.json({ label });
});

exports.remove = asyncHandler(async (req, res) => {
  await labelService.remove(req.params.id, req.user.id);
  res.status(204).send();
});
