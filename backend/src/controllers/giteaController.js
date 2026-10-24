// src/controllers/giteaController.js
const giteaService = require("../services/giteaService");
const asyncHandler = require("../utils/asyncHandler");

exports.link = asyncHandler(async (req, res) => {
  const { issueId, title, body } = req.body;
  const { link, webhook } = await giteaService.linkCardToIssue(
    req.params.cardId,
    req.user.id,
    { issueId, title, body },
  );
  res.status(201).json({ link, webhook });
});

exports.sync = asyncHandler(async (req, res) => {
  const links = await giteaService.syncCardGitea(
    req.params.cardId,
    req.user.id,
  );
  res.json({ links });
});

exports.unlink = asyncHandler(async (req, res) => {
  await giteaService.unlinkCard(
    req.params.cardId,
    req.user.id,
    req.params.linkId,
  );
  res.status(204).send();
});

exports.details = asyncHandler(async (req, res) => {
  const details = await giteaService.getCardGiteaDetails(
    req.params.cardId,
    req.user.id,
  );
  res.json({ details });
});

exports.webhook = asyncHandler(async (req, res) => {
  const signature =
    req.headers["x-gitea-signature"] || req.headers["x-hub-signature-256"];
  const result = await giteaService.handleWebhook(
    req.body,
    signature,
    req.rawBody,
  );
  res.json(result);
});

exports.listRepos = asyncHandler(async (req, res) => {
  const result = await giteaService.listUserRepos(req.user.id, {
    q: req.query.q || "",
    page: Number(req.query.page) || 1,
    limit: Number(req.query.limit) || 20,
  });
  res.json(result);
});

exports.listRepoIssues = asyncHandler(async (req, res) => {
  const { owner, repo } = req.params;
  const { state } = req.query;
  const issues = await giteaService.listRepoIssues(
    req.user.id,
    owner,
    repo,
    state || "open",
  );
  res.json({ issues });
});

exports.listCardIssues = asyncHandler(async (req, res) => {
  const { state } = req.query;
  const result = await giteaService.listIssuesForCard(
    req.params.cardId,
    req.user.id,
    state || "open",
  );
  res.json(result);
});

exports.listBoardPushEvents = asyncHandler(async (req, res) => {
  const events = await giteaService.listPushEventsForBoard(
    req.params.boardId,
    req.user.id,
  );
  res.json({ events });
});

exports.listBoardCommits = asyncHandler(async (req, res) => {
  const result = await giteaService.listBoardCommits(
    req.params.boardId,
    req.user.id,
    {
      branch: req.query.branch || null,
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 20,
    },
  );
  res.json(result);
});

exports.listBoardBranches = asyncHandler(async (req, res) => {
  const result = await giteaService.listBoardBranches(
    req.params.boardId,
    req.user.id,
  );
  res.json(result);
});

exports.listImportableIssues = asyncHandler(async (req, res) => {
  const result = await giteaService.listImportableIssues(
    req.params.boardId,
    req.user.id,
  );
  res.json(result);
});

exports.importIssues = asyncHandler(async (req, res) => {
  const cards = await giteaService.importIssuesAsCards(
    req.params.boardId,
    req.user.id,
    req.body,
  );
  res.status(201).json({ cards });
});
