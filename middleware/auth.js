const { db } = require('../db');

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Необхідна авторизація' });
  }

  const token = authHeader.split(' ')[1];
  const userId = db.tokens[token];

  if (!userId) {
    return res.status(401).json({ success: false, error: 'Недійсний токен' });
  }

  req.userId = userId;
  next();
}

module.exports = requireAuth;
