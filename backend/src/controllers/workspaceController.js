// src/controllers/workspaceController.js
const workspaceService = require("../services/workspaceService");
const notificationService = require("../services/notificationService");
const permissionService = require("../services/permissionService");
const impactService = require("../services/impactService");
const archiveService = require("../services/archiveService");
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

exports.connectGiteaRepo = asyncHandler(async (req, res) => {
  const { owner, repo } = req.body;
  const result = await workspaceService.connectGiteaRepo(
    req.params.id,
    req.user.id,
    { owner, repo },
  );
  res.json(result);
});

exports.disconnectGiteaRepo = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.disconnectGiteaRepo(
    req.params.id,
    req.user.id,
  );
  res.json({ workspace });
});

exports.remove = asyncHandler(async (req, res) => {
  await workspaceService.remove(req.params.id, req.user.id);
  res.status(204).send();
});

// Angka dampak buat peringatan sebelum hapus workspace / putuskan repo Gitea.
exports.impact = asyncHandler(async (req, res) => {
  const impact = await impactService.forWorkspace(req.params.id, req.user.id);
  res.json({ impact });
});

// Isi arsip workspace (board & card yang di-soft-delete) untuk modal Arsip.
exports.listArchive = asyncHandler(async (req, res) => {
  const archive = await archiveService.listForWorkspace(
    req.params.id,
    req.user.id,
  );
  res.json(archive);
});

exports.listMembers = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.listMembers(
    req.params.id,
    req.user.id,
  );
  res.json({ workspace });
});

exports.searchInvitableUsers = asyncHandler(async (req, res) => {
  const users = await workspaceService.searchInvitableUsers(
    req.params.id,
    req.user.id,
    req.query.q,
  );
  res.json({ users });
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

exports.listMyInvites = asyncHandler(async (req, res) => {
  const invites = await workspaceService.listMyPendingInvites(req.user.id);
  res.json({ invites });
});

exports.acceptInvite = asyncHandler(async (req, res) => {
  const membership = await workspaceService.acceptInvite(
    req.params.membershipId,
    req.user.id,
  );
  res.json({ membership });
});

exports.declineInvite = asyncHandler(async (req, res) => {
  await workspaceService.declineInvite(req.params.membershipId, req.user.id);
  res.status(204).send();
});

exports.listNotifications = asyncHandler(async (req, res) => {
  const notifications = await notificationService.listForUser(req.user.id);
  res.json({ notifications });
});

exports.readNotification = asyncHandler(async (req, res) => {
  await notificationService.markRead(req.params.notificationId, req.user.id);
  res.status(204).send();
});
