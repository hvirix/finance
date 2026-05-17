/**
 * routes/transactions.js
 * CRUD-маршрути для транзакцій (доходи/витрати)
 */

const express = require('express');
const router = express.Router();
const { db, newId, validateAmount, validateType, validateDate } = require('../db');

// ─── GET /api/transactions ────────────────────────────────────────────────────
// Отримати всі транзакції (з фільтрацією)
router.get('/', (req, res) => {
  let result = db.transactions.filter(t => t.userId === req.userId);

  // Фільтр за типом
  if (req.query.type) {
    result = result.filter(t => t.type === req.query.type);
  }

  // Фільтр за категорією
  if (req.query.categoryId) {
    result = result.filter(t => t.categoryId === req.query.categoryId);
  }

  // Фільтр за датою (від)
  if (req.query.from) {
    result = result.filter(t => t.date >= req.query.from);
  }

  // Фільтр за датою (до)
  if (req.query.to) {
    result = result.filter(t => t.date <= req.query.to);
  }

  // Пошук за описом або назвою категорії
  if (req.query.search) {
    const q = req.query.search.toLowerCase();
    result = result.filter(t => 
      t.description.toLowerCase().includes(q) || 
      t.categoryName.toLowerCase().includes(q)
    );
  }

  // Сортування від найновіших
  result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({ success: true, count: result.length, data: result });
});

// ─── GET /api/transactions/:id ────────────────────────────────────────────────
// Отримати одну транзакцію за ID
router.get('/:id', (req, res) => {
  const transaction = db.transactions.find(t => t.id === req.params.id && t.userId === req.userId);
  if (!transaction) {
    return res.status(404).json({ success: false, error: 'Транзакцію не знайдено' });
  }
  res.json({ success: true, data: transaction });
});

// ─── POST /api/transactions ───────────────────────────────────────────────────
// Створити нову транзакцію
router.post('/', (req, res) => {
  try {
    const { type, amount, categoryId, description, date } = req.body;

    // Валідація обов'язкових полів
    if (!type || amount === undefined || !categoryId) {
      return res.status(400).json({
        success: false,
        error: 'Обов\'язкові поля: type, amount, categoryId'
      });
    }

    // Валідація даних
    const validType   = validateType(type);
    const validAmount = validateAmount(amount);
    const validDate   = validateDate(date);

    // Перевірка категорії
    const category = db.categories.find(c => c.id === categoryId && c.userId === req.userId);
    if (!category) {
      return res.status(400).json({ success: false, error: 'Категорію не знайдено' });
    }

    // Створення запису
    const transaction = {
      id:          newId(),
      type:        validType,
      amount:      validAmount,
      currency:    req.body.currency || 'UAH',
      origAmount:  req.body.origAmount ? parseFloat(req.body.origAmount) : validAmount,
      categoryId,
      categoryName: category.name,
      categoryIcon: category.icon,
      description: description?.trim() || '',
      date:        validDate,
      userId:      req.userId,
      createdAt:   new Date().toISOString(),
      updatedAt:   new Date().toISOString(),
    };

    db.transactions.push(transaction);
    res.status(201).json({ success: true, data: transaction });

  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ─── PUT /api/transactions/:id ────────────────────────────────────────────────
// Оновити транзакцію
router.put('/:id', (req, res) => {
  try {
    const index = db.transactions.findIndex(t => t.id === req.params.id && t.userId === req.userId);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Транзакцію не знайдено' });
    }

    const existing = db.transactions[index];
    const { type, amount, categoryId, description, date } = req.body;

    // Оновлення полів
    const updated = { ...existing };

    if (type !== undefined)     updated.type        = validateType(type);
    if (amount !== undefined)   updated.amount      = validateAmount(amount);
    if (date !== undefined)     updated.date        = validateDate(date);
    if (description !== undefined) updated.description = description.trim();

    if (categoryId !== undefined) {
      const category = db.categories.find(c => c.id === categoryId && c.userId === req.userId);
      if (!category) {
        return res.status(400).json({ success: false, error: 'Категорію не знайдено' });
      }
      updated.categoryId   = categoryId;
      updated.categoryName = category.name;
      updated.categoryIcon = category.icon;
    }

    updated.updatedAt = new Date().toISOString();
    db.transactions[index] = updated;

    res.json({ success: true, data: updated });

  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ─── DELETE /api/transactions/:id ─────────────────────────────────────────────
// Видалити транзакцію
router.delete('/:id', (req, res) => {
  const index = db.transactions.findIndex(t => t.id === req.params.id && t.userId === req.userId);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Транзакцію не знайдено' });
  }
  const deleted = db.transactions.splice(index, 1)[0];
  res.json({ success: true, message: 'Транзакцію видалено', data: deleted });
});

module.exports = router;
