// src/routes/authRoutes.js
const express = require('express');
const ctrl = require('../controllers/authController');
const { authenticate } = require('../middlewares/auth');
const { registerSchema, loginSchema, giteaSchema } = require('../validators/auth');
const { validate } = require('../middlewares/validate');

const router = express.Router();

router.post('/register', registerSchema, validate, ctrl.register);
router.post('/login', loginSchema, validate, ctrl.login);
router.get('/me', authenticate, ctrl.me);
router.patch('/gitea', authenticate, giteaSchema, validate, ctrl.updateGitea);
router.delete('/gitea', authenticate, ctrl.disconnectGitea);

module.exports = router;
