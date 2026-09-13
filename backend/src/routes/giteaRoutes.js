// src/routes/giteaRoutes.js
const express = require("express");
const ctrl = require("../controllers/giteaController");
const { authenticate } = require("../middlewares/auth");
const { linkSchema } = require("../validators/gitea");
const { validate } = require("../middlewares/validate");

const router = express.Router();

// Public webhook endpoint (signature-verified inside)
router.post("/webhook", ctrl.webhook);

// Authenticated endpoints
router.use(authenticate);
router.get("/repos", ctrl.listRepos);
router.get("/repos/:owner/:repo/issues", ctrl.listRepoIssues);
router.get("/cards/:cardId/repo-issues", ctrl.listCardIssues);
router.get("/lists/:listId/repo-issues", ctrl.listListIssues);
router.post("/cards/:cardId/link", linkSchema, validate, ctrl.link);
router.post("/cards/:cardId/sync", ctrl.sync);
router.delete("/cards/:cardId/link/:linkId", ctrl.unlink);
router.get("/cards/:cardId", ctrl.details);
router.get("/boards/:boardId/push-events", ctrl.listBoardPushEvents);
router.get("/boards/:boardId/importable-issues", ctrl.listImportableIssues);
router.post("/boards/:boardId/import", ctrl.importIssues);

module.exports = router;
