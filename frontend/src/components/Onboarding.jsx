import React, { useState } from 'react';
import { useStore } from '../store.js';
import { api } from '../api.js';
import { Modal } from './ui.jsx';
import { KikiFace } from './Kiki.jsx';

export default function Onboarding() {
  const { refresh, toast } = useStore();
  const [f, setF] = useState({ name: '', university: '', monthlyIncome: '', hourlyWage: '8' });
  const [busy, setBusy] = useState(false);

  const start = async (demo) => {
    setBusy(true);
    try {
      if (demo) await api.seedDemo();
      await api.saveProfile({
        name: f.name || (demo ? 'Aina' : 'Friend'), university: f.university || (demo ? 'Universiti Malaya' : ''),
        monthlyIncome: Number(f.monthlyIncome) || (demo ? 780 : 0), hourlyWage: Number(f.hourlyWage) || 8, onboarded: true,
      });
      toast(demo ? '🏝️ Welcome to the demo island!' : '🌱 Your island is ready. Tell Kiki your first expense!');
      refresh();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <Modal onClose={() => {}}>
      <div className="center">
        <KikiFace size={90} />
        <h2 style={{ fontSize: 30 }}>Selamat datang ke Func Island!</h2>
        <p className="bold muted">Your money becomes a tiny island. Spending builds buildings, income arrives by ship, savings light the lighthouse. Keep it sunny ☀️</p>
      </div>
      <label className="field">What should Kiki call you?<input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Aina" /></label>
      <label className="field">University / school<input className="input" value={f.university} onChange={(e) => setF({ ...f, university: e.target.value })} placeholder="UM, UKM, Taylor's, SMK…" /></label>
      <div className="grid g2" style={{ gap: 10 }}>
        <label className="field">Monthly income / allowance (RM)<input className="input" type="number" value={f.monthlyIncome} onChange={(e) => setF({ ...f, monthlyIncome: e.target.value })} placeholder="800" /></label>
        <label className="field">Part-time wage per hour (RM)<input className="input" type="number" value={f.hourlyWage} onChange={(e) => setF({ ...f, hourlyWage: e.target.value })} /></label>
      </div>
      <div className="row mt" style={{ justifyContent: 'center' }}>
        <button className="btn primary" disabled={busy} onClick={() => start(false)}>🌱 Start a fresh island</button>
        <button className="btn mint" disabled={busy} onClick={() => start(true)}>🏝️ Explore demo island</button>
      </div>
    </Modal>
  );
}
