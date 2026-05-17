/**
 * routes/categories.js
 * CRUD-маршрути для категорій транзакцій
 */

const express = require('express');
const router = express.Router();
const { db, newId } = require('../db');

// ─── GET /api/categories ──────────────────────────────────────────────────────
router.get('/', (req, res) => {
  let result = db.categories.filter(c => c.userId === req.userId);
  if (req.query.type) {
    result = result.filter(c => c.type === req.query.type || c.type === 'both');
  }
  res.json({ success: true, count: result.length, data: result });
});

// ─── GET /api/categories/:id ──────────────────────────────────────────────────
router.get('/:id', (req, res) => {
  const category = db.categories.find(c => c.id === req.params.id && c.userId === req.userId);
  if (!category) {
    return res.status(404).json({ success: false, error: 'Категорію не знайдено' });
  }
  res.json({ success: true, data: category });
});

// ─── POST /api/categories ─────────────────────────────────────────────────────
router.post('/', (req, res) => {
  const { name, icon, type } = req.body;

  if (!name || !type) {
    return res.status(400).json({
      success: false,
      error: 'Обов\'язкові поля: name, type'
    });
  }

  if (!['income', 'expense', 'both'].includes(type)) {
    return res.status(400).json({
      success: false,
      error: 'Тип категорії: "income", "expense" або "both"'
    });
  }

  // Перевірка унікальності імені для цього користувача
  const exists = db.categories.find(c => c.name.toLowerCase() === name.toLowerCase() && c.userId === req.userId);
  if (exists) {
    return res.status(400).json({ success: false, error: 'Категорія з такою назвою вже існує' });
  }

  const category = {
    id:   newId(),
    name: name.trim(),
    icon: icon || '📌',
    type,
    userId: req.userId,
  };

  db.categories.push(category);
  res.status(201).json({ success: true, data: category });
});

// ─── PUT /api/categories/:id ──────────────────────────────────────────────────
router.put('/:id', (req, res) => {
  const index = db.categories.findIndex(c => c.id === req.params.id && c.userId === req.userId);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Категорію не знайдено' });
  }

  const { name, icon, type } = req.body;
  const updated = { ...db.categories[index] };

  if (name) updated.name = name.trim();
  if (icon) updated.icon = icon;
  if (type) {
    if (!['income', 'expense', 'both'].includes(type)) {
      return res.status(400).json({ success: false, error: 'Некоректний тип категорії' });
    }
    updated.type = type;
  }

  db.categories[index] = updated;
  res.json({ success: true, data: updated });
});

// ─── DELETE /api/categories/:id ───────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  const index = db.categories.findIndex(c => c.id === req.params.id && c.userId === req.userId);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Категорію не знайдено' });
  }

  // Перевірити чи є транзакції з цією категорією
  const usedInTransactions = db.transactions.some(t => t.categoryId === req.params.id);
  if (usedInTransactions) {
    return res.status(400).json({
      success: false,
      error: 'Не можна видалити категорію, яка використовується в транзакціях'
    });
  }

  const deleted = db.categories.splice(index, 1)[0];
  res.json({ success: true, message: 'Категорію видалено', data: deleted });
});

module.exports = router;
