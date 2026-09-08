// src/routes/boardRoutes.js
const express = require('express');
const ctrl = require('../controllers/boardController');
const { authenticate } = require('../middlewares/auth');
const { createSchema, updateSchema } = require('../validators/board');
const { validate } = require('../middlewares/validate');

const router = express.Router();
router.use(authenticate);

router.get('/', ctrl.list);
router.post('/', createSchema, validate, ctrl.create);
router.get('/:id', ctrl.get);
router.patch('/:id', updateSchema, validate, ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
