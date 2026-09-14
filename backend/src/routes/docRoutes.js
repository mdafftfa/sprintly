// src/routes/docRoutes.js
const express = require("express");
const ctrl = require("../controllers/docController");
const { authenticate } = require("../middlewares/auth");
const { validate } = require("../middlewares/validate");
const { createSchema, updateSchema } = require("../validators/doc");

const router = express.Router();
router.use(authenticate);

router.get("/workspaces/:workspaceId/docs", ctrl.listTree);
router.get("/workspaces/:workspaceId/docs/search", ctrl.search);
router.post(
  "/workspaces/:workspaceId/docs",
  createSchema,
  validate,
  ctrl.create,
);

router.get("/docs/:id", ctrl.get);
router.patch("/docs/:id", updateSchema, validate, ctrl.update);
router.delete("/docs/:id", ctrl.remove);
router.post("/docs/:id/restore", ctrl.restore);
router.post("/docs/:id/push-to-gitea", ctrl.pushToGitea);

module.exports = router;
