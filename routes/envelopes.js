/**
 * routes/envelopes.js — Конверти / Банки заощаджень
 */
const express = require('express');
const router  = express.Router();
const { db, newId, validateAmount } = require('../db');

// GET /api/envelopes
router.get('/', (req, res) => {
  res.json({ success: true, data: db.envelopes.filter(e => e.userId === req.userId) });
});

// POST /api/envelopes — створити конверт
router.post('/', (req, res) => {
  try {
    const { name, icon, targetAmount, color } = req.body;
    if (!name) return res.status(400).json({ success: false, error: 'Назва обов\'язкова' });

    const envelope = {
      id:           newId(),
      name:         name.trim(),
      icon:         icon || '💼',
      targetAmount: targetAmount ? validateAmount(targetAmount) : 0,
      savedAmount:  0,
      currency:     req.body.currency || 'UAH',
      origTarget:   req.body.origTarget ? parseFloat(req.body.origTarget) : (targetAmount ? validateAmount(targetAmount) : 0),
      origSaved:    0,
      color:        color || '#6c63ff',
      userId:       req.userId,
      createdAt:    new Date().toISOString(),
      updatedAt:    new Date().toISOString(),
    };
    db.envelopes.push(envelope);
    res.status(201).json({ success: true, data: envelope });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/envelopes/:id/deposit — поповнити конверт
router.post('/:id/deposit', (req, res) => {
  try {
    const idx = db.envelopes.findIndex(e => e.id === req.params.id && e.userId === req.userId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Конверт не знайдено' });

    const amount = validateAmount(req.body.amount);
    const origAmt = req.body.origAmount ? parseFloat(req.body.origAmount) : amount;
    db.envelopes[idx].savedAmount = Math.round((db.envelopes[idx].savedAmount + amount) * 100) / 100;
    db.envelopes[idx].origSaved = Math.round(((db.envelopes[idx].origSaved || 0) + origAmt) * 100) / 100;
    db.envelopes[idx].updatedAt   = new Date().toISOString();
    res.json({ success: true, data: db.envelopes[idx] });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/envelopes/:id/withdraw — зняти з конверта
router.post('/:id/withdraw', (req, res) => {
  try {
    const idx = db.envelopes.findIndex(e => e.id === req.params.id && e.userId === req.userId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Конверт не знайдено' });

    const amount = validateAmount(req.body.amount);
    const origAmt = req.body.origAmount ? parseFloat(req.body.origAmount) : amount;
    if (amount > db.envelopes[idx].savedAmount)
      return res.status(400).json({ success: false, error: 'Недостатньо коштів у конверті' });

    db.envelopes[idx].savedAmount = Math.round((db.envelopes[idx].savedAmount - amount) * 100) / 100;
    db.envelopes[idx].origSaved = Math.round(((db.envelopes[idx].origSaved || 0) - origAmt) * 100) / 100;
    db.envelopes[idx].updatedAt   = new Date().toISOString();
    res.json({ success: true, data: db.envelopes[idx] });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// DELETE /api/envelopes/:id
router.delete('/:id', (req, res) => {
  const idx = db.envelopes.findIndex(e => e.id === req.params.id && e.userId === req.userId);
  if (idx === -1) return res.status(404).json({ success: false, error: 'Конверт не знайдено' });
  const deleted = db.envelopes.splice(idx, 1)[0];
  res.json({ success: true, data: deleted });
});

module.exports = router;
