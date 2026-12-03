import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store.js';
import { api, RM } from '../api.js';
import { Glass, Page, Title, Modal, Logo, Loading } from './ui.jsx';
import { Ico } from '../art.jsx';

// Typical Malaysian prices as a starting point; the user edits them to match their own plan.
const PRESETS = [
  { name: 'Netflix', domain: 'netflix.com', amount: 28 },
  { name: 'Spotify', domain: 'spotify.com', amount: 16.9 },
  { name: 'YouTube Premium', domain: 'youtube.com', amount: 17.9 },
  { name: 'Disney+ Hotstar', domain: 'hotstar.com', amount: 15.9 },
  { name: 'Apple Music', domain: 'music.apple.com', amount: 16.9 },
  { name: 'iCloud+', domain: 'icloud.com', amount: 3.9 },
  { name: 'Prime Video', domain: 'primevideo.com', amount: 14.9 },
  { name: 'Viu', domain: 'viu.com', amount: 15.9 },
  { name: 'ChatGPT Plus', domain: 'openai.com', amount: 95 },
  { name: 'Canva Pro', domain: 'canva.com', amount: 22.5 },
  { name: 'Google One', domain: 'one.google.com', amount: 8.99 },
  { name: 'Crunchyroll', domain: 'crunchyroll.com', amount: 18.9 },
];

const blank = { name: '', domain: '', amount: '', billingDay: new Date().getDate() > 28 ? 28 : new Date().getDate(), chargeThisMonth: true };

