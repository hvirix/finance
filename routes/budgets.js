/**
 * routes/budgets.js — Розподіл місячного бюджету
 */
const express = require('express');
const router  = express.Router();
const { db, newId, validateAmount } = require('../db');

// GET /api/budgets?month=YYYY-MM
router.get('/', (req, res) => {
  const month = req.query.month;
  if (!month) return res.json({ success: true, data: db.budgets.filter(b => b.userId === req.userId) });

  let budget = db.budgets.find(b => b.month === month && b.userId === req.userId);
  if (!budget) return res.json({ success: true, data: null });

  // Розрахунок фактичних витрат по кожній категорії за місяць
  const txInMonth = db.transactions.filter(
    t => t.type === 'expense' && t.date.startsWith(month) && t.userId === req.userId
  );

  const allocationsWithActual = budget.allocations.map(a => {
    const spent = txInMonth
      .filter(t => t.categoryId === a.categoryId)
      .reduce((sum, t) => sum + t.amount, 0);
    const spent2 = Math.round(spent * 100) / 100;
    const pct    = a.limit > 0 ? Math.round((spent2 / a.limit) * 100) : 0;
    return { ...a, spent: spent2, pct };
  });

  const totalAllocated = budget.allocations.reduce((s, a) => s + a.limit, 0);
  const totalSpent     = txInMonth.reduce((s, t) => s + t.amount, 0);

  res.json({
    success: true,
    data: {
      ...budget,
      allocations:     allocationsWithActual,
      totalAllocated:  Math.round(totalAllocated * 100) / 100,
      totalSpent:      Math.round(totalSpent     * 100) / 100,
      unallocated:     Math.round((budget.totalBudget - totalAllocated) * 100) / 100,
    }
  });
});

// POST /api/budgets — створити або оновити бюджет місяця
router.post('/', (req, res) => {
  try {
    const { month, totalBudget } = req.body;
    if (!month) return res.status(400).json({ success: false, error: 'Місяць обов\'язковий (YYYY-MM)' });

    const amount = validateAmount(totalBudget);
    const existing = db.budgets.findIndex(b => b.month === month && b.userId === req.userId);

    if (existing !== -1) {
      db.budgets[existing].totalBudget = amount;
      db.budgets[existing].updatedAt   = new Date().toISOString();
      return res.json({ success: true, data: db.budgets[existing] });
    }

    const budget = {
      id:          newId(),
      month,
      totalBudget: amount,
      currency:    req.body.currency || 'UAH',
      origTotal:   req.body.origTotal ? parseFloat(req.body.origTotal) : amount,
      allocations: [],
      userId:      req.userId,
      createdAt:   new Date().toISOString(),
      updatedAt:   new Date().toISOString(),
    };
    db.budgets.push(budget);
    res.status(201).json({ success: true, data: budget });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/budgets/:id/allocations — додати розподіл по категорії
router.post('/:id/allocations', (req, res) => {
  try {
    const idx = db.budgets.findIndex(b => b.id === req.params.id && b.userId === req.userId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Бюджет не знайдено' });

    const { categoryId, limit } = req.body;
    const category = db.categories.find(c => c.id === categoryId);
    if (!category) return res.status(400).json({ success: false, error: 'Категорію не знайдено' });

    const validLimit = validateAmount(limit);
    const origLimit = req.body.origLimit ? parseFloat(req.body.origLimit) : validLimit;

    // Оновити якщо категорія вже є, або додати нову
    const aIdx = db.budgets[idx].allocations.findIndex(a => a.categoryId === categoryId);
    if (aIdx !== -1) {
      db.budgets[idx].allocations[aIdx].limit = validLimit;
      db.budgets[idx].allocations[aIdx].origLimit = origLimit;
    } else {
      db.budgets[idx].allocations.push({
        categoryId,
        categoryName: category.name,
        categoryIcon: category.icon,
        limit: validLimit,
        origLimit: origLimit,
      });
    }
    db.budgets[idx].updatedAt = new Date().toISOString();
    res.json({ success: true, data: db.budgets[idx] });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// DELETE /api/budgets/:id/allocations/:categoryId
router.delete('/:id/allocations/:categoryId', (req, res) => {
  const idx = db.budgets.findIndex(b => b.id === req.params.id && b.userId === req.userId);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Бюджет не знайдено' });

  db.budgets[idx].allocations = db.budgets[idx].allocations.filter(
    a => a.categoryId !== req.params.categoryId
  );
  db.budgets[idx].updatedAt = new Date().toISOString();
  res.json({ success: true, data: db.budgets[idx] });
});

// DELETE /api/budgets/:id
router.delete('/:id', (req, res) => {
  const idx = db.budgets.findIndex(b => b.id === req.params.id && b.userId === req.userId);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Бюджет не знайдено' });
  db.budgets.splice(idx, 1);
  res.json({ success: true, message: 'Бюджет видалено' });
});

module.exports = router;
