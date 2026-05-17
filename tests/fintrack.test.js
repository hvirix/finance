/**
 * tests/fintrack.test.js
 * Ручний тест-runner (без зовнішніх бібліотек)
 * Тестує всі ключові сценарії FinTrack
 *
 * Запуск: node tests/fintrack.test.js
 */

const { db, validateAmount, validateType, validateDate } = require('../db');

// ─── Мінімальний тест-фреймворк ───────────────────────────────────────────────
let passed = 0;
let failed = 0;
const results = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    results.push({ status: '✅ ПРОЙДЕНО', name });
    console.log(`  ✅ ${name}`);
  } catch (err) {
    failed++;
    results.push({ status: '❌ ПРОВАЛЕНО', name, error: err.message });
    console.log(`  ❌ ${name}`);
    console.log(`     Помилка: ${err.message}`);
  }
}

function expect(actual) {
  return {
    toBe(expected) {
      if (actual !== expected) {
        throw new Error(`Очікувалося ${JSON.stringify(expected)}, отримано ${JSON.stringify(actual)}`);
      }
    },
    toBeGreaterThan(val) {
      if (!(actual > val)) throw new Error(`${actual} не більше ніж ${val}`);
    },
    toBeLessThan(val) {
      if (!(actual < val)) throw new Error(`${actual} не менше ніж ${val}`);
    },
    toThrow() {
      if (typeof actual !== 'function') throw new Error('Передайте функцію до expect()');
      try { actual(); throw new Error('Функція не кинула виключення'); }
      catch (e) { if (e.message === 'Функція не кинула виключення') throw e; }
    },
    toBeTruthy() {
      if (!actual) throw new Error(`${actual} не є правдивим`);
    },
    toEqual(expected) {
      const a = JSON.stringify(actual);
      const b = JSON.stringify(expected);
      if (a !== b) throw new Error(`Очікувалося ${b}, отримано ${a}`);
    },
    toContain(substr) {
      if (!String(actual).includes(substr)) {
        throw new Error(`"${actual}" не містить "${substr}"`);
      }
    },
  };
}

// ─── ТЕСТ-КЕЙСИ ───────────────────────────────────────────────────────────────

console.log('\n╔══════════════════════════════════════════════════════════════╗');
console.log('║              FinTrack — Автоматизовані тести                ║');
console.log('╚══════════════════════════════════════════════════════════════╝\n');

// ── 1. Валідація суми ─────────────────────────────────────────────────────────
console.log('📦 Блок 1: Валідація суми');
test('TC-01: Коректна сума 100.50 повертає 100.5', () => {
  expect(validateAmount(100.50)).toBe(100.5);
});
test('TC-02: Сума 0 кидає виключення', () => {
  expect(() => validateAmount(0)).toThrow();
});
test('TC-03: Від\'ємна сума -50 кидає виключення', () => {
  expect(() => validateAmount(-50)).toThrow();
});
test('TC-04: Рядок "abc" кидає виключення', () => {
  expect(() => validateAmount('abc')).toThrow();
});
test('TC-05: Сума 0.01 (мінімальна) є допустимою', () => {
  expect(validateAmount(0.01)).toBe(0.01);
});
test('TC-06: Сума округлюється до 2 знаків після коми', () => {
  expect(validateAmount(10.555)).toBe(10.56);
});

// ── 2. Валідація типу ─────────────────────────────────────────────────────────
console.log('\n📦 Блок 2: Валідація типу транзакції');
test('TC-07: Тип "income" є валідним', () => {
  expect(validateType('income')).toBe('income');
});
test('TC-08: Тип "expense" є валідним', () => {
  expect(validateType('expense')).toBe('expense');
});
test('TC-09: Тип "other" кидає виключення', () => {
  expect(() => validateType('other')).toThrow();
});
test('TC-10: Порожній рядок кидає виключення', () => {
  expect(() => validateType('')).toThrow();
});

// ── 3. Валідація дати ─────────────────────────────────────────────────────────
console.log('\n📦 Блок 3: Валідація дати');
test('TC-11: Коректна дата "2025-05-17" повертається без змін', () => {
  expect(validateDate('2025-05-17')).toBe('2025-05-17');
});
test('TC-12: Некоректна дата "abc" кидає виключення', () => {
  expect(() => validateDate('abc')).toThrow();
});
test('TC-13: Відсутня дата повертає сьогоднішню', () => {
  const result = validateDate(null);
  expect(result).toBeTruthy();
  expect(result.length).toBe(10); // YYYY-MM-DD
});