export default function Harbor() {
  const { refresh, toast, version } = useStore();
  const [data, setData] = useState({ items: [], monthlyTotal: 0 });
  const [form, setForm] = useState(null);
  const [advice, setAdvice] = useState(null);
  const [loadingAdvice, setLoadingAdvice] = useState(false);

  useEffect(() => { api.subs().then(setData).catch((e) => toast(e.message, 'error')); }, [version, toast]);

  const save = async () => {
    try {
      const body = { ...form, amount: Number(form.amount), billingDay: Number(form.billingDay) };
      if (form.id) await api.updateSub(form.id, body); else await api.addSub(body);
      toast(form.id ? `⚓ Updated ${form.name}` : `⚓ ${form.name} docked. It will auto-record every month.`);
      setForm(null);
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };

  const toggle = async (s) => {
    try { await api.updateSub(s.id, { ...s, active: !s.active }); refresh(); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (s) => {
    if (!window.confirm(`Remove ${s.name}? This month's charge is removed from the Tide Log too. Earlier months stay. (To stop it but keep this month's charge, use Pause.)`)) return;
    try { await api.deleteSub(s.id); refresh(); } catch (e) { toast(e.message, 'error'); }
  };
  const getAdvice = async () => {
    setLoadingAdvice(true);
    try { setAdvice(await api.subsAdvice()); } catch (e) { toast(e.message, 'error'); } finally { setLoadingAdvice(false); }
  };

  const yearly = data.monthlyTotal * 12;
  const adviceFor = (id) => advice?.items?.find((a) => a.id === id);

  return (
    <Page>
      <Title icon="harbor" title="Subscription Harbor" tag="auto-recorded every month" right={<button className="btn primary" onClick={() => setForm({ ...blank })}>+ Dock a subscription</button>} />

      <div className="grid g3 mb">
        <Glass className="stat"><div className="label"><Ico name="repeat" /> Monthly</div><div className="value">{RM(data.monthlyTotal)}</div></Glass>
        <Glass className="stat"><div className="label">📆 Per year</div><div className="value" style={{ color: 'var(--coral)' }}>{RM(yearly, 0)}</div></Glass>
        <Glass className="stat"><div className="label">🧋 That's about</div><div className="value">{Math.round(yearly / 12)} bubble teas</div><div className="tiny muted">a year, at RM12 each</div></Glass>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0, 340px)', alignItems: 'start' }}>
        <div>
          {data.items.length === 0 && <Glass className="empty"><div className="big">⛵</div><b>The harbor is quiet.</b><div>Pick Netflix, Spotify or any app on the right.</div></Glass>}
          <div className="grid g2">
            {data.items.map((s, i) => {
              const a = adviceFor(s.id);
              return (
                <motion.div key={s.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <Glass className="sub-card" style={{ opacity: s.active ? 1 : 0.6, flexDirection: 'column', alignItems: 'stretch' }}>
                    <div className="row">
                      <Logo domain={s.domain} name={s.name} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h3 style={{ fontSize: 18 }}>{s.name}</h3>
                        <div className="tiny muted bold">{s.active ? `next charge ${s.nextCharge}` : 'paused'} · day {s.billingDay}</div>
                      </div>
                      <div className="center">
                        <div className="fredoka" style={{ fontSize: 20 }}>{RM(s.amount)}</div>
                        <div className="tiny muted bold">{RM(s.yearly, 0)}/yr</div>
                      </div>
                    </div>
                    {a && (
                      <div className="mt" style={{ background: 'var(--well)', boxShadow: 'var(--sh-well)', borderRadius: 14, padding: 10 }}>
                        <span className={`verdict ${a.verdict}`}>{a.verdict}</span>
                        {a.saving > 0 && <span className="badge good" style={{ marginLeft: 6 }}>save {RM(a.saving)}/mo</span>}
                        <div className="small bold" style={{ marginTop: 6 }}>{a.tip}</div>
                      </div>
                    )}
                    <div className="row mt">
                      <button className="btn sm ghost" onClick={() => toggle(s)}>{s.active ? '⏸ Pause' : '▶ Resume'}</button>
                      <button className="btn sm ghost" onClick={() => setForm({ ...s })}>✏️ Edit</button>
                      <button className="btn sm ghost" onClick={() => remove(s)} aria-label="Delete subscription"><Ico name="bin" /></button>
                    </div>
                  </Glass>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div>
          <Glass className="card mb">
            <h3>🤖 Kiki's subscription audit</h3>
            <div className="small muted bold mb">Student plans, family-plan splitting, overlaps and cheaper local options.</div>
            {loadingAdvice ? <Loading text="Auditing your harbor…" /> : (
              <button className="btn primary" style={{ width: '100%' }} onClick={getAdvice} disabled={!data.items.length}>Get AI suggestions</button>
            )}
            {advice && (
              <div className="mt">
                <div className="bold">{advice.overall}</div>
                {advice.potentialMonthlySaving > 0 && <div className="fredoka mt" style={{ fontSize: 22, color: 'var(--good)' }}>Save up to {RM(advice.potentialMonthlySaving)}/month</div>}
              </div>
            )}
          </Glass>
          <Glass className="card">
            <h3 className="mb">Quick add</h3>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {PRESETS.map((p) => (
                <button key={p.name} className="preset" onClick={() => setForm({ ...blank, ...p })}>
                  <Logo domain={p.domain} name={p.name} size={42} />{p.name}
                </button>
              ))}
              <button className="preset" onClick={() => setForm({ ...blank })}><div className="logo" style={{ width: 42, height: 42, background: '#d8c8ff' }}>+</div>Other</button>
            </div>
          </Glass>
        </div>
      </div>

      {form && (
        <Modal onClose={() => setForm(null)}>
          <div className="row mb"><Logo domain={form.domain} name={form.name || '?'} /><h2>{form.id ? 'Edit' : 'Dock'} {form.name || 'subscription'}</h2></div>
          <label className="field">Name<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Gym membership" /></label>
          <label className="field">Website (for the logo, optional)<input className="input" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} placeholder="e.g. anytimefitness.com" /></label>
          <div className="grid g2" style={{ gap: 10 }}>
            <label className="field">Monthly price (RM)<input className="input" type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
            <label className="field">Billing day (1-28)<input className="input" type="number" min="1" max="28" value={form.billingDay} onChange={(e) => setForm({ ...form, billingDay: e.target.value })} /></label>
          </div>
          {!form.id && (
            <label className="row small bold mb" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={form.chargeThisMonth} onChange={(e) => setForm({ ...form, chargeThisMonth: e.target.checked })} />
              Record this month's charge too (if the billing day has passed)
            </label>
          )}
          {!form.id && <div className="tiny muted mb">Prices are typical Malaysian rates. Edit to match your plan.</div>}
          <div className="row"><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" onClick={save}>Save</button></div>
        </Modal>
      )}
      <style>{`@media (max-width: 900px) { .grid[style*="340px"] { grid-template-columns: 1fr !important; } }`}</style>
    </Page>
  );
}
