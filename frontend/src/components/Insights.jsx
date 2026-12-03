import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store.js';
import { api, RM, CAT, monthLabel } from '../api.js';
import { Glass, Page, Title, Bar, Loading } from './ui.jsx';
import { Ico, CatIco, iconUrl, catIconName } from '../art.jsx';

function TrendChart({ trend }) {
  const W = 600, H = 220, P = 34;
  const max = Math.max(1, ...trend.flatMap((t) => [t.income, t.spending]));
  const x = (i) => P + (i * (W - P * 2)) / Math.max(1, trend.length - 1);
  const y = (v) => H - P - (v / max) * (H - P * 2);
  const path = (k) => trend.map((t, i) => `${i ? 'L' : 'M'}${x(i)} ${y(t[k])}`).join(' ');
  const area = (k) => `${path(k)} L${x(trend.length - 1)} ${H - P} L${x(0)} ${H - P} Z`;
  const [hov, setHov] = useState(null);
  const colW = (W - P * 2) / Math.max(1, trend.length - 1);
  const h = hov !== null ? trend[hov] : null;
  const tipLeft = hov !== null ? Math.min(85, Math.max(15, (x(hov) / W) * 100)) : 0;
  return (
    <div className="trend-wrap" onMouseLeave={() => setHov(null)}>
    {h && (
      <div className="trend-tip" style={{ left: `${tipLeft}%` }}>
        <div className="tt-m">{monthLabel(h.month)}</div>
        <div className="tt-row"><span style={{ color: '#1f9a68' }}>⛵ Money in</span><span>{RM(h.income)}</span></div>
        <div className="tt-row"><span style={{ color: '#e2573f' }}>🏗️ Spent</span><span>{RM(h.spending)}</span></div>
        {h.saved > 0 && <div className="tt-row"><span style={{ color: '#5a3db5' }}>🫙 Saved</span><span>{RM(h.saved)}</span></div>}
        <div className="tt-row" style={{ borderTop: '1px dashed rgba(45,41,80,.15)', marginTop: 4, paddingTop: 4 }}>
          <span>{h.income - h.spending >= 0 ? '😊 Left over' : '😬 Overspent'}</span>
          <span style={{ color: h.income - h.spending >= 0 ? 'var(--good)' : 'var(--bad)' }}>{RM(Math.abs(h.income - h.spending))}</span>
        </div>
      </div>
    )}
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
      {[0, 0.5, 1].map((f) => <line key={f} x1={P} x2={W - P} y1={y(max * f)} y2={y(max * f)} stroke="rgba(45,41,80,.08)" strokeDasharray="4 6" />)}
      <path d={area('income')} fill="#1f9a68" opacity=".16" /><path d={area('spending')} fill="#e2573f" opacity=".16" />
      <motion.path d={path('income')} fill="none" stroke="#1f9a68" strokeWidth="6" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2 }} />
      <motion.path d={path('spending')} fill="none" stroke="#e2573f" strokeWidth="6" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay: .2 }} />
      {hov !== null && <line x1={x(hov)} x2={x(hov)} y1={P - 10} y2={H - P} stroke="rgba(45,41,80,.25)" strokeWidth="2" strokeDasharray="4 4" />}
      {trend.map((t, i) => (
        <g key={t.month}>
          <circle cx={x(i)} cy={y(t.income)} r={hov === i ? 8 : 5} fill="#fff" stroke="#1f9a68" strokeWidth="3" style={{ transition: 'r .15s' }} />
          <circle cx={x(i)} cy={y(t.spending)} r={hov === i ? 8 : 5} fill="#fff" stroke="#e2573f" strokeWidth="3" style={{ transition: 'r .15s' }} />
          <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="12" fontWeight="800" fill={hov === i ? '#3d2b36' : '#6b525f'}>{monthLabel(t.month).slice(0, 3)}</text>
          {/* invisible hover column so you don't need to hit the tiny dot exactly */}
          <rect x={x(i) - colW / 2} y={0} width={colW} height={H} fill="transparent" style={{ cursor: 'pointer' }}
            onMouseEnter={() => setHov(i)} onClick={() => setHov(i)} />
        </g>
      ))}
    </svg>
    </div>
  );
}

