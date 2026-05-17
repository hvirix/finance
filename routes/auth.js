const express = require('express');
const router  = express.Router();
const { db, newId, seedUserCategories } = require('../db');
const requireAuth = require('../middleware/auth');

router.post('/register', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, error: 'Введіть email та пароль' });

    // Валідація email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, error: 'Некоректний формат email' });
    }

    // Валідація паролю: мінімум 8 символів, хоча б одна буква і хоча б одна цифра або спецсимвол
    if (password.length < 8) {
      return res.status(400).json({ success: false, error: 'Пароль має містити щонайменше 8 символів' });
    }
    const hasLetter = /[a-zA-Zа-яА-ЯіІїЇєЄ]/.test(password);
    const hasNumberOrSymbol = /[0-9\W_]/.test(password);
    if (!hasLetter || !hasNumberOrSymbol) {
      return res.status(400).json({ success: false, error: 'Пароль має містити як літери, так і цифри або спеціальні символи' });
    }

    if (db.users.find(u => u.email === email)) {
      return res.status(400).json({ success: false, error: 'Користувач з таким email вже існує' });
    }

    const user = { id: newId(), email, password }; // In a real app, hash password!
    db.users.push(user);
    seedUserCategories(user.id);

    const token = newId();
    db.tokens[token] = user.id;

    res.status(201).json({ success: true, token, user: { id: user.id, email: user.email } });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    const user = db.users.find(u => u.email === email && u.password === password);

    if (!user) {
      return res.status(401).json({ success: false, error: 'Невірний email або пароль' });
    }

    const token = newId();
    db.tokens[token] = user.id;

    res.json({ success: true, token, user: { id: user.id, email: user.email } });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.post('/logout', requireAuth, (req, res) => {
  const token = req.headers.authorization.split(' ')[1];
  delete db.tokens[token];
  res.json({ success: true, message: 'Вийшли з акаунту' });
});

router.get('/me', requireAuth, (req, res) => {
  const user = db.users.find(u => u.id === req.userId);
  if (!user) return res.status(404).json({ success: false, error: 'Користувача не знайдено' });
  res.json({ success: true, user: { id: user.id, email: user.email } });
});

module.exports = router;
