// src/controllers/timeTrackingController.js
const service = require("../services/timeTrackingService");
const asyncHandler = require("../utils/asyncHandler");

exports.getRunning = asyncHandler(async (req, res) => {
  const entry = await service.getRunningTimer(req.user.id);
  res.json({ entry });
});

exports.start = asyncHandler(async (req, res) => {
  const entry = await service.startTimer(
    req.params.cardId,
    req.user.id,
    req.body,
  );
  res.status(201).json({ entry });
});

exports.stop = asyncHandler(async (req, res) => {
  const entry = await service.stopTimer(req.user.id, req.body);
  res.json({ entry });
});

exports.addManual = asyncHandler(async (req, res) => {
  const entry = await service.addManualEntry(
    req.params.cardId,
    req.user.id,
    req.body,
  );
  res.status(201).json({ entry });
});

exports.update = asyncHandler(async (req, res) => {
  const entry = await service.updateEntry(req.params.id, req.user.id, req.body);
  res.json({ entry });
});

exports.remove = asyncHandler(async (req, res) => {
  await service.removeEntry(req.params.id, req.user.id);
  res.status(204).send();
});

exports.listByCard = asyncHandler(async (req, res) => {
  const entries = await service.listByCard(req.params.cardId, req.user.id);
  res.json({ entries });
});

exports.summaryByBoard = asyncHandler(async (req, res) => {
  const summary = await service.summaryByBoard(req.params.boardId, req.user.id);
  res.json({ summary });
});

exports.report = asyncHandler(async (req, res) => {
  const data = await service.report({
    workspaceId: req.query.workspaceId,
    from: req.query.from,
    to: req.query.to,
    cardId: req.query.cardId,
    userId: req.user.id,
  });
  res.json(data);
});
