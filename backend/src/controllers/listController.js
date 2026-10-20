// src/controllers/listController.js
const listService = require('../services/listService');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  const { boardId, title } = req.body;
  const list = await listService.create(boardId, req.user.id, { title });
  res.status(201).json({ list });
});

exports.update = asyncHandler(async (req, res) => {
  const list = await listService.update(req.params.id, req.user.id, req.body);
  res.json({ list });
});

exports.remove = asyncHandler(async (req, res) => {
  await listService.remove(req.params.id, req.user.id);
  res.status(204).send();
});
