// src/controllers/giteaController.js
const giteaService = require("../services/giteaService");
const asyncHandler = require("../utils/asyncHandler");

exports.link = asyncHandler(async (req, res) => {
  const { owner, repo, issueId, title, body } = req.body;
  const { link, webhook } = await giteaService.linkCardToIssue(
    req.params.cardId,
    req.user.id,
    { owner, repo, issueId, title, body },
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
  const result = await giteaService.handleWebhook(req.body, signature);
  res.json(result);
});
