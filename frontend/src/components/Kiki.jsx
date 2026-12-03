import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../store.js';
import { api } from '../api.js';
import ReceiptScanner from './ReceiptScanner.jsx';
import { Ico, iconUrl } from '../art.jsx';

/** Kiki the kitten (team art). While thinking she tilts her head. */
export function KikiFace({ size = 44, mood = 'happy' }) {
  return <img className={`kiki-img ${mood === 'think' ? 'thinking' : ''}`} src={iconUrl('kiki')} alt="Kiki" width={size} height={size} draggable={false} />;
}

const SUGGESTIONS = [
  'I spent RM6.50 on nasi lemak',
  'Got RM600 allowance today',
  'Grab RM12 and boba RM9 yesterday',
  'Save RM30 into my trip goal',
  'Where did my money go?',
  'Should I buy a RM120 keyboard?',
];

export default function Kiki() {
  const { refresh, toast, go, profile } = useStore();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (msgs.length === 0) {
      setMsgs([{ role: 'assistant', content: `Hai${profile?.name ? ' ' + profile.name : ''}! I'm Kiki 🐱 Just tell me what you spent or earned in one sentence and I'll update your island. You can also snap a receipt 📸` }]);
    }
  }, [profile]); // eslint-disable-line

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const send = async (m) => {
    const message = (m ?? text).trim();
    if (!message || busy) return;
    setText('');
    const history = msgs.filter((x) => !x.results).slice(-8).map(({ role, content }) => ({ role, content }));
    setMsgs((x) => [...x, { role: 'user', content: message }]);
    setBusy(true);
    try {
      const r = await api.chat(message, history);
      setMsgs((x) => [...x, { role: 'assistant', content: r.reply, results: r.results }]);
      if (r.results?.some((a) => a.ok)) refresh();
      if (r.navigate) setTimeout(() => go(r.navigate, r.prefill || ''), 700);
    } catch (e) {
      setMsgs((x) => [...x, { role: 'assistant', content: `Alamak, ${e.message}` }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button className="kiki-fab" onClick={() => setOpen(!open)} aria-label="Chat with Kiki">
        <KikiFace size={66} mood={busy ? 'think' : 'happy'} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="glass kiki-panel" initial={{ opacity: 0, y: 30, scale: .92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: .92 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
            <div className="kiki-head">
              <KikiFace size={40} mood={busy ? 'think' : 'happy'} />
              <div style={{ flex: 1 }}><h3>Kiki</h3><div className="tiny bold muted">AI money buddy · powered by ILMU</div></div>
              <button className="icon-btn" onClick={() => setOpen(false)}>✕</button>
            </div>
            <div className="kiki-msgs">
              {msgs.map((m, i) => (
                <motion.div key={i} className={`msg ${m.role === 'user' ? 'user' : 'ai'}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  {m.content}
                  {m.results?.map((a, j) => <div key={j} className={`action-pill ${a.ok ? '' : 'fail'}`}>{a.ok ? '✓ ' : '⚠ '}{a.text}</div>)}
                </motion.div>
              ))}
              {busy && <div className="msg ai typing"><span /><span /><span /></div>}
              <div ref={endRef} />
            </div>
            {msgs.length <= 2 && (
              <div className="suggest">
                {SUGGESTIONS.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}
              </div>
            )}
            <div className="kiki-input">
              <button className="icon-btn" style={{ width: 46, height: 46 }} title="Scan receipt" aria-label="Scan receipt" onClick={() => setScan(true)}><Ico name="camera" size={28} /></button>
              <input className="input" placeholder="e.g. spent RM5 on lunch" value={text} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()} disabled={busy} />
              <button className="btn primary" onClick={() => send()} disabled={busy || !text.trim()}>➤</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {scan && <ReceiptScanner onClose={() => setScan(false)} onDone={(r) => {
        setMsgs((x) => [...x, { role: 'assistant', content: `📸 Scanned ${r.merchant || 'your receipt'}: ${r.recorded.length} item(s) recorded automatically.`,
          results: r.recorded.map((t) => ({ ok: true, text: `${t.emoji} ${t.note} RM${t.amount.toFixed(2)} → ${t.category}` })) }]);
        setOpen(true);
        toast(`📸 ${r.recorded.length} items recorded from receipt`);
      }} />}
    </>
  );
}