/** Each category is a petal; petal length = share of spending. */
function SpendFlower({ cats, total }) {
  const C = 150, list = cats.filter((c) => c.spent > 0);
  const maxShare = Math.max(0.01, ...list.map((c) => c.share));
  return (
    <svg viewBox="0 0 300 300" style={{ width: '100%', maxWidth: 320, display: 'block', margin: '0 auto' }}>
      {list.map((c, i) => {
        const ang = (i / list.length) * 360;
        const len = 40 + 85 * (c.share / maxShare);
        return (
          <motion.g key={c.name} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.08, type: 'spring' }} style={{ originX: '150px', originY: '150px' }}>
            <g transform={`rotate(${ang} ${C} ${C})`}>
              <ellipse cx={C} cy={C - len / 2 - 18} rx={Math.max(14, 34 - list.length * 2)} ry={len / 2} fill={CAT[c.name].color} opacity=".9" />
              <image href={iconUrl(catIconName(c.name))} x={C - 13} y={C - len - 25} width={26} height={26} transform={`rotate(${-ang} ${C} ${C - len - 12})`} />
            </g>
            <title>{c.name}: {RM(c.spent)} ({Math.round(c.share * 100)}%)</title>
          </motion.g>
        );
      })}
      <circle cx={C} cy={C} r="38" fill="#fff" />
      <text x={C} y={C - 2} textAnchor="middle" fontFamily="Fredoka" fontSize="18" fontWeight="700" fill="#3d2b36">{RM(total, 0)}</text>
      <text x={C} y={C + 16} textAnchor="middle" fontSize="10" fontWeight="800" fill="#6b525f">spent</text>
    </svg>
  );
}

function DailyTide({ stats, budgetTotal, projected }) {
  const W = 600, H = 170, P = 26;
  const days = stats.daily;
  const cum = []; days.reduce((a, d, i) => (cum[i] = a + d), 0);
  const maxCum = Math.max(budgetTotal || 0, projected, cum[cum.length - 1] || 0, 1);
  const maxDay = Math.max(1, ...days);
  const bw = (W - P * 2) / days.length;
  const yC = (v) => H - P - (v / maxCum) * (H - P * 2);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%' }}>
      {days.map((d, i) => (
        <rect key={i} x={P + i * bw + 1} width={bw - 2} y={H - P - (d / maxDay) * 60} height={(d / maxDay) * 60} rx="3"
          fill={i + 1 === stats.peakDay ? '#e2573f' : '#b79bff'} opacity={i < stats.daysElapsed ? 1 : 0.25}><title>Day {i + 1}: {RM(d)}</title></rect>
      ))}
      <path d={cum.slice(0, Math.max(1, stats.daysElapsed)).map((v, i) => `${i ? 'L' : 'M'}${P + i * bw + bw / 2} ${yC(v)}`).join(' ')} fill="none" stroke="#3d2b36" strokeWidth="3" />
      {stats.daysElapsed > 0 && stats.daysElapsed < days.length && (
        <line x1={P + (stats.daysElapsed - 1) * bw + bw / 2} y1={yC(cum[stats.daysElapsed - 1])} x2={W - P} y2={yC(projected)} stroke="#3d2b36" strokeWidth="2" strokeDasharray="6 6" />
      )}
      {budgetTotal > 0 && <><line x1={P} x2={W - P} y1={yC(budgetTotal)} y2={yC(budgetTotal)} stroke="#f06a6a" strokeWidth="2" strokeDasharray="3 5" />
        <text x={W - P} y={yC(budgetTotal) - 6} textAnchor="end" fontSize="11" fontWeight="800" fill="#f06a6a">total budget {RM(budgetTotal, 0)}</text></>}
    </svg>
  );
}

