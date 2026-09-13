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

// --- Checklist level list ---
exports.listChecklist = asyncHandler(async (req, res) => {
  const items = await listService.listChecklist(req.params.id, req.user.id);
  res.json({ items });
});

exports.addChecklistItem = asyncHandler(async (req, res) => {
  const item = await listService.addChecklistItem(
    req.params.id,
    req.user.id,
    req.body,
  );
  res.status(201).json({ item });
});

exports.updateChecklistItem = asyncHandler(async (req, res) => {
  const item = await listService.updateChecklistItem(
    req.params.id,
    req.user.id,
    req.params.itemId,
    req.body,
  );
  res.json({ item });
});

exports.removeChecklistItem = asyncHandler(async (req, res) => {
  await listService.removeChecklistItem(
    req.params.id,
    req.user.id,
    req.params.itemId,
  );
  res.status(204).send();
});

// Push tracker per list: commit/PR yang mereferensikan issue di checklist-nya.
exports.pushTracker = asyncHandler(async (req, res) => {
  const entries = await listService.pushTracker(req.params.id, req.user.id);
  res.json({ entries });
});
