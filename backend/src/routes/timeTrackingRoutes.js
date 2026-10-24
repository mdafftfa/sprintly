// src/routes/timeTrackingRoutes.js
const express = require("express");
const ctrl = require("../controllers/timeTrackingController");
const { authenticate } = require("../middlewares/auth");
const { validate } = require("../middlewares/validate");
const {
  startSchema,
  stopSchema,
  manualSchema,
  updateSchema,
} = require("../validators/timeTracking");

const router = express.Router();
router.use(authenticate);

// Timer berjalan milik user (buat restore state di frontend)
router.get("/running", ctrl.getRunning);

// Start/stop timer
router.post("/cards/:cardId/start", startSchema, validate, ctrl.start);
router.post("/stop", stopSchema, validate, ctrl.stop);

// Entry manual
router.post("/cards/:cardId/manual", manualSchema, validate, ctrl.addManual);

// CRUD entry
router.patch("/:id", updateSchema, validate, ctrl.update);
router.delete("/:id", ctrl.remove);

// List & report
router.get("/cards/:cardId", ctrl.listByCard);
router.get("/boards/:boardId/summary", ctrl.summaryByBoard);
router.get("/report", ctrl.report);

module.exports = router;
