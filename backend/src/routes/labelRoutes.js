// src/routes/labelRoutes.js
const express = require('express');
const ctrl = require('../controllers/labelController');
const { authenticate } = require('../middlewares/auth');
const { createSchema, updateSchema } = require('../validators/label');
const { validate } = require('../middlewares/validate');

const router = express.Router();
router.use(authenticate);

router.get('/', ctrl.list);
router.post('/', createSchema, validate, ctrl.create);
router.patch('/:id', updateSchema, validate, ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
