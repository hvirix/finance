/**
 * routes/summary.js
 * Маршрут для підрахунку балансу та статистики
 */

const express = require('express');
const router = express.Router();
const { db } = require('../db');

// ─── GET /api/summary ─────────────────────────────────────────────────────────
// Загальна статистика балансу
router.get('/', (req, res) => {
  const transactions = db.transactions.filter(t => t.userId === req.userId);

  // Фільтрація за місяцем (якщо передано)
  let filtered = transactions;
  if (req.query.month) {
    // Формат: YYYY-MM
    filtered = transactions.filter(t => t.date.startsWith(req.query.month));
  }

  const totalIncome  = filtered
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = filtered
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const balance = Math.round((totalIncome - totalExpense) * 100) / 100;

  // Статистика за категоріями
  const byCategory = {};
  filtered.forEach(t => {
    if (!byCategory[t.categoryName]) {
      byCategory[t.categoryName] = {
        name:    t.categoryName,
        icon:    t.categoryIcon,
        type:    t.type,
        total:   0,
        count:   0,
      };
    }
    byCategory[t.categoryName].total += t.amount;
    byCategory[t.categoryName].count += 1;
    byCategory[t.categoryName].total = Math.round(byCategory[t.categoryName].total * 100) / 100;
  });

  // Топ категорій витрат
  const topExpenses = Object.values(byCategory)
    .filter(c => c.type === 'expense')
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  res.json({
    success: true,
    data: {
      totalIncome:  Math.round(totalIncome  * 100) / 100,
      totalExpense: Math.round(totalExpense * 100) / 100,
      balance,
      transactionCount: filtered.length,
      byCategory: Object.values(byCategory),
      topExpenses,
    }
  });
});

module.exports = router;
