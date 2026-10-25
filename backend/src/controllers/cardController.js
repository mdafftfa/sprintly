// src/controllers/cardController.js
const cardService = require("../services/cardService");
const asyncHandler = require("../utils/asyncHandler");

exports.create = asyncHandler(async (req, res) => {
  const { listId } = req.body;
  const card = await cardService.create(listId, req.user.id, req.body);
  res.status(201).json({ card });
});

exports.get = asyncHandler(async (req, res) => {
  const card = await cardService.getById(req.params.id, req.user.id);
  res.json({ card });
});

exports.update = asyncHandler(async (req, res) => {
  const card = await cardService.update(req.params.id, req.user.id, req.body);
  res.json({ card });
});

// DELETE = arsipkan (soft delete) supaya isi card tidak hilang tanpa sengaja.
// Hapus permanen harus eksplisit: DELETE /cards/:id?permanent=true.
exports.remove = asyncHandler(async (req, res) => {
  if (req.query.permanent === "true") {
    await cardService.remove(req.params.id, req.user.id);
  } else {
    await cardService.archive(req.params.id, req.user.id);
  }
  res.status(204).send();
});

exports.restore = asyncHandler(async (req, res) => {
  const card = await cardService.restore(req.params.id, req.user.id);
  res.json({ card });
});

exports.addLabel = asyncHandler(async (req, res) => {
  const { labelId } = req.body;
  const result = await cardService.addLabel(
    req.params.id,
    req.user.id,
    labelId,
  );
  res.status(201).json({ result });
});

exports.removeLabel = asyncHandler(async (req, res) => {
  await cardService.removeLabel(req.params.id, req.user.id, req.params.labelId);
  res.status(204).send();
});

exports.addAssignee = asyncHandler(async (req, res) => {
  const { userId } = req.body;
  const result = await cardService.addAssignee(
    req.params.id,
    req.user.id,
    userId,
  );
  res.status(201).json({ result });
});

exports.removeAssignee = asyncHandler(async (req, res) => {
  await cardService.removeAssignee(
    req.params.id,
    req.user.id,
    req.params.userId,
  );
  res.status(204).send();
});

exports.listActivity = asyncHandler(async (req, res) => {
  const logs = await cardService.listActivity(req.params.id, req.user.id);
  res.json({ logs });
});

exports.addChecklistItem = asyncHandler(async (req, res) => {
  const item = await cardService.addChecklistItem(
    req.params.id,
    req.user.id,
    req.body.content,
  );
  res.status(201).json({ item });
});

exports.updateChecklistItem = asyncHandler(async (req, res) => {
  const item = await cardService.updateChecklistItem(
    req.params.id,
    req.user.id,
    req.params.itemId,
    req.body,
  );
  res.json({ item });
});

exports.removeChecklistItem = asyncHandler(async (req, res) => {
  await cardService.removeChecklistItem(
    req.params.id,
    req.user.id,
    req.params.itemId,
  );
  res.status(204).send();
});
