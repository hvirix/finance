/**
 * db.js — Імітація бази даних у пам'яті (in-memory store) з підтримкою користувачів
 */

const { v4: uuidv4 } = require('uuid');

const defaultCategories = [
  { id: 'cat-1',  name: 'Їжа та продукти',   icon: '🛒', type: 'expense' },
  { id: 'cat-2',  name: 'Транспорт',          icon: '🚌', type: 'expense' },
  { id: 'cat-3',  name: 'Розваги',            icon: '🎬', type: 'expense' },
  { id: 'cat-4',  name: 'Комунальні послуги', icon: '💡', type: 'expense' },
  { id: 'cat-5',  name: 'Здоров\'я',          icon: '💊', type: 'expense' },
  { id: 'cat-6',  name: 'Одяг',               icon: '👗', type: 'expense' },
  { id: 'cat-7',  name: 'Зарплата',           icon: '💰', type: 'income'  },
  { id: 'cat-8',  name: 'Фріланс',            icon: '💻', type: 'income'  },
  { id: 'cat-9',  name: 'Подарунки',          icon: '🎁', type: 'income'  },
  { id: 'cat-10', name: 'Інше',               icon: '📦', type: 'both'    },
];

const db = {
  users:        [],   // { id, email, password }
  tokens:       {},   // token -> userId
  categories:   [],   // { ...cat, userId }
  transactions: [],   // { ...tx, userId }
  envelopes:    [],   // { ...env, userId }
  budgets:      [],   // { ...budget, userId }
};

function newId()  { return uuidv4(); }

function validateAmount(amount) {
  const num = parseFloat(amount);
  if (isNaN(num) || num <= 0) throw new Error('Сума повинна бути позитивним числом');
  return Math.round(num * 100) / 100;
}

function validateType(type) {
  if (!['income', 'expense'].includes(type))
    throw new Error('Тип повинен бути "income" або "expense"');
  return type;
}

function validateDate(dateStr) {
  if (!dateStr) return new Date().toISOString().split('T')[0];
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) throw new Error('Некоректний формат дати');
  return dateStr;
}

// Функція для надання користувачу стандартних категорій при реєстрації
function seedUserCategories(userId) {
  const userCats = defaultCategories.map(c => ({ ...c, id: newId(), userId }));
  db.categories.push(...userCats);
}

module.exports = { db, newId, validateAmount, validateType, validateDate, seedUserCategories };
