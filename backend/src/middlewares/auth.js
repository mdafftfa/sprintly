// src/middlewares/auth.js
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const ApiError = require('../utils/apiError');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Missing or invalid authorization header');
    }

    const token = header.slice(7);
    const payload = jwt.verify(token, env.jwt.secret);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        giteaUsername: true,
        giteaPat: true,
        giteaOAuthAccessToken: true,
      },
    });

    if (!user) {
      throw ApiError.unauthorized('User no longer exists');
    }

    // Kolom token tidak boleh ikut ke req.user (dipakai response /auth/me).
    const { giteaPat, giteaOAuthAccessToken, ...rest } = user;
    req.user = {
      ...rest,
      hasGiteaPat: !!giteaPat,
      hasGiteaAccess: !!(giteaPat || giteaOAuthAccessToken),
    };
    next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(ApiError.unauthorized('Invalid or expired token'));
    }
    next(err);
  }
}

module.exports = { authenticate };
