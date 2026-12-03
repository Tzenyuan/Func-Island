import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store.js';
import { api, RM } from '../api.js';
import { Glass, Page, Title, Modal } from './ui.jsx';
import { Ico } from '../art.jsx';

const EMOJIS = ['💻', '🏖️', '🛟', '🎤', '📱', '🎓', '🚗', '✈️', '🎁', '👟', '🎮', '🏍️'];
const COLORS = [['#ffb3c7', '#ff7eb6'], ['#a5f0d8', '#5fd0a8'], ['#c6b3ff', '#9a7bff'], ['#ffd59e', '#ffad5a'], ['#9fdcff', '#5fb6f5']];

function Jar({ progress, colors, emoji, id }) {
  const level = 160 - 130 * Math.min(1, progress);
  return (
    <svg className="jar-svg" viewBox="0 0 150 180">
      <defs>
        <clipPath id={`jar-${id}`}><path d="M30 40 h90 q10 0 10 12 v108 q0 14 -14 14 h-82 q-14 0 -14 -14 v-108 q0 -12 10 -12 z" /></clipPath>
      </defs>
      <g clipPath={`url(#jar-${id})`}>
        <rect x="0" y="0" width="150" height="180" fill="#fffdf8" />
        <motion.g initial={{ y: 130 }} animate={{ y: level - 30 }} transition={{ type: 'spring', stiffness: 50, damping: 12 }}>
          <path className="liquid-wave" d="M0 30 q15 -10 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 v200 h-210 z" fill={colors[1]} />
          <path className="liquid-wave" d="M0 30 q15 -10 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 v9 h-210 z" fill={colors[0]} />
        </motion.g>
        {progress > 0.05 && [20, 55, 95].map((x, i) => <circle key={i} className="sparkle" cx={x + 15} cy={150 - i * 18} r={3 + i} fill="rgba(255,255,255,.7)" style={{ animationDelay: `${i * 0.4}s` }} />)}
      </g>
      <path d="M118 50 q6 2 6 10 v96 q0 12 -12 12 h-74" fill="none" stroke="rgba(60,25,50,.15)" strokeWidth="9" strokeLinecap="round" />
      <path d="M33 60 v70" fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="9" strokeLinecap="round" />
      <path d="M30 40 h90 q10 0 10 12 v108 q0 14 -14 14 h-82 q-14 0 -14 -14 v-108 q0 -12 10 -12 z" fill="none" stroke="#e2c9a6" strokeWidth="5" />
      <rect x="38" y="22" width="74" height="20" rx="10" fill="#b5824a" />
      <rect x="38" y="22" width="74" height="7" rx="3.5" fill="#dcb07a" />
      <text x="75" y="110" textAnchor="middle" fontSize="40">{emoji}</text>
      {progress >= 1 && <text x="120" y="40" fontSize="26">🎉</text>}
    </svg>
  );
}

export default function Goals() {
  const { summary, refresh, toast } = useStore();
  const goals = summary?.goals || [];
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', target: '', emoji: '💻', deadline: '' });
  const [amt, setAmt] = useState({});

  const create = async () => {
    try {
      await api.addGoal({ ...form, target: Number(form.target) });
      toast(`🫙 New jar: ${form.name}`);
      setAdding(false);
      setForm({ name: '', target: '', emoji: '💻', deadline: '' });
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };

  const move = async (g, dir) => {
    const a = Number(amt[g.id]);
    try {
      if (dir > 0) await api.deposit(g.id, a); else await api.withdraw(g.id, a);
      toast(dir > 0 ? `🫙 +${RM(a)} into ${g.name}` : `↩️ ${RM(a)} back to wallet`);
      setAmt({ ...amt, [g.id]: '' });
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };

  const remove = async (g) => {
    if (!window.confirm(`Delete the "${g.name}" jar? (Money already moved stays recorded in your log.)`)) return;
    try { await api.deleteGoal(g.id); refresh(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <Page>
      <Title icon="jar" title="Treasure Jars" tag="savings goals that fill up like a drink" right={<button className="btn primary" onClick={() => setAdding(true)}>+ New jar</button>} />
      {goals.length === 0 && <Glass className="empty"><div className="big">🫙</div><b>No jars yet.</b><div>Create a goal like "Langkawi trip RM800" or tell Kiki.</div></Glass>}
      <div className="grid g3">
        {goals.map((g, i) => (
          <motion.div key={g.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <Glass className="jar-card">
              <button className="icon-btn" style={{ position: 'absolute', top: 12, right: 12 }} onClick={() => remove(g)} aria-label="Delete jar"><Ico name="bin" /></button>
              <Jar progress={g.progress} colors={COLORS[i % COLORS.length]} emoji={g.emoji} id={g.id} />
              <h3>{g.name}</h3>
              <div className="fredoka" style={{ fontSize: 22 }}>{RM(g.saved, 0)} <span className="muted small">/ {RM(g.target, 0)}</span></div>
              <div className="bold small" style={{ color: '#5a3db5' }}>{Math.round(g.progress * 100)}% full</div>
              {g.deadline && g.daysLeft > 0 && g.progress < 1 && (
                <div className="tiny muted bold mt" style={{ marginTop: 6 }}>⏳ {g.daysLeft} days left · save {RM(g.perDayNeeded)}/day ({RM(g.perDayNeeded * 7, 0)}/week)</div>
              )}
              {g.deadline && g.daysLeft <= 0 && g.progress < 1 && <div className="tiny bold mt" style={{ color: 'var(--bad)' }}>Deadline passed. Extend it or keep going!</div>}
              <div className="row mt">
                <input className="input" type="number" min="0" placeholder="RM" value={amt[g.id] || ''} onChange={(e) => setAmt({ ...amt, [g.id]: e.target.value })} />
                <button className="btn mint sm" onClick={() => move(g, 1)} disabled={!amt[g.id]}>+ Add</button>
                <button className="btn sm" onClick={() => move(g, -1)} disabled={!amt[g.id]}>−</button>
              </div>
            </Glass>
          </motion.div>
        ))}
      </div>

      {adding && (
        <Modal onClose={() => setAdding(false)}>
          <h2 className="mb">🫙 A new treasure jar</h2>
          <div className="row wrap mb">
            {EMOJIS.map((e) => <button key={e} className={`chip ${form.emoji === e ? 'on' : ''}`} style={{ fontSize: 20 }} onClick={() => setForm({ ...form, emoji: e })}>{e}</button>)}
          </div>
          <label className="field">Goal name<input className="input" placeholder="New laptop" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field">Target (RM)<input className="input" type="number" placeholder="3000" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></label>
          <label className="field">Deadline (optional)<input className="input" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
          <div className="row"><button className="btn" onClick={() => setAdding(false)}>Cancel</button><button className="btn primary" onClick={create}>Create jar</button></div>
        </Modal>
      )}
    </Page>
  );
}