function Personality({ month }) {
  const { toast } = useStore();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [err, setErr] = useState('');

  const load = async (refresh = false) => {
    setLoading(true); setErr('');
    try { setData(await api.personality(month, refresh)); setFlipped(true); }
    catch (e) { setErr(e.message); if (refresh) toast(e.message, 'error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { setData(null); setFlipped(false); setErr(''); }, [month]);

  const p = data?.persona;
  return (
    <div className={`flip ${flipped ? 'flipped' : ''}`}>
      <div className="flip-inner" style={{ minHeight: flipped ? 560 : 320 }}>
        <div className="flip-face glass persona-front" onClick={() => !loading && load(false)}>
          <div>
            <div className="persona-emoji">{loading ? <Ico name="insights" size={90} className="spin-slow" /> : <Ico name="brain" size={90} />}</div>
            <h2>{loading ? 'Reading your spending stars…' : `Reveal your ${monthLabel(month)} spending personality`}</h2>
            <div className="bold muted mt">{err || 'Tap the card. Kiki analyses every ringgit and gives you a creature + tips.'}</div>
          </div>
        </div>
        <div className="flip-face glass card flip-back">
          {p && (
            <>
              <div className="row between">
                <div className="row"><span style={{ fontSize: 60 }}>{p.emoji}</span><div><div className="tiny bold muted">{monthLabel(month)} · you are a</div><h2>{p.name}</h2><div className="small bold muted">{p.tagline}</div></div></div>
                <button className="btn sm" onClick={() => load(true)} disabled={loading}>{loading ? '…' : '↻ Re-read'}</button>
              </div>
              <p className="bold">{data.summary}</p>
              <div className="grid g2" style={{ gap: 12 }}>
                <div><h4>💪 Strengths</h4>{data.strengths.map((s, i) => <div key={i} className="small">• {s}</div>)}</div>
                <div><h4>👀 Watch out</h4>{data.watchouts.map((s, i) => <div key={i} className="small">• {s}</div>)}</div>
              </div>
              <h4 className="mt">✨ Personalised suggestions</h4>
              {data.suggestions.map((s, i) => <div key={i} className="small bold" style={{ background: 'var(--well)', boxShadow: 'var(--sh-well)', padding: '8px 12px', borderRadius: 12, marginTop: 6 }}>{i + 1}. {s}</div>)}
              <div className="mt" style={{ background: '#ffd467', boxShadow: 'var(--sh-btn)', padding: 12, borderRadius: 16 }}>
                <b>🏆 7-day challenge:</b> <span className="small bold">{data.challenge}</span>
                {data.nextMonthTarget > 0 && <div className="tiny bold muted" style={{ marginTop: 4 }}>Next month target: spend under {RM(data.nextMonthTarget, 0)}</div>}
              </div>
              <h4 className="mt">Creature match</h4>
              {[...data.scores].sort((a, b) => b.score - a.score).map((s) => (
                <div key={s.name} className="row small bold" style={{ marginTop: 4 }}>
                  <span style={{ width: 160 }}>{s.emoji} {s.name}</span><div style={{ flex: 1 }}><Bar value={s.score} color="#9b7be8" /></div>
                </div>
              ))}
              {!data.ai && <div className="tiny muted mt">AI unavailable, showing built-in tips. ({data.aiError})</div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Insights() {
  const { summary, month, go } = useStore();
  const s = summary.stats;
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const maxWd = Math.max(1, ...s.weekday);
  const prev = summary.trend[summary.trend.length - 2];
  const change = prev && prev.spending > 0 ? (s.spending - prev.spending) / prev.spending : 0;

  return (
    <Page>
      <Title icon="insights" title="Insights" tag={monthLabel(month)} right={<button className="btn primary" onClick={() => go('casefile')}>🕵️ Open investigation</button>} />
      <div className="grid g4 mb">
        <Glass className="stat"><div className="label">💸 Spent</div><div className="value">{RM(s.spending)}</div>
          <div className={`tiny bold ${change > 0 ? '' : ''}`} style={{ color: change > 0 ? 'var(--bad)' : 'var(--good)' }}>{prev ? `${change > 0 ? '▲' : '▼'} ${Math.abs(Math.round(change * 100))}% vs last month` : ''}</div></Glass>
        <Glass className="stat"><div className="label">🐷 Savings rate</div><div className="value">{Math.round(s.savingsRate * 100)}%</div><div className="tiny muted bold">of income kept</div></Glass>
        <Glass className="stat"><div className="label"><Ico name="fire" /> Burn rate</div><div className="value">{RM(s.burnPerDay)}</div><div className="tiny muted bold">day-to-day · projected {RM(summary.projected ?? s.projected, 0)}</div></Glass>
        <Glass className="stat"><div className="label">🪙 Small buys</div><div className="value">{s.smallCount}/{s.spendCount}</div><div className="tiny muted bold">under RM15 (the sneaky ones)</div></Glass>
      </div>

      <div className="grid g2 mb">
        <Personality month={month} />
        <Glass className="card">
          <h3>🌸 Spending flower</h3>
          <div className="tiny muted bold">each petal is a category, longer = more money</div>
          {s.spending > 0 ? <SpendFlower cats={s.categories} total={s.spending} /> : <div className="empty">No spending yet.</div>}
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            {s.categories.filter((c) => c.spent > 0).map((c) => <span key={c.name} className="badge" style={{ background: CAT[c.name].color + '55' }}><CatIco cat={c.name} fallback={CAT[c.name].emoji} /> {c.name} {Math.round(c.share * 100)}%</span>)}
          </div>
        </Glass>
      </div>

      <div className="grid g2 mb">
        <Glass className="card"><h3><Ico name="chart" /> 6-month tide</h3><div className="tiny bold muted"><span style={{ color: '#1f9a68' }}>● income</span> &nbsp; <span style={{ color: '#e2573f' }}>● spending</span></div><TrendChart trend={summary.trend} /></Glass>
        <Glass className="card"><h3><Ico name="tide" /> Daily tide & projection</h3><div className="tiny bold muted">bars = daily spend (red = peak day {s.peakDay}) · line = running total · dashed = where you're heading</div><DailyTide stats={s} budgetTotal={summary.budgetTotal} projected={summary.projected ?? s.projected} /></Glass>
      </div>

      <div className="grid g3">
        <Glass className="card">
          <h3 className="mb">📅 Weekday rhythm</h3>
          <div className="row between" style={{ alignItems: 'flex-end', height: 130 }}>
            {s.weekday.map((v, i) => (
              <div key={i} className="center" style={{ flex: 1 }}>
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * .05 }}
                  style={{ width: 14 + 30 * (v / maxWd), height: 14 + 30 * (v / maxWd), borderRadius: '50%', margin: '0 auto', background: i >= 5 ? '#ff9fd0' : '#b8a6ff' }} title={RM(v)} />
                <div className="tiny bold muted" style={{ marginTop: 6 }}>{wd[i]}</div>
                <div className="tiny bold">{RM(v, 0)}</div>
              </div>
            ))}
          </div>
          <div className="small bold muted mt">Weekends = {Math.round(s.weekendShare * 100)}% of spending</div>
        </Glass>
        <Glass className="card">
          <h3 className="mb">📏 Budgets</h3>
          {s.categories.filter((c) => c.budget > 0 || c.spent > 0).map((c) => (
            <div key={c.name} style={{ marginBottom: 10 }}>
              <div className="row between small bold"><span><CatIco cat={c.name} fallback={CAT[c.name].emoji} /> {c.name}</span><span>{RM(c.spent, 0)}{c.budget > 0 ? ` / ${RM(c.budget, 0)}` : ''}</span></div>
              <Bar value={c.budget > 0 ? c.spent / c.budget : 0} color={c.budget > 0 && c.spent > c.budget ? 'var(--bad)' : c.budget > 0 && c.spent > .8 * c.budget ? 'var(--warn)' : 'var(--good)'} />
            </div>
          ))}
          <div className="tiny muted bold">Set budgets by tapping buildings on the Island 🏝️</div>
        </Glass>
        <Glass className="card">
          <h3 className="mb">🧾 Where it repeats</h3>
          {s.topNotes.map((n, i) => (
            <div key={i} className="row between small" style={{ padding: '6px 0', borderBottom: '1px dashed rgba(45,41,80,.1)' }}>
              <span className="bold" style={{ textTransform: 'capitalize' }}>{n.note}</span><span><span className="badge lav">{n.count}×</span> <b>{RM(n.total)}</b></span>
            </div>
          ))}
          {s.topNotes.length === 0 && <div className="muted">Nothing yet.</div>}
        </Glass>
      </div>
    </Page>
  );
}
