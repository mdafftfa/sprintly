// src/routes/workspaceRoutes.js
const express = require('express');
const ctrl = require('../controllers/workspaceController');
const { authenticate } = require('../middlewares/auth');
const { createSchema, updateSchema } = require('../validators/workspace');
const { validate } = require('../middlewares/validate');

const router = express.Router();
router.use(authenticate);

router.get('/', ctrl.list);
router.post('/', createSchema, validate, ctrl.create);
router.get('/:id', ctrl.get);
router.patch('/:id', updateSchema, validate, ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
