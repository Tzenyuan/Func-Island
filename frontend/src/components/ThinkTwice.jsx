import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store.js';
import { api, RM } from '../api.js';
import { Glass, Page, Title, Loading } from './ui.jsx';
import { Ico } from '../art.jsx';

const V = {
  GO: { color: '#15784f', text: 'Go for it', emoji: '😺', sub: 'It fits your money plan.' },
  WAIT: { color: '#b06a00', text: 'Sleep on it', emoji: '🙀', sub: 'Wait 48 hours, then decide.' },
  SKIP: { color: '#cf3b2c', text: 'Skip it', emoji: '😿', sub: 'Your future self says thanks.' },
};

function Gauge({ score, color }) {
  const r = 80, c = Math.PI * r;
  return (
    <svg viewBox="0 0 200 120" style={{ width: 240 }}>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#f0dcbf" strokeWidth="18" strokeLinecap="round" />
      <motion.path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={color} strokeWidth="18" strokeLinecap="round"
        strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - score / 100) }} transition={{ duration: 1.2, ease: 'easeOut' }} />
    </svg>
  );
}

export default function ThinkTwice() {
  const { prefill, setPrefill, toast, summary } = useStore();
  const [item, setItem] = useState('');
  const [price, setPrice] = useState('');
  const [need, setNeed] = useState(false);
  const [uses, setUses] = useState('');
  const [wallet, setWallet] = useState('');
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);

  const check = async (it = item, pr = price) => {
    setLoading(true); setRes(null);
    try {
      const body = { item: it, price: Number(pr), need, usesPerMonth: Number(uses) || 0 };
      if (wallet !== '') body.wallet = Number(wallet);
      setRes(await api.impulse(body));
    } catch (e) { toast(e.message, 'error'); } finally { setLoading(false); }
  };

  useEffect(() => {
    if (prefill && prefill.includes('|')) {
      const [it, pr] = prefill.split('|');
      setItem(it); setPrice(pr.replace(/[^0-9.]/g, ''));
      setPrefill('');
      if (it && Number(pr.replace(/[^0-9.]/g, '')) > 0) check(it, pr.replace(/[^0-9.]/g, ''));
    }
  }, [prefill]); // eslint-disable-line

  const v = res ? V[res.verdict] : null;
  return (
    <Page>
      <Title icon="thinktwice" title="Think Twice" tag="impulse control before you tap 'checkout'" />
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Glass className="card">
          <label className="field">What do you want to buy?<input className="input" placeholder="e.g. Mechanical keyboard" value={item} onChange={(e) => setItem(e.target.value)} /></label>
          <label className="field">Price (RM)<input className="input" type="number" placeholder="199" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
          <div className="mb"><div className="type-toggle">
            <button className={!need ? 'on' : ''} onClick={() => setNeed(false)}>✨ Want</button>
            <button className={need ? 'on' : ''} onClick={() => setNeed(true)}>🧰 Need</button>
          </div></div>
          <div className="grid g2" style={{ gap: 10 }}>
            <label className="field">Times you'd use it / month<input className="input" type="number" placeholder="optional" value={uses} onChange={(e) => setUses(e.target.value)} /></label>
            <label className="field">Money left now (RM)<input className="input" type="number" placeholder="auto from your log" value={wallet} onChange={(e) => setWallet(e.target.value)} /></label>
          </div>
          <div className="tiny muted bold mb">Income & savings come from your profile and this month's log ({RM(summary?.stats?.income)} in, {RM(summary?.stats?.spending)} out).</div>
          <button className="btn primary" style={{ width: '100%' }} onClick={() => check()} disabled={!item || !price || loading}>Should I buy it? 🐾</button>
        </Glass>

        <Glass className="card center" style={{ minHeight: 380 }}>
          {loading && <div style={{ paddingTop: 120 }}><Loading text="Weighing it against your goals…" /></div>}
          {!loading && !res && <div className="empty"><div className="big"><Ico name="trolley" size={84} /></div><b>Paste that cart item here first.</b><div>Kiki checks your wallet, goals and work hours.</div></div>}
          {res && v && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <Gauge score={res.score} color={v.color} />
                <div style={{ position: 'absolute', left: 0, right: 0, top: 46 }}>
                  <div className="gauge-num">{Math.round(res.score)}</div>
                </div>
              </div>
              <div className="verdict-big" style={{ color: v.color }}>{v.emoji} {v.text}</div>
              <div className="bold muted">{v.sub}</div>
              <p className="bold" style={{ fontSize: 15 }}>{res.comment}</p>
              {res.alternative && <div className="small bold" style={{ background: 'var(--well)', boxShadow: 'var(--sh-well)', borderRadius: 14, padding: 10 }}>💡 {res.alternative}</div>}
            </motion.div>
          )}
        </Glass>
      </div>

      {res && (
        <div className="grid g4 mt">
          <div className="fact"><div className="e">⏱️</div><b>{res.workHours.toFixed(1)} hours</b><span className="small bold muted">of part-time work</span></div>
          <div className="fact"><div className="e">👛</div><b>{Math.round(res.shareOfWallet * 100)}%</b><span className="small bold muted">of the {RM(res.wallet, 0)} you have left</span></div>
          <div className="fact"><div className="e">🍜</div><b>{res.foodDays > 0 ? `${res.foodDays.toFixed(0)} days` : '—'}</b><span className="small bold muted">of your usual food spending</span></div>
          <div className="fact"><div className="e">📆</div><b style={{ color: res.perDayAfter < 0 ? 'var(--bad)' : 'inherit' }}>{RM(res.perDayAfter)}/day</b><span className="small bold muted">left for {res.daysLeft} days after buying</span></div>
          {res.goalName && <div className="fact"><div className="e">🫙</div><b>+{Math.ceil(res.goalDelayDays)} days</b><span className="small bold muted">delay for "{res.goalName}"</span></div>}
          {res.costPerUse > 0 && <div className="fact"><div className="e"><Ico name="repeat" /></div><b>{RM(res.costPerUse)}</b><span className="small bold muted">cost per use (1st month)</span></div>}
        </div>
      )}
    </Page>
  );
}
