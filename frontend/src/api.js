// Thin wrapper around the Java REST API. Errors from custom Java exceptions arrive as {error, kind}.

// Each browser gets its own private island: a random id made once and kept in this browser.
// Online, the Java server keeps a separate set of text files per id, so a new visitor starts at RM0
// and never sees anyone else's money. (Running locally, the server ignores it and uses your one island.)
function islandId() {
  const KEY = 'func-island-id';
  let id = localStorage.getItem(KEY);
  if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    if (crypto.randomUUID) id = crypto.randomUUID();
    else id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(KEY, id);
  }
  return id;
}

async function call(method, path, body) {
  const headers = { 'X-Island-Id': islandId() };
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // no answer at all: offline, or the server is stopped
    const err = new Error("I can't reach the island server right now 🛶 Check your internet and try again in a moment.");
    err.kind = 'Offline';
    throw err;
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) {
    // 502/503/504 without our JSON = the host is restarting or waking the server up
    const waking = !data && res.status >= 502 && res.status <= 504;
    const err = new Error((data && data.error)
      || (waking ? 'the island server is waking up ⏳ Please try again in about a minute.' : `Request failed (${res.status})`));
    err.kind = data && data.kind;
    throw err;
  }
  return data;
}

export const api = {
  health: () => call('GET', '/health'),
  profile: () => call('GET', '/profile'),
  saveProfile: (p) => call('PUT', '/profile', p),
  summary: (month) => call('GET', `/summary?month=${month}`),
  transactions: (month) => call('GET', `/transactions?month=${month}`),
  addTx: (t) => call('POST', '/transactions', t),
  deleteTx: (id) => call('DELETE', `/transactions/${id}`),
  setBudget: (category, limit) => call('PUT', '/budgets', { category, limit }),
  goals: () => call('GET', '/goals'),
  addGoal: (g) => call('POST', '/goals', g),
  deposit: (id, amount) => call('POST', `/goals/${id}/deposit`, { amount }),
  withdraw: (id, amount) => call('POST', `/goals/${id}/withdraw`, { amount }),
  deleteGoal: (id) => call('DELETE', `/goals/${id}`),
  subs: () => call('GET', '/subscriptions'),
  addSub: (s) => call('POST', '/subscriptions', s),
  updateSub: (id, s) => call('PUT', `/subscriptions/${id}`, s),
  deleteSub: (id) => call('DELETE', `/subscriptions/${id}`),
  chat: (message, history) => call('POST', '/ai/chat', { message, history }),
  receipt: (payload) => call('POST', '/ai/receipt', payload),
  impulse: (p) => call('POST', '/ai/impulse', p),
  personality: (month, refresh) => call('GET', `/ai/personality?month=${month}${refresh ? '&refresh=1' : ''}`),
  investigate: (month, question) => call('POST', '/ai/investigate', { month, question }),
  vibeCheck: (month) => call('POST', '/ai/vibe-check', { month }),
  moneyQuiz: (answers) => call('POST', '/ai/money-quiz', { answers }),
  subsAdvice: () => call('POST', '/ai/subscriptions-advice', {}),
  seedDemo: () => call('POST', '/demo/seed', {}),
  reset: () => call('POST', '/reset', {}),
  resetMonth: (month) => call('POST', `/month/reset?month=${month}`, {}),
};

// RM(6.5) -> "RM6.50". RM(x, 0) is the short form: whole amounts drop the ".00" (RM7, RM450),
// but real cents are never rounded away (RM6.50 stays RM6.50, not RM7).
export const RM = (n, dp = 2) => {
  const v = Number(n || 0);
  const hasCents = Math.round(Math.abs(v) * 100) % 100 !== 0;
  const d = dp === 0 && hasCents ? 2 : dp;
  return 'RM' + v.toLocaleString('en-MY', { minimumFractionDigits: d, maximumFractionDigits: d });
};

export const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const shiftMonth = (m, delta) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const monthLabel = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('en-MY', { month: 'long', year: 'numeric' });
};

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** A default date inside the given month: today for this month, otherwise the same day of the month (capped at its last day). */
export const dayIn = (month) => {
  if (month === thisMonth()) return today();
  const [y, mo] = month.split('-').map(Number);
  const last = new Date(y, mo, 0).getDate();
  return `${month}-${String(Math.min(new Date().getDate(), last)).padStart(2, '0')}`;
};

export const CAT = {
  Food: { emoji: '🍜', color: '#ff9f7a', label: 'Hawker Street' },
  Transport: { emoji: '🚌', color: '#7cc6ff', label: 'Bus Terminal' },
  Shopping: { emoji: '🛍️', color: '#ff8fc7', label: 'Bazaar Mall' },
  Entertainment: { emoji: '🎮', color: '#b79bff', label: 'Fun Fair' },
  Bills: { emoji: '💡', color: '#ffd36e', label: 'Power Station' },
  Education: { emoji: '📚', color: '#7fd8b6', label: 'Library' },
  Health: { emoji: '💊', color: '#8ee3e0', label: 'Klinik' },
  Subscriptions: { emoji: '📺', color: '#9aa8ff', label: 'Stream Tower' },
  Others: { emoji: '🪙', color: '#c9b8a6', label: 'Kampung Hut' },
  Savings: { emoji: '🏝️', color: '#5fd0a8', label: 'Treasure' },
};
export const INCOME_EMOJI = { Allowance: '💰', PTPTN: '🎓', 'Part-time': '💼', Scholarship: '🏅', Family: '🧧', Others: '✨' };
export const EXPENSE_CATS = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Bills', 'Education', 'Health', 'Subscriptions', 'Others'];
export const INCOME_CATS = ['Allowance', 'PTPTN', 'Part-time', 'Scholarship', 'Family', 'Others'];

export const logoUrl = (domain) =>
  domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128` : '';
