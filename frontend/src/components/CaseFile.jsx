import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store.js';
import { api, RM, CAT, monthLabel } from '../api.js';
import { Glass, Page, Title } from './ui.jsx';
import { CatIco } from '../art.jsx';

const STEPS = ['Dusting for fingerprints on your receipts…', 'Interrogating the Shopee cart…', 'Following the money trail…', 'Cross-checking with your budgets…', 'Typing up the official report…'];
const QUESTIONS = ['Where did my money go?', 'Why am I always broke by week 3?', 'What are my sneaky money leaks?', 'Am I spending more than last month?'];

export default function CaseFile() {
  const { month, toast, profile } = useStore();
  const [question, setQuestion] = useState(QUESTIONS[0]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);

  const run = async (q) => {
    setLoading(true); setReport(null); setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 3500);
    try { setReport(await api.investigate(month, q || question)); }
    catch (e) { toast(e.message, 'error'); }
    finally { clearInterval(timer); setLoading(false); }
  };

  const r = report;
  return (
    <Page>
      <Title icon="casefile" title="Financial Investigation" tag="a real report, built from your real numbers" />
      <Glass className="card mb no-print">
        <div className="row wrap">
          <input className="input" style={{ flex: 1, minWidth: 240 }} value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} />
          <button className="btn primary" onClick={() => run()} disabled={loading}>🔍 Open investigation</button>
        </div>
        <div className="row wrap mt">{QUESTIONS.map((q) => <button key={q} className="chip" onClick={() => { setQuestion(q); run(q); }}>{q}</button>)}</div>
      </Glass>

      {loading && (
        <Glass className="card center" style={{ padding: 50 }}>
          <div className="magnifier">🔍</div>
          <h3 className="mt">{STEPS[step]}</h3>
          <div className="muted bold small">Detective Kiki is on the case for {monthLabel(month)}. This takes ~20 seconds.</div>
        </Glass>
      )}

      {!loading && !r && (
        <Glass className="empty"><div className="big">🗂️</div><b>No open cases.</b><div>Ask a question above and Kiki will investigate {monthLabel(month)}.</div></Glass>
      )}

      {r && (
        <motion.div className="dossier" initial={{ opacity: 0, y: 30, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} style={{ marginTop: 30 }}>
          <div className="stamp">CASE CLOSED</div>
          <div className="typed small">CASE NO. {r.caseNo} · {monthLabel(r.month)} · Subject: {profile?.name || 'Student'}</div>
          <h2 style={{ fontSize: 28, margin: '8px 0', maxWidth: '80%' }}>{r.caseTitle}</h2>
          <div className="typed" style={{ fontSize: 13 }}>Inquiry: "{r.question}"</div>

          <div className="grid g4 mt" style={{ gap: 10 }}>
            {[['Income', r.stats.income], ['Spent', r.stats.spending], ['Saved', r.stats.savingsMoved], ['Last month spent', r.prevSpending]].map(([k, v]) => (
              <div key={k} className="dossier-fact">
                <div className="typed tiny">{k.toUpperCase()}</div><div className="fredoka" style={{ fontSize: 20 }}>{RM(v)}</div>
              </div>
            ))}
          </div>

          <h3 className="mt" style={{ marginTop: 22 }}>§1 VERDICT</h3>
          <p style={{ fontSize: 17, fontWeight: 800 }}>{r.verdict}</p>
          <p>{r.summary}</p>

          <h3 className="mt">§2 PRIME SUSPECTS</h3>
          {r.suspects.map((s, i) => {
            const cat = Object.keys(CAT).find((c) => s.name.toLowerCase().includes(c.toLowerCase()));
            return (
              <div key={i} className={`suspect ${s.severity}`}>
                <div className="polaroid" style={{ transform: `rotate(${i % 2 ? 3 : -4}deg)` }}>{cat ? <CatIco cat={cat} fallback={CAT[cat].emoji} size={46} /> : '🕶️'}</div>
                <div style={{ flex: 1 }}>
                  <div className="row between"><b style={{ fontSize: 16 }}>{s.name}</b><span className="fredoka" style={{ fontSize: 18 }}>{RM(s.amount)}</span></div>
                  <span className={`badge ${s.severity === 'high' ? 'bad' : s.severity === 'medium' ? 'warn' : 'good'}`}>{s.severity} risk</span>
                  <div className="small" style={{ marginTop: 6 }}>{s.evidence}</div>
                </div>
              </div>
            );
          })}

          {r.leaks.length > 0 && (<>
            <h3 className="mt">§3 MONEY LEAKS FOUND</h3>
            {r.leaks.map((l, i) => (
              <div key={i} className="row between" style={{ padding: '8px 0', borderBottom: '1px dashed #b08d57', alignItems: 'flex-start' }}>
                <div><b>💧 {l.what}</b><div className="small">Fix: {l.fix}</div></div><b>{RM(l.monthlyCost)}/mo</b>
              </div>
            ))}
          </>)}

          {r.timeline.length > 0 && (<>
            <h3 className="mt">§4 TIMELINE OF EVENTS</h3>
            <div className="timeline">{r.timeline.map((t, i) => <div key={i}><b className="typed">{t.when}</b><div className="small">{t.what}</div></div>)}</div>
          </>)}

          <h3 className="mt">§5 RECOMMENDED ACTIONS</h3>
          <ol>{r.recommendations.map((x, i) => <li key={i} style={{ marginBottom: 6, fontWeight: 700 }}>{x}</li>)}</ol>
          {r.savingPotential > 0 && <div className="fredoka" style={{ fontSize: 22, color: '#1d7a55' }}>Potential savings: {RM(r.savingPotential)} / month</div>}

          <div className="row between mt" style={{ marginTop: 26 }}>
            <div className="typed tiny">Investigating officer: Det. Kiki 🐱 (ILMU AI) · Figures computed from your records</div>
            <button className="btn sm no-print" onClick={() => window.print()}>🖨️ Print / Save PDF</button>
          </div>
        </motion.div>
      )}
    </Page>
  );
}
