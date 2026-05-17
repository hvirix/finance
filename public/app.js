/**
 * app.js — Клієнтська логіка FinTrack
 */

const API = '/api';

let authToken = localStorage.getItem('fintrack-token') || null;

async function apiFetch(url, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  const r = await fetch(url, { headers, ...opts });
  const data = await r.json();
  if (!data.success && data.error === 'Недійсний токен' || data.error === 'Необхідна авторизація') {
    logout();
  }
  return data;
}

// ── Авторизація ───────────────────────────────────────────────────────────────
let authMode = 'login'; // 'login' | 'register'

function checkAuth() {
  if (!authToken) {
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('logoutBtn').style.display = 'none';
  } else {
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('logoutBtn').style.display = 'block';
    loadDashboard();
  }
}

document.getElementById('tabLoginBtn').addEventListener('click', () => setAuthMode('login'));
document.getElementById('tabRegisterBtn').addEventListener('click', () => setAuthMode('register'));

function setAuthMode(mode) {
  authMode = mode;
  document.getElementById('tabLoginBtn').classList.toggle('active', mode === 'login');
  document.getElementById('tabRegisterBtn').classList.toggle('active', mode === 'register');
  document.getElementById('authSubmitBtn').textContent = mode === 'login' ? 'Увійти' : 'Зареєструватись';
  setFeedback('authFeedback', '');
}

document.getElementById('togglePasswordBtn').addEventListener('click', () => {
  const pwd = document.getElementById('authPassword');
  if (pwd.type === 'password') {
    pwd.type = 'text';
  } else {
    pwd.type = 'password';
  }
});

