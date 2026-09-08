// src/routes/workspaceRoutes.js
const express = require("express");
const ctrl = require("../controllers/workspaceController");
const { authenticate } = require("../middlewares/auth");
const {
  createSchema,
  updateSchema,
  inviteMemberSchema,
} = require("../validators/workspace");
const { validate } = require("../middlewares/validate");

const router = express.Router();
router.use(authenticate);

router.get("/", ctrl.list);
router.post("/", createSchema, validate, ctrl.create);
router.get("/:id", ctrl.get);
router.patch("/:id", updateSchema, validate, ctrl.update);
router.delete("/:id", ctrl.remove);

router.get("/:id/members", ctrl.listMembers);
router.post("/:id/members", inviteMemberSchema, validate, ctrl.inviteMember);
router.delete("/:id/members/:userId", ctrl.removeMember);

module.exports = router;
