// src/routes/commentRoutes.js
const express = require('express');
const ctrl = require('../controllers/commentController');
const { authenticate } = require('../middlewares/auth');
const { createSchema } = require('../validators/comment');
const { validate } = require('../middlewares/validate');

const router = express.Router();
router.use(authenticate);

router.get('/card/:cardId', ctrl.list);
router.post('/card/:cardId', createSchema, validate, ctrl.create);
router.delete('/:id', ctrl.remove);

module.exports = router;