document.getElementById('authForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = document.getElementById('authEmail').value;
  const password = document.getElementById('authPassword').value;
  
  const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
  const res = await apiFetch(endpoint, {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  
  if (res.success) {
    authToken = res.token;
    localStorage.setItem('fintrack-token', authToken);
    document.getElementById('authEmail').value = '';
    document.getElementById('authPassword').value = '';
    showToast(`✅ Вітаємо, ${res.user.email}!`);
    checkAuth();
  } else {
    setFeedback('authFeedback', '❌ ' + res.error, true);
  }
});

function logout() {
  authToken = null;
  localStorage.removeItem('fintrack-token');
  checkAuth();
}

document.getElementById('logoutBtn').addEventListener('click', async () => {
  if (authToken) {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  }
  logout();
});
function fmt(n) {
  return '₴\u00a0' + Number(n).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast toast--${type} show`;
  setTimeout(() => el.classList.remove('show'), 3000);
}
function setFeedback(id, msg, isErr = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `form-feedback ${isErr ? 'form-feedback--error' : 'form-feedback--success'}`;
  
  if (el._timeout) clearTimeout(el._timeout);
  if (isErr) {
    el._timeout = setTimeout(() => { el.textContent = ''; }, 8000);
  } else {
    el._timeout = setTimeout(() => { el.textContent = ''; }, 3000);
  }
}
function fmtDate(s) {
  if (!s) return '';
  return new Date(s + 'T00:00:00').toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
let rates = { UAH: 1, USD: 40.0, EUR: 42.0 };
async function fetchRates() {
  try {
    const r = await fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json');
    const data = await r.json();
    const usd = data.find(c => c.cc === 'USD');
    const eur = data.find(c => c.cc === 'EUR');
    if (usd) rates.USD = usd.rate;
    if (eur) rates.EUR = eur.rate;
  } catch(e) { console.error('Не вдалося завантажити курси валют NBU', e); }
}
fetchRates();

function calcAmount(val, curr) {
  return parseFloat(val) * (rates[curr] || 1);
}

function formatWithCurrency(uahAmount, origAmount, curr) {
  if (!curr || curr === 'UAH') return fmt(uahAmount);
  return `${origAmount} ${curr} (${fmt(uahAmount)})`;
}

function renderTxList(containerId, list, showActions = true) {
  const el = document.getElementById(containerId);
  if (!list.length) { el.innerHTML = '<div class="empty-state">Транзакцій ще немає ☝️</div>'; return; }
  el.innerHTML = list.map(t => `
    <div class="transaction-item" id="tx-${t.id}">
      <div class="t-icon t-icon--${t.type}">${t.categoryIcon || (t.type === 'income' ? '💰' : '💸')}</div>
      <div class="t-info">
        <div class="t-category">${t.categoryName}</div>
        <div class="t-desc">${t.description || '—'}</div>
        <div class="t-date">${fmtDate(t.date)}</div>
      </div>
      <div class="t-amount t-amount--${t.type}">${t.type === 'income' ? '+' : '−'}${formatWithCurrency(t.amount, t.origAmount, t.currency)}</div>
      ${showActions ? `<div class="t-actions">
        <button class="btn btn--ghost btn--icon" onclick="openEditModal('${t.id}')">✏️</button>
        <button class="btn btn--danger btn--icon" onclick="deleteTx('${t.id}')">🗑️</button>
      </div>` : ''}
    </div>`).join('');
}

// ── Тема ──────────────────────────────────────────────────────────────────────
const themeToggle = document.getElementById('themeToggle');
let currentTheme = localStorage.getItem('fintrack-theme') || 'dark';
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  themeToggle.textContent = t === 'dark' ? '🌙' : '☀️';
  localStorage.setItem('fintrack-theme', t);
  currentTheme = t;
}
applyTheme(currentTheme);
themeToggle.addEventListener('click', () => applyTheme(currentTheme === 'dark' ? 'light' : 'dark'));

// ── Навігація ──────────────────────────────────────────────────────────────────
document.querySelectorAll('.nav__link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const tab = link.dataset.tab;
    document.querySelectorAll('.nav__link').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    link.classList.add('active');
    document.getElementById(`tab-${tab}`).classList.add('active');
    if (tab === 'dashboard')    loadDashboard();
    if (tab === 'transactions') loadAllTx();
    if (tab === 'categories')   loadCategories();
    if (tab === 'envelopes')    loadEnvelopes();
    if (tab === 'budget')       initBudgetTab();
  });
});

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
let recentFilter = 'all';

async function loadDashboard() {
  // Оновлюємо категорії при кожному завантаженні дашборду
  fillCategorySelect('qCategory', document.getElementById('qType').value);

  const [sumRes, txRes] = await Promise.all([apiFetch(`${API}/summary`), apiFetch(`${API}/transactions`)]);
  if (sumRes.success) {
    const s = sumRes.data;
    const bEl = document.getElementById('balanceValue');
    bEl.textContent = fmt(s.balance);
    bEl.style.color = s.balance >= 0 ? '' : 'var(--clr-red)';
    document.getElementById('incomeValue').textContent  = fmt(s.totalIncome);
    document.getElementById('expenseValue').textContent = fmt(s.totalExpense);
    document.getElementById('incomeCount').textContent  = `${s.transactionCount} транзакцій`;
    document.getElementById('expenseCount').textContent = `всього транзакцій`;
    if (s.topExpenses.length) {
      const max = s.topExpenses[0].total;
      document.getElementById('topPanel').style.display = '';
      document.getElementById('topBars').innerHTML = s.topExpenses.map(c => `
        <div class="bar-item">
          <div class="bar-header"><span>${c.icon} ${c.name}</span><span>${fmt(c.total)}</span></div>
          <div class="bar-track"><div class="bar-fill bar-fill--expense" style="width:${max > 0 ? (c.total/max*100).toFixed(1) : 0}%"></div></div>
        </div>`).join('');
    }
  }
  if (txRes.success) renderRecentFiltered(txRes.data);
  window._allTxCache = txRes.success ? txRes.data : [];
}

function renderRecentFiltered(all) {
  const list = recentFilter === 'all' ? all : all.filter(t => t.type === recentFilter);
  renderTxList('recentList', list.slice(0, 8), false);
}

// Recent filter tabs
document.getElementById('recentFilterTabs').addEventListener('click', e => {
  const btn = e.target.closest('.filter-tab');
  if (!btn) return;
  document.querySelectorAll('#recentFilterTabs .filter-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  recentFilter = btn.dataset.filter;
  renderRecentFiltered(window._allTxCache || []);
});

// ── Клікабельні картки → відкривають модалку ──────────────────────────────────
async function openCardDetail(filter) {
  const res = await apiFetch(`${API}/transactions${filter !== 'all' ? `?type=${filter}` : ''}`);
  if (!res.success) return;
  const titles = { all: 'Усі транзакції', income: '💰 Усі доходи', expense: '💸 Усі витрати' };
  document.getElementById('cardDetailTitle').textContent = titles[filter];
  const list = res.data;
  const income  = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  document.getElementById('cardDetailSummary').innerHTML =
    `Доходи: <strong>${fmt(income)}</strong> &nbsp;|&nbsp; Витрати: <strong>${fmt(expense)}</strong> &nbsp;|&nbsp; Баланс: <strong>${fmt(income - expense)}</strong>`;
  renderTxList('cardDetailList', list, false);
  document.getElementById('cardDetailModal').classList.add('open');
}

document.getElementById('cardAll').addEventListener('click',     () => openCardDetail('all'));
document.getElementById('cardIncome').addEventListener('click',  () => openCardDetail('income'));
document.getElementById('cardExpense').addEventListener('click', () => openCardDetail('expense'));
document.getElementById('closeCardDetail').addEventListener('click', () =>
  document.getElementById('cardDetailModal').classList.remove('open'));
document.getElementById('cardDetailModal').addEventListener('click', e => {
  if (e.target === document.getElementById('cardDetailModal'))
    document.getElementById('cardDetailModal').classList.remove('open');
});

// ── Quick Add Form ─────────────────────────────────────────────────────────────
async function fillCategorySelect(selectId, typeFilter = null) {
  const res = await apiFetch(`${API}/categories`);
  if (!res.success) return;
  document.getElementById(selectId).innerHTML = res.data
    .filter(c => !typeFilter || c.type === typeFilter || c.type === 'both')
    .map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
}

document.getElementById('qDate').value = new Date().toISOString().split('T')[0];
document.getElementById('qType').addEventListener('change', e => fillCategorySelect('qCategory', e.target.value));

// ── Валідація полів місяць/рік (2000–2099, не більше 4 цифр у році) ──────────
function clampMonthInput(el) {
  el.addEventListener('change', () => {
    if (!el.value) return;
    const parts = el.value.split('-');
    let year = parseInt(parts[0], 10);
    if (isNaN(year)) return;
    if (year < 2000) year = 2000;
    if (year > 2099) year = 2099;
    el.value = `${year}-${parts[1]}`;
  });
  // Також обрізаємо при введенні, щоб рік не перевищував 4 цифри
  el.addEventListener('input', () => {
    if (!el.value) return;
    const parts = el.value.split('-');
    if (parts[0] && parts[0].length > 4) {
      el.value = `${parts[0].slice(0, 4)}-${parts[1] || '01'}`;
    }
  });
}
clampMonthInput(document.getElementById('filterMonth'));
clampMonthInput(document.getElementById('budgetMonth'));

fillCategorySelect('qCategory', 'expense');

document.getElementById('quickForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = document.getElementById('qSubmit');
  btn.disabled = true; btn.textContent = 'Додаємо...';
  const origAmt = document.getElementById('qAmount').value;
  const curr = document.getElementById('qCurrency').value;
  const res = await apiFetch(`${API}/transactions`, { method: 'POST', body: JSON.stringify({
    type: document.getElementById('qType').value,
    amount: calcAmount(origAmt, curr),
    currency: curr,
    origAmount: origAmt,
    categoryId: document.getElementById('qCategory').value,
    date: document.getElementById('qDate').value,
    description: document.getElementById('qDesc').value,
  })});
  btn.disabled = false; btn.textContent = 'Додати транзакцію';
  if (res.success) {
    document.getElementById('qAmount').value = '';
    document.getElementById('qDesc').value = '';
    showToast('✅ Транзакцію додано!');
    loadDashboard();
  } else setFeedback('quickFeedback', '❌ ' + res.error, true);
});

// ── ALL TRANSACTIONS TAB ──────────────────────────────────────────────────────
async function loadAllTx() {
  const type  = document.getElementById('filterType').value;
  const month = document.getElementById('filterMonth').value;
  const search = document.getElementById('filterSearch').value;
  let url = `${API}/transactions?`;
  if (type) url += `type=${type}&`;
  if (month) {
    const [y, m] = month.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    url += `from=${month}-01&to=${month}-${String(last).padStart(2,'0')}&`;
  }
  if (search) url += `search=${encodeURIComponent(search)}&`;
  const res = await apiFetch(url);
  if (res.success) renderTxList('allTransactions', res.data, true);
}
document.getElementById('filterType').addEventListener('change', loadAllTx);
document.getElementById('filterMonth').addEventListener('change', loadAllTx);
document.getElementById('filterSearch').addEventListener('input', () => {
  clearTimeout(window._searchTimeout);
  window._searchTimeout = setTimeout(loadAllTx, 300);
});
document.getElementById('clearFilters').addEventListener('click', () => {
  document.getElementById('filterType').value = '';
  document.getElementById('filterMonth').value = '';
  document.getElementById('filterSearch').value = '';
  loadAllTx();
});

// ── DELETE / EDIT ─────────────────────────────────────────────────────────────
async function deleteTx(id) {
  if (!confirm('Видалити транзакцію?')) return;
  const res = await apiFetch(`${API}/transactions/${id}`, { method: 'DELETE' });
  if (res.success) { document.getElementById(`tx-${id}`)?.remove(); showToast('🗑️ Видалено'); loadDashboard(); }
  else showToast('❌ ' + res.error, 'error');
}

async function openEditModal(id) {
  const res = await apiFetch(`${API}/transactions/${id}`);
  if (!res.success) return;
  const t = res.data;
  document.getElementById('editId').value     = t.id;
  document.getElementById('editType').value   = t.type;
  document.getElementById('editAmount').value = t.origAmount || t.amount;
  document.getElementById('editCurrency').value = t.currency || 'UAH';
  document.getElementById('editDate').value   = t.date;
  document.getElementById('editDesc').value   = t.description;
  await fillCategorySelect('editCategory');
  document.getElementById('editCategory').value = t.categoryId;
  document.getElementById('editModal').classList.add('open');
}
['closeModal','cancelEdit'].forEach(id =>
  document.getElementById(id).addEventListener('click', () =>
    document.getElementById('editModal').classList.remove('open')));
document.getElementById('editModal').addEventListener('click', e => {
  if (e.target === document.getElementById('editModal'))
    document.getElementById('editModal').classList.remove('open');
});
document.getElementById('editForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('editId').value;
  const origAmt = document.getElementById('editAmount').value;
  const curr = document.getElementById('editCurrency').value;
  const res = await apiFetch(`${API}/transactions/${id}`, { method: 'PUT', body: JSON.stringify({
    type: document.getElementById('editType').value,
    amount: calcAmount(origAmt, curr),
    currency: curr,
    origAmount: origAmt,
    categoryId: document.getElementById('editCategory').value,
    date: document.getElementById('editDate').value,
    description: document.getElementById('editDesc').value,
  })});
  if (res.success) {
    document.getElementById('editModal').classList.remove('open');
    showToast('✅ Оновлено!'); loadDashboard(); loadAllTx();
  } else showToast('❌ ' + res.error, 'error');
});

// ── CATEGORIES ─────────────────────────────────────────────────────────────────
async function loadCategories() {
  const res = await apiFetch(`${API}/categories`);
  if (!res.success) return;
  const labels = { income:'💰 Дохід', expense:'💸 Витрата', both:'↔️ Обидва' };
  document.getElementById('categoryGrid').innerHTML = res.data.map(c => `
    <div class="category-chip">
      <div class="category-chip__icon">${c.icon}</div>
      <div class="category-chip__info">
        <div class="category-chip__name">${c.name}</div>
        <div class="category-chip__type">${labels[c.type]||c.type}</div>
      </div>
      <button class="category-chip__del" onclick="deleteCat('${c.id}')">✕</button>
    </div>`).join('');
}
document.getElementById('catForm').addEventListener('submit', async e => {
  e.preventDefault();
  const res = await apiFetch(`${API}/categories`, { method: 'POST', body: JSON.stringify({
    name: document.getElementById('catName').value,
    icon: document.getElementById('catIcon').value,
    type: document.getElementById('catType').value,
  })});
  if (res.success) { document.getElementById('catName').value=''; document.getElementById('catIcon').value=''; showToast('✅ Категорію додано!'); loadCategories(); }
  else setFeedback('catFeedback', '❌ ' + res.error, true);
});
async function deleteCat(id) {
  if (!confirm('Видалити категорію?')) return;
  const res = await apiFetch(`${API}/categories/${id}`, { method: 'DELETE' });
  if (res.success) { showToast('🗑️ Категорію видалено'); loadCategories(); }
  else showToast('❌ ' + res.error, 'error');
}

// ── ENVELOPES (Конверти / Банки) ──────────────────────────────────────────────
async function loadEnvelopes() {
  const res = await apiFetch(`${API}/envelopes`);
  if (!res.success) return;
  const grid = document.getElementById('envelopesGrid');
  if (!res.data.length) { grid.innerHTML = '<div class="empty-state">Банок ще немає. Створіть першу! 🏦</div>'; return; }
  grid.innerHTML = res.data.map(env => {
    const pct = env.targetAmount > 0 ? Math.min(Math.round(env.savedAmount / env.targetAmount * 100), 100) : 100;
    return `
    <div class="envelope-card" style="--env-color:${env.color}">
      <div class="env-header">
        <div class="env-icon">${env.icon}</div>
        <div>
          <div class="env-name">${env.name}</div>
          <div class="env-target">Ціль: ${env.targetAmount > 0 ? formatWithCurrency(env.targetAmount, env.origTarget, env.currency) : 'не вказана'}</div>
        </div>
      </div>
      <div class="env-amounts">
        <div class="env-saved">${formatWithCurrency(env.savedAmount, env.origSaved, env.currency)}</div>
        <div class="env-pct">${pct}%</div>
      </div>
      <div class="env-track"><div class="env-fill" style="width:${pct}%"></div></div>
      <div class="env-actions">
        <button class="btn btn--success btn--sm" onclick="envAction('${env.id}','deposit','${env.name}')">+ Поповнити</button>
        <button class="btn btn--ghost btn--sm"   onclick="envAction('${env.id}','withdraw','${env.name}')">− Зняти</button>
        <button class="btn btn--danger btn--icon" onclick="deleteEnv('${env.id}')">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

document.getElementById('envelopeForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = document.getElementById('envName').value.trim();
  if (!name) return setFeedback('envFeedback', '❌ Введіть назву банки', true);

  const targetRaw = document.getElementById('envTarget').value;
  // Якщо ціль не вказана — передаємо 0, якщо вказана — число
  const targetAmount = targetRaw === '' ? 0 : parseFloat(targetRaw);
  if (targetRaw !== '' && (isNaN(targetAmount) || targetAmount <= 0))
    return setFeedback('envFeedback', '❌ Ціль має бути позитивним числом', true);

  const curr = document.getElementById('envCurrency').value;
  const payload = {
    name,
    icon:         document.getElementById('envIcon').value || '💼',
    targetAmount: calcAmount(targetAmount, curr),
    currency:     curr,
    origTarget:   targetAmount,
    color:        document.getElementById('envColor').value || '#6c63ff',
  };

  try {
    const res = await apiFetch(`${API}/envelopes`, { method: 'POST', body: JSON.stringify(payload) });
    if (res.success) {
      document.getElementById('envName').value   = '';
      document.getElementById('envTarget').value = '';
      document.getElementById('envIcon').value   = '';
      document.getElementById('envColor').value  = '#6c63ff';
      setFeedback('envFeedback', '');
      showToast('✅ Банку створено!');
      loadEnvelopes();
    } else {
      setFeedback('envFeedback', '❌ ' + (res.error || 'Помилка сервера'), true);
    }
  } catch (err) {
    setFeedback('envFeedback', '❌ Не вдалося з\'єднатися з сервером', true);
  }
});

async function deleteEnv(id) {
  if (!confirm('Видалити банку?')) return;
  const res = await apiFetch(`${API}/envelopes/${id}`, { method: 'DELETE' });
  if (res.success) { showToast('🗑️ Видалено'); loadEnvelopes(); }
}

// Envelope deposit/withdraw modal
function envAction(id, type, name) {
  document.getElementById('envActionId').value = id;
  document.getElementById('envActionType').value = type;
  document.getElementById('envActionTitle').textContent =
    type === 'deposit' ? `+ Поповнити: ${name}` : `− Зняти з: ${name}`;
  document.getElementById('envActionAmount').value = '';
  document.getElementById('envActionModal').classList.add('open');
}
['closeEnvAction','cancelEnvAction'].forEach(id =>
  document.getElementById(id).addEventListener('click', () =>
    document.getElementById('envActionModal').classList.remove('open')));

document.getElementById('confirmEnvAction').addEventListener('click', async () => {
  const id     = document.getElementById('envActionId').value;
  const type   = document.getElementById('envActionType').value;
  const origAmt = document.getElementById('envActionAmount').value;
  const curr = document.getElementById('envActionCurrency').value;
  const amount = calcAmount(origAmt, curr);
  if (!origAmt) return showToast('❌ Введіть суму', 'error');
  const res = await apiFetch(`${API}/envelopes/${id}/${type}`, { method: 'POST', body: JSON.stringify({ amount, currency: curr, origAmount: origAmt }) });
  if (res.success) {
    document.getElementById('envActionModal').classList.remove('open');
    showToast(type === 'deposit' ? '✅ Поповнено!' : '✅ Знято!');
    loadEnvelopes();
  } else showToast('❌ ' + res.error, 'error');
});

// ── BUDGET TAB ────────────────────────────────────────────────────────────────
let currentBudgetId = null;

function initBudgetTab() {
  const now = new Date();
  const m = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  document.getElementById('budgetMonth').value = m;
  loadBudget(m);
}

async function loadBudget(month) {
  if (!month) return;
  let res;
  try { res = await apiFetch(`${API}/budgets?month=${month}`); }
  catch (e) { setFeedback('budgetFeedback', '❌ Помилка з\'єднання', true); return; }

  if (!res.success || !res.data) {
    // Немає бюджету на цей місяць — ховаємо деталі, але НЕ скидаємо поле суми
    document.getElementById('budgetOverview').style.display = 'none';
    currentBudgetId = null;
    return;
  }

  const b = res.data;
  currentBudgetId = b.id;
  document.getElementById('budgetTotal').value       = b.origTotal || b.totalBudget;
  document.getElementById('budgetCurrency').value    = b.currency || 'UAH';
  document.getElementById('budgetOverview').style.display = '';
  document.getElementById('bvTotal').textContent     = formatWithCurrency(b.totalBudget, b.origTotal, b.currency);
  document.getElementById('bvAllocated').textContent = fmt(b.totalAllocated);
  document.getElementById('bvAllocPct').textContent  =
    b.totalBudget > 0 ? Math.round(b.totalAllocated / b.totalBudget * 100) + '% розподілено' : '';
  document.getElementById('bvSpent').textContent   = fmt(b.totalSpent);
  document.getElementById('bvUnalloc').textContent = `Нерозподілено: ${fmt(b.unallocated)}`;

  // Заповнюємо список категорій витрат у формі розподілу
  await fillCategorySelect('allocCategory', 'expense');

  // Статус розподілу
  const el = document.getElementById('allocStatus');
  if (!b.allocations || !b.allocations.length) {
    el.innerHTML = '<div class="empty-state">Лімітів ще не встановлено. Додайте категорії нижче ⬆️</div>';
    return;
  }
  el.innerHTML = b.allocations.map(a => {
    const cls     = a.pct < 70 ? 'green' : a.pct < 100 ? 'yellow' : 'red';
    const fillPct = Math.min(a.pct, 100);
    return `
    <div class="alloc-item">
      <div class="alloc-icon">${a.categoryIcon}</div>
      <div class="alloc-info">
        <div class="alloc-name">${a.categoryName}</div>
        <div class="alloc-amounts">Витрачено ${formatWithCurrency(a.spent, a.spent, b.currency)} з ${formatWithCurrency(a.limit, a.origLimit, b.currency)} ліміту</div>
        <div class="bar-track"><div class="bar-fill bar-fill--${cls}" style="width:${fillPct}%"></div></div>
      </div>
      <div style="text-align:right;flex-shrink:0;min-width:60px">
        <div class="alloc-pct-label alloc-pct-label--${cls}">${a.pct}%</div>
        <button class="btn btn--danger btn--icon" style="margin-top:6px"
          onclick="removeAlloc('${a.categoryId}')">✕</button>
      </div>
    </div>`;
  }).join('');
}

document.getElementById('budgetMonth').addEventListener('change', e => loadBudget(e.target.value));

document.getElementById('saveBudgetBtn').addEventListener('click', async () => {
  const month = document.getElementById('budgetMonth').value;
  const total = document.getElementById('budgetTotal').value;
  const curr = document.getElementById('budgetCurrency').value;
  if (!month) return setFeedback('budgetFeedback', '❌ Оберіть місяць', true);
  if (!total || parseFloat(total) <= 0) return setFeedback('budgetFeedback', '❌ Введіть суму бюджету', true);
  try {
    const res = await apiFetch(`${API}/budgets`, { method: 'POST', body: JSON.stringify({ month, totalBudget: calcAmount(total, curr), origTotal: total, currency: curr }) });
    if (res.success) {
      setFeedback('budgetFeedback', '✅ Бюджет збережено!');
      showToast('✅ Бюджет збережено!');
      await loadBudget(month);
    } else {
      setFeedback('budgetFeedback', '❌ ' + (res.error || 'Помилка'), true);
    }
  } catch (e) {
    setFeedback('budgetFeedback', '❌ Помилка з\'єднання з сервером', true);
  }
});

document.getElementById('allocForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!currentBudgetId) return setFeedback('allocFeedback', '❌ Спочатку збережіть бюджет вище', true);
  const limit = document.getElementById('allocLimit').value;
  const curr = document.getElementById('allocCurrency').value;
  if (!limit || parseFloat(limit) <= 0) return setFeedback('allocFeedback', '❌ Введіть ліміт витрат', true);
  try {
    const res = await apiFetch(`${API}/budgets/${currentBudgetId}/allocations`, { method: 'POST',
      body: JSON.stringify({
        categoryId: document.getElementById('allocCategory').value,
        limit: calcAmount(limit, curr),
        origLimit: limit,
        currency: curr
      })
    });
    if (res.success) {
      document.getElementById('allocLimit').value = '';
      setFeedback('allocFeedback', '✅ Ліміт встановлено!');
      loadBudget(document.getElementById('budgetMonth').value);
    } else {
      setFeedback('allocFeedback', '❌ ' + (res.error || 'Помилка'), true);
    }
  } catch (e) {
    setFeedback('allocFeedback', '❌ Помилка з\'єднання', true);
  }
});

async function removeAlloc(categoryId) {
  if (!currentBudgetId) return;
  const res = await apiFetch(`${API}/budgets/${currentBudgetId}/allocations/${categoryId}`, { method: 'DELETE' });
  if (res.success) { showToast('🗑️ Ліміт видалено'); loadBudget(document.getElementById('budgetMonth').value); }
}

// ── INIT ──────────────────────────────────────────────────────────────────────
window._allTxCache = [];
checkAuth();
