// src/controllers/boardController.js
const boardService = require('../services/boardService');
const impactService = require('../services/impactService');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const { workspaceId } = req.query;
  const boards = await boardService.listByWorkspace(workspaceId, req.user.id);
  res.json({ boards });
});

exports.create = asyncHandler(async (req, res) => {
  const { workspaceId } = req.body;
  const board = await boardService.create(workspaceId, req.user.id, req.body);
  res.status(201).json({ board });
});

exports.get = asyncHandler(async (req, res) => {
  const board = await boardService.getById(req.params.id, req.user.id);
  if (!board) return res.status(404).json({ error: 'Board not found' });
  res.json({ board });
});

exports.update = asyncHandler(async (req, res) => {
  const board = await boardService.update(req.params.id, req.user.id, req.body);
  res.json({ board });
});

exports.remove = asyncHandler(async (req, res) => {
  await boardService.remove(req.params.id, req.user.id);
  res.status(204).send();
});

// Angka dampak buat peringatan sebelum hapus board.
exports.impact = asyncHandler(async (req, res) => {
  const impact = await impactService.forBoard(req.params.id, req.user.id);
  res.json({ impact });
});
