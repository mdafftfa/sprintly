// src/routes/workspaceRoutes.js
const express = require("express");
const ctrl = require("../controllers/workspaceController");
const { authenticate } = require("../middlewares/auth");
const {
  createSchema,
  updateSchema,
  inviteMemberSchema,
  giteaRepoSchema,
} = require("../validators/workspace");
const { validate } = require("../middlewares/validate");

const router = express.Router();
router.use(authenticate);

router.get("/", ctrl.list);
router.post("/", createSchema, validate, ctrl.create);

// Undangan milik user yang sedang login (bukan spesifik satu workspace)
router.get("/invites/mine", ctrl.listMyInvites);
router.post("/invites/:membershipId/accept", ctrl.acceptInvite);
router.post("/invites/:membershipId/decline", ctrl.declineInvite);
router.get("/notifications/mine", ctrl.listNotifications);
router.post("/notifications/:notificationId/read", ctrl.readNotification);

router.get("/:id", ctrl.get);
router.patch("/:id", updateSchema, validate, ctrl.update);
router.delete("/:id", ctrl.remove);

// Ringkasan dampak (jumlah board/list/card/tautan issue) — buat peringatan
// sebelum hapus workspace atau putuskan repo Gitea.
router.get("/:id/impact", ctrl.impact);

// Isi arsip (board & card yang diarsipkan) + tombol pulihkan di dashboard.
router.get("/:id/archive", ctrl.listArchive);

router.get("/:id/members", ctrl.listMembers);
router.get("/:id/members/search", ctrl.searchInvitableUsers);
router.post("/:id/members", inviteMemberSchema, validate, ctrl.inviteMember);
router.delete("/:id/members/:userId", ctrl.removeMember);

// Satu workspace = satu repo Gitea
router.patch(
  "/:id/gitea-repo",
  giteaRepoSchema,
  validate,
  ctrl.connectGiteaRepo,
);
router.delete("/:id/gitea-repo", ctrl.disconnectGiteaRepo);

module.exports = router;
