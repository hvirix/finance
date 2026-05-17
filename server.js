/**
 * FinTrack — Головний файл сервера
 */
const express = require('express');
const path    = require('path');

const authRoutes        = require('./routes/auth');
const transactionRoutes = require('./routes/transactions');
const categoryRoutes    = require('./routes/categories');
const summaryRoutes     = require('./routes/summary');
const envelopeRoutes    = require('./routes/envelopes');
const budgetRoutes      = require('./routes/budgets');
const requireAuth       = require('./middleware/auth');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth',         authRoutes);
app.use('/api/transactions', requireAuth, transactionRoutes);
app.use('/api/categories',   requireAuth, categoryRoutes);
app.use('/api/summary',      requireAuth, summaryRoutes);
app.use('/api/envelopes',    requireAuth, envelopeRoutes);
app.use('/api/budgets',      requireAuth, budgetRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не знайдено' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
});

app.listen(PORT, () => {
  console.log(`FinTrack запущено на http://localhost:${PORT}`);
});

module.exports = app;
