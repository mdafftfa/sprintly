// src/routes/listRoutes.js
const express = require('express');
const ctrl = require('../controllers/listController');
const { authenticate } = require('../middlewares/auth');
const {
  createSchema,
  updateSchema,
  checklistItemCreateSchema,
  checklistItemUpdateSchema,
} = require('../validators/list');
const { validate } = require('../middlewares/validate');

const router = express.Router();
router.use(authenticate);

router.post('/', createSchema, validate, ctrl.create);

// Checklist level list. Didaftarkan sebelum '/:id' generic supaya path-nya
// tidak ketiban handler lain.
router.get('/:id/checklist', ctrl.listChecklist);
router.post(
  '/:id/checklist',
  checklistItemCreateSchema,
  validate,
  ctrl.addChecklistItem,
);
router.patch(
  '/:id/checklist/:itemId',
  checklistItemUpdateSchema,
  validate,
  ctrl.updateChecklistItem,
);
router.delete('/:id/checklist/:itemId', ctrl.removeChecklistItem);
router.get('/:id/push-tracker', ctrl.pushTracker);

router.patch('/:id', updateSchema, validate, ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
