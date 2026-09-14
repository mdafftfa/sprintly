// src/controllers/docController.js
const service = require("../services/docService");
const giteaService = require("../services/giteaService");
const asyncHandler = require("../utils/asyncHandler");

exports.listTree = asyncHandler(async (req, res) => {
  const docs = await service.listTree(req.params.workspaceId, req.user.id, {
    includeDeleted: req.query.includeDeleted === "true",
  });
  res.json({ docs });
});

exports.get = asyncHandler(async (req, res) => {
  const doc = await service.getById(req.params.id, req.user.id);
  res.json({ doc });
});

exports.create = asyncHandler(async (req, res) => {
  const doc = await service.create(
    req.params.workspaceId,
    req.user.id,
    req.body,
  );
  res.status(201).json({ doc });
});

exports.update = asyncHandler(async (req, res) => {
  const doc = await service.update(req.params.id, req.user.id, req.body);
  res.json({ doc });
});

exports.remove = asyncHandler(async (req, res) => {
  await service.remove(req.params.id, req.user.id);
  res.status(204).send();
});

exports.restore = asyncHandler(async (req, res) => {
  const doc = await service.restore(req.params.id, req.user.id);
  res.json({ doc });
});

exports.search = asyncHandler(async (req, res) => {
  const docs = await service.search(
    req.params.workspaceId,
    req.user.id,
    req.query.q,
  );
  res.json({ docs });
});

exports.pushToGitea = asyncHandler(async (req, res) => {
  const doc = await service.getById(req.params.id, req.user.id);
  const wikiPage = await giteaService.pushDocToGiteaWiki(doc, req.user.id);
  res.json({ wikiPage });
});
