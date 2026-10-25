// src/routes/cardRoutes.js
const express = require("express");
const ctrl = require("../controllers/cardController");
const { authenticate } = require("../middlewares/auth");
const {
  createSchema,
  updateSchema,
  addLabelSchema,
  addAssigneeSchema,
} = require("../validators/card");
const { validate } = require("../middlewares/validate");

const router = express.Router();
router.use(authenticate);

router.post("/", createSchema, validate, ctrl.create);
router.get("/:id", ctrl.get);
router.patch("/:id", updateSchema, validate, ctrl.update);
// DELETE = arsipkan; tambahkan ?permanent=true untuk hapus permanen.
router.delete("/:id", ctrl.remove);
router.post("/:id/restore", ctrl.restore);
router.post("/:id/labels", addLabelSchema, validate, ctrl.addLabel);
router.delete("/:id/labels/:labelId", ctrl.removeLabel);
router.post("/:id/assignees", addAssigneeSchema, validate, ctrl.addAssignee);
router.delete("/:id/assignees/:userId", ctrl.removeAssignee);
router.get("/:id/activity", ctrl.listActivity);
router.post("/:id/checklist", ctrl.addChecklistItem);
router.patch("/:id/checklist/:itemId", ctrl.updateChecklistItem);
router.delete("/:id/checklist/:itemId", ctrl.removeChecklistItem);

module.exports = router;
