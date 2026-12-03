import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../store.js';
import { api, RM, CAT, INCOME_EMOJI, EXPENSE_CATS, INCOME_CATS, today, dayIn } from '../api.js';
import { Glass, Page, Title } from './ui.jsx';
import ReceiptScanner from './ReceiptScanner.jsx';
import { Ico, CatIco } from '../art.jsx';

const SRC_LABEL = { chat: 'via Kiki', receipt: 'receipt', subscription: 'auto', goal: 'jar', demo: 'demo' };

export default function Tide() {
  const { month, refresh, toast, version, summary, go } = useStore();
  const [txs, setTxs] = useState([]);
  const [type, setType] = useState('EXPENSE');
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState('Food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => dayIn(month));
  // switching month in the top bar moves the add form into that month too
  useEffect(() => { setDate(dayIn(month)); }, [month]);
  const [filter, setFilter] = useState('All');
  const [q, setQ] = useState('');
  const [scan, setScan] = useState(false);
  const [splash, setSplash] = useState(0);

  useEffect(() => { api.transactions(month).then(setTxs).catch((e) => toast(e.message, 'error')); }, [month, version, toast]);

  const cats = type === 'EXPENSE' ? EXPENSE_CATS : INCOME_CATS;
  const save = async () => {
    try {
      await api.addTx({ type, amount: Number(amount), category: cat, note, date });
      toast(type === 'EXPENSE' ? `🪙 Dropped ${RM(amount)} into ${cat}` : `⛵ ${RM(amount)} ${cat} arrived!`);
      setAmount(''); setNote('');
      setSplash((s) => s + 1);
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };

  const del = async (id) => {
    try { await api.deleteTx(id); toast('🗑️ Removed'); refresh(); } catch (e) { toast(e.message, 'error'); }
  };

  const grouped = useMemo(() => {
    const list = txs.filter((t) =>
      (filter === 'All' || (filter === 'Income' ? t.type === 'INCOME' : t.category === filter)) &&
      (!q || `${t.note} ${t.category}`.toLowerCase().includes(q.toLowerCase())));
    const days = [];
    for (const t of list) {
      let d = days.find((x) => x.date === t.date);
      if (!d) { d = { date: t.date, items: [], out: 0, in: 0 }; days.push(d); }
      d.items.push(t);
      if (t.signed > 0) d.in += t.amount; else if (t.spending) d.out += t.amount;
    }
    return days;
  }, [txs, filter, q]);

  // Harbour subscriptions not charged yet this month: shown as "upcoming" so every subscription is always visible here.
  // They become real charges automatically on their billing day (the Java backend records them).
  const upcoming = useMemo(() => {
    if (month !== today().slice(0, 7)) return [];
    if (filter !== 'All' && filter !== 'Subscriptions') return [];
    return (summary?.subscriptions || [])
      .filter((s) => s.active && s.startMonth <= month && !txs.some((t) => t.type === 'SUBSCRIPTION' && t.subId === s.id))
      .filter((s) => !q || `${s.name} subscriptions`.toLowerCase().includes(q.toLowerCase()))
      .map((s) => ({ ...s, date: `${month}-${String(s.billingDay).padStart(2, '0')}` }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [summary, txs, month, filter, q]);
  const upcomingTotal = upcoming.reduce((a, s) => a + s.amount, 0);

  const dayName = (d) => {
    if (d === today()) return 'Today';
    const y = new Date(); y.setDate(y.getDate() - 1);
    const ys = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    if (d === ys) return 'Yesterday';
    return new Date(d).toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'short' });
  };

  return (
    <Page>
      <Title icon="tide" title="Tide Log" tag="every ringgit that washed in or out" right={<button className="btn primary" onClick={() => setScan(true)}><Ico name="camera" /> Scan receipt</button>} />
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 380px) minmax(0, 1fr)', alignItems: 'start' }}>
        <Glass className="card coin-drop" style={{ position: 'sticky', top: 16 }}>
          <div className="center mb"><div className="type-toggle">
            <button className={type === 'EXPENSE' ? 'on' : ''} onClick={() => { setType('EXPENSE'); setCat('Food'); }}>🪙 Spend</button>
            <button className={type === 'INCOME' ? 'on' : ''} onClick={() => { setType('INCOME'); setCat('Allowance'); }}>⛵ Earn</button>
          </div></div>
          <div className="center tiny bold muted">DROP A COIN</div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <span className="fredoka" style={{ fontSize: 28, color: 'var(--ink-soft)' }}>RM</span>
            <input className="amount-big" style={{ width: 200 }} type="number" min="0" step="0.01" placeholder="0.00" value={amount}
              onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && amount && save()} />
          </div>
          <AnimatePresence>
            <motion.div key={splash} initial={{ scale: 0, opacity: 1 }} animate={{ scale: 3, opacity: 0 }} transition={{ duration: .8 }}
              style={{ position: 'absolute', left: '50%', top: 110, width: 60, height: 60, marginLeft: -30, borderRadius: '50%', border: '3px solid #7fd3ff', pointerEvents: 'none' }} />
          </AnimatePresence>
          <div className="pebbles mt">
            {cats.map((c) => (
              <button key={c} className={`pebble ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}
                style={{ background: CAT[c]?.color || '#9fdcb8' }}>
                <span className="e"><CatIco cat={c} fallback={type === 'EXPENSE' ? CAT[c].emoji : INCOME_EMOJI[c]} /></span>{c}
              </button>
            ))}
          </div>
          <label className="field mt">What was it?<input className="input" placeholder={type === 'EXPENSE' ? 'e.g. Nasi lemak at cafe' : 'e.g. Tutoring'} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <label className="field">When?<input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <button className="btn primary" style={{ width: '100%' }} onClick={save} disabled={!amount}>
            {type === 'EXPENSE' ? 'Drop it 🪙' : 'Dock the ship ⛵'}
          </button>
          <div className="tiny muted center mt">Tip: just tell Kiki "grab RM9 + teh ais RM3" <Ico name="chat" /></div>
        </Glass>

        <div>
          <Glass className="card mb" style={{ padding: 14 }}>
            <div className="row wrap">
              <input className="input" style={{ maxWidth: 220 }} placeholder="🔎 search" value={q} onChange={(e) => setQ(e.target.value)} />
              {['All', 'Income', ...EXPENSE_CATS].map((f) => (
                <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
                  {f === 'All' ? <Ico name="rainbow" /> : f === 'Income' ? <Ico name="ship" /> : <CatIco cat={f} fallback={CAT[f].emoji} />} {f}
                </button>
              ))}
            </div>
          </Glass>
          {upcoming.length > 0 && (
            <Glass className="day-card upcoming-card">
              <div className="day-head">
                <h4><Ico name="repeat" /> Upcoming subscriptions</h4>
                <span className="small bold muted">−{RM(upcomingTotal)} later this month</span>
              </div>
              {upcoming.map((s) => (
                <div key={s.id} className="tx upcoming" role="button" tabIndex={0} title="Manage in Harbour" onClick={() => go('harbor')}
                  onKeyDown={(e) => e.key === 'Enter' && go('harbor')}>
                  <div className="em" style={{ background: CAT.Subscriptions.color + '55' }}><CatIco cat="Subscriptions" fallback="🔁" /></div>
                  <div className="info">
                    <b>{s.name}</b>
                    <span className="tiny muted bold">charges on {new Date(s.date).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })}<span className="src">upcoming</span></span>
                  </div>
                  <div className="amt">−{RM(s.amount)}</div>
                </div>
              ))}
              <div className="tiny muted bold" style={{ padding: '4px 6px 0' }}>Not counted as spent yet. Each one is added automatically on its billing day.</div>
            </Glass>
          )}
          {grouped.length === 0 && upcoming.length === 0 && <Glass className="empty"><div className="big">🐚</div><b>The beach is empty.</b><div>Add your first coin on the left or chat with Kiki.</div></Glass>}
          {grouped.map((d, i) => (
            <motion.div key={d.date} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}>
              <Glass className="day-card">
                <div className="day-head">
                  <h4>{dayName(d.date)}</h4>
                  <span className="small bold muted">{d.in > 0 && <span style={{ color: 'var(--good)' }}>+{RM(d.in)} </span>}{d.out > 0 && `−${RM(d.out)}`}</span>
                </div>
                {d.items.map((t) => (
                  <div key={t.id} className="tx">
                    <div className="em" style={{ background: (CAT[t.category]?.color || '#bdf0dc') + '99' }}><CatIco cat={t.category} fallback={t.emoji} /></div>
                    <div className="info">
                      <b>{t.note || t.category}</b>
                      <span className="tiny muted bold">{t.category}{SRC_LABEL[t.source] && <span className="src">{SRC_LABEL[t.source]}</span>}</span>
                    </div>
                    <div className={`amt ${t.signed > 0 ? 'in' : ''}`}>{t.signed > 0 ? '+' : '−'}{RM(t.amount)}</div>
                    {t.type === 'SUBSCRIPTION'
                      ? <button className="icon-btn del" title="Automatic charge: manage it in Harbour" aria-label="Manage in Harbour" onClick={() => go('harbor')}><Ico name="harbor" /></button>
                      : <button className="icon-btn del" title="Delete" aria-label="Delete" onClick={() => del(t.id)}><Ico name="bin" /></button>}
                  </div>
                ))}
              </Glass>
            </motion.div>
          ))}
        </div>
      </div>
      {scan && <ReceiptScanner onClose={() => setScan(false)} onDone={(r) => toast(`📸 ${r.recorded.length} items recorded`)} />}
      <style>{`@media (max-width: 900px) { .coin-drop { position: static !important; } .grid[style*="380px"] { grid-template-columns: 1fr !important; } }`}</style>
    </Page>
  );
}
