// src/routes/listRoutes.js
const express = require('express');
const ctrl = require('../controllers/listController');
const { authenticate } = require('../middlewares/auth');
const { createSchema, updateSchema } = require('../validators/list');
const { validate } = require('../middlewares/validate');

const router = express.Router();
router.use(authenticate);

router.post('/', createSchema, validate, ctrl.create);

router.patch('/:id', updateSchema, validate, ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
