// src/controllers/workspaceController.js
const workspaceService = require("../services/workspaceService");
const permissionService = require("../services/permissionService");
const asyncHandler = require("../utils/asyncHandler");

exports.list = asyncHandler(async (req, res) => {
  const workspaces = await workspaceService.listForUser(req.user.id);
  res.json({ workspaces });
});

exports.create = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.create(req.user.id, req.body);
  res.status(201).json({ workspace });
});

exports.get = asyncHandler(async (req, res) => {
  await permissionService.requireMembership(req.user.id, req.params.id);
  const workspace = await workspaceService.getWorkspaceOrThrow(req.params.id);
  res.json({ workspace });
});

exports.update = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.update(
    req.params.id,
    req.user.id,
    req.body,
  );
  res.json({ workspace });
});

exports.remove = asyncHandler(async (req, res) => {
  await workspaceService.remove(req.params.id, req.user.id);
  res.status(204).send();
});

exports.listMembers = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.listMembers(
    req.params.id,
    req.user.id,
  );
  res.json({ workspace });
});

exports.inviteMember = asyncHandler(async (req, res) => {
  const member = await workspaceService.inviteMember(
    req.params.id,
    req.user.id,
    req.body,
  );
  res.status(201).json({ member });
});

exports.removeMember = asyncHandler(async (req, res) => {
  await workspaceService.removeMember(
    req.params.id,
    req.user.id,
    req.params.userId,
  );
  res.status(204).send();
});