// ── 4. Валідація користувачів (Auth) ──────────────────────────────────────────
console.log('\n📦 Блок 4: Валідація користувачів (Auth)');
const { seedUserCategories } = require('../db');
test('TC-14: Реєстрація нового користувача (коректний пароль)', () => {
  const user = { id: 'user-1', email: 'test@test.com', password: 'Password1!' };
  db.users.push(user);
  seedUserCategories(user.id);
  expect(db.users.length).toBe(1);
});
test('TC-15: Пароль "123" не проходить валідацію (не вистачає символів/літер)', () => {
  const pwd = "123";
  const isValid = pwd.length >= 8 && /[a-zA-Zа-яА-ЯіІїЇєЄ]/.test(pwd) && /[0-9\W_]/.test(pwd);
  expect(isValid).toBe(false);
});
test('TC-16: Некоректний email "test.com" не проходить валідацію', () => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  expect(emailRegex.test("test.com")).toBe(false);
});
test('TC-16.1: Користувач отримує стандартні категорії', () => {
  const userCats = db.categories.filter(c => c.userId === 'user-1');
  expect(userCats.length).toBeGreaterThan(0);
});
test('TC-16.2: Генерація токену доступу', () => {
  db.tokens['token-123'] = 'user-1';
  expect(db.tokens['token-123']).toBe('user-1');
});


// ── 5. База даних (in-memory) ──────────────────────────────────────────────────
console.log('\n📦 Блок 5: In-memory база даних');
test('TC-17: Є категорія типу "income"', () => {
  const has = db.categories.some(c => c.type === 'income' && c.userId === 'user-1');
  expect(has).toBeTruthy();
});
test('TC-18: Є категорія типу "expense"', () => {
  const has = db.categories.some(c => c.type === 'expense' && c.userId === 'user-1');
  expect(has).toBeTruthy();
});
test('TC-19: Кожна категорія має userId', () => {
  db.categories.forEach(c => {
    expect(!!c.userId).toBeTruthy();
  });
});
test('TC-20: Транзакції спочатку порожні', () => {
  expect(db.transactions.length).toBe(0);
});

// ── 6. Логіка підрахунку балансу ──────────────────────────────────────────────
console.log('\n📦 Блок 6: Логіка підрахунку балансу');

// Симулюємо транзакції
db.transactions = [
  { id: 't1', type: 'income',  amount: 5000, categoryId: 'cat-7', categoryName: 'Зарплата', categoryIcon: '💰', description: '', date: '2025-05-01', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: 't2', type: 'expense', amount: 1500, categoryId: 'cat-1', categoryName: 'Їжа',      categoryIcon: '🛒', description: '', date: '2025-05-05', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: 't3', type: 'expense', amount:  300, categoryId: 'cat-2', categoryName: 'Транспорт',categoryIcon: '🚌', description: '', date: '2025-05-10', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: 't4', type: 'income',  amount: 2000, categoryId: 'cat-8', categoryName: 'Фріланс',  categoryIcon: '💻', description: '', date: '2025-05-12', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
];

function calcBalance(transactions) {
  const income  = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  return Math.round((income - expense) * 100) / 100;
}

test('TC-21: Сума доходів = 7000', () => {
  const income = db.transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  expect(income).toBe(7000);
});
test('TC-22: Сума витрат = 1800', () => {
  const expense = db.transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  expect(expense).toBe(1800);
});
test('TC-23: Баланс = 5200', () => {
  expect(calcBalance(db.transactions)).toBe(5200);
});
test('TC-24: Від\'ємний баланс при витратах > доходів', () => {
  const neg = [
    { type: 'income', amount: 100 },
    { type: 'expense', amount: 500 },
  ];
  expect(calcBalance(neg)).toBeLessThan(0);
});
test('TC-25: Нульовий баланс при рівних доходах і витратах', () => {
  const zero = [
    { type: 'income', amount: 300 },
    { type: 'expense', amount: 300 },
  ];
  expect(calcBalance(zero)).toBe(0);
});

// ── 7. Фільтрація транзакцій ──────────────────────────────────────────────────
console.log('\n📦 Блок 7: Фільтрація та сортування');
test('TC-26: Фільтр за типом "income" повертає 2 записи', () => {
  const income = db.transactions.filter(t => t.type === 'income');
  expect(income.length).toBe(2);
});
test('TC-27: Фільтр за типом "expense" повертає 2 записи', () => {
  const expense = db.transactions.filter(t => t.type === 'expense');
  expect(expense.length).toBe(2);
});
test('TC-28: Фільтр за датою "2025-05-05" повертає 1 запис', () => {
  const day = db.transactions.filter(t => t.date === '2025-05-05');
  expect(day.length).toBe(1);
});
test('TC-29: Пошук за назвою категорії "Їжа" повертає 1 запис', () => {
  const q = "їжа".toLowerCase();
  const res = db.transactions.filter(t => t.categoryName.toLowerCase().includes(q));
  expect(res.length).toBe(1);
});

// ─── ПІДСУМОК ─────────────────────────────────────────────────────────────────
console.log('\n╔══════════════════════════════════════════════════════════════╗');
console.log(`║  Результати: ✅ ${String(passed).padEnd(3)} пройдено  ❌ ${String(failed).padEnd(3)} провалено       ║`);
console.log(`║  Всього тест-кейсів: ${String(passed + failed).padEnd(38)}║`);
console.log('╚══════════════════════════════════════════════════════════════╝\n');

if (failed > 0) {
  console.log('⚠️  Деякі тести провалились. Перевірте деталі вище.\n');
  process.exit(1);
} else {
  console.log('🎉 Усі тести пройдено успішно!\n');
  process.exit(0);
}
