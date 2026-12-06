import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, thisMonth, shiftMonth, monthLabel } from './api.js';
import { Store } from './store.js';
import Island from './components/Island.jsx';
import Tide from './components/Tide.jsx';
import Goals from './components/Goals.jsx';
import Harbor from './components/Harbor.jsx';
import Insights from './components/Insights.jsx';
import CaseFile from './components/CaseFile.jsx';
import ThinkTwice from './components/ThinkTwice.jsx';
import Me from './components/Me.jsx';
import Kiki from './components/Kiki.jsx';
import Onboarding from './components/Onboarding.jsx';
import Tour from './components/Tour.jsx';

const TOUR_KEY = 'func-island-tour-done';
import { Ico } from './art.jsx';

const TABS = [
  { key: 'island', ic: 'island', lb: 'Island' },
  { key: 'tide', ic: 'tide', lb: 'Tide Log' },
  { key: 'goals', ic: 'jar', lb: 'Jars' },
  { key: 'harbor', ic: 'harbor', lb: 'Harbor' },
  { key: 'insights', ic: 'insights', lb: 'Insights' },
  { key: 'casefile', ic: 'casefile', lb: 'Case File' },
  { key: 'thinktwice', ic: 'thinktwice', lb: 'Think Twice' },
  { key: 'me', ic: 'me', lb: 'Me' },
];

export default function App() {
  const [tab, setTab] = useState('island');
  const [month, setMonth] = useState(thisMonth());
  const [summary, setSummary] = useState(null);
  const [profile, setProfile] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [prefill, setPrefill] = useState('');
  const [backendDown, setBackendDown] = useState(false);
  const [version, setVersion] = useState(0); // bump to make screens reload their own data
  const [touring, setTouring] = useState(false);

  const toast = useCallback((text, type = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [s, p] = await Promise.all([api.summary(month), api.profile()]);
      setSummary(s);
      setProfile(p);
      setBackendDown(false);
      setVersion((v) => v + 1);
    } catch {
      setBackendDown(true);
    }
  }, [month]);

  useEffect(() => { refresh(); }, [refresh]);

  // show the tour once, right after a new user finishes the welcome screen
  useEffect(() => {
    if (profile?.onboarded && !localStorage.getItem(TOUR_KEY)) setTouring(true);
  }, [profile?.onboarded]);
  const startTour = () => setTouring(true);
  const endTour = () => { localStorage.setItem(TOUR_KEY, '1'); setTouring(false); go('island'); };

  const go = (key, pre = '') => { setPrefill(pre); setTab(key); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const store = { month, setMonth, summary, profile, refresh, toast, go, prefill, setPrefill, version, startTour };

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Selamat pagi' : hour < 19 ? 'Selamat petang' : 'Selamat malam';

  const screen = {
    island: <Island />, tide: <Tide />, goals: <Goals />, harbor: <Harbor />, insights: <Insights />,
    casefile: <CaseFile />, thinktwice: <ThinkTwice />, me: <Me />,
  }[tab];

  return (
    <Store.Provider value={store}>
      <div className="shell">
        <div className="topbar">
          <div className="brand">
            <div className="brand-logo"><Ico name="island" size={48} /></div>
            <div>
              <h1>{profile?.islandName || 'Func Island'}</h1>
              <small>{greet}{profile?.name ? `, ${profile.name}` : ''} ✨ your money, as a tiny island</small>
            </div>
          </div>
          <div className="month-pill">
            <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">‹</button>
            <span>{monthLabel(month)}</span>
            <button onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">›</button>
          </div>
        </div>

        {backendDown && (
          <div className="glass card mb" style={{ background: '#ffc4b8' }}>
            <b>🛶 Can't reach the island server.</b>
            <div className="small muted">Start the Java backend: <code>powershell -ExecutionPolicy Bypass -File backend/run.ps1</code>, then <button className="btn sm" onClick={refresh}>retry</button></div>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div key={tab}>{summary || backendDown ? screen : <div className="empty"><div className="big">🏝️</div>Sailing to your island...</div>}</motion.div>
        </AnimatePresence>
      </div>

      <nav className="dock">
        {TABS.map((t) => (
          <button key={t.key} data-tour={t.key} className={tab === t.key ? 'on' : ''} onClick={() => go(t.key)}>
            {tab === t.key && <motion.span layoutId="dockbg" className="active-bg" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
            <span className="ic"><Ico name={t.ic} /></span><span className="lb">{t.lb}</span>
          </button>
        ))}
      </nav>

      <Kiki />

      <div className="toasts">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} className={`toast ${t.type}`} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }}>
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {profile && !profile.onboarded && <Onboarding />}
      {touring && profile?.onboarded && <Tour onClose={endTour} />}
    </Store.Provider>
  );
}
