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
// DELETE = arsipkan; tambahkan ?permanent=true untuk hapus permanen.
router.delete('/:id', ctrl.remove);
router.post('/:id/restore', ctrl.restore);

// Ringkasan dampak (jumlah kolom/card/tautan issue) — buat peringatan sebelum
// board dihapus.
router.get('/:id/impact', ctrl.impact);

module.exports = router;
