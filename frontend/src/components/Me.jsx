import React, { useEffect, useState } from 'react';
import { useStore } from '../store.js';
import { api, RM, monthLabel } from '../api.js';
import { Glass, Page, Title, Loading } from './ui.jsx';
import { Ico } from '../art.jsx';

const MBTIS = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];

const QUIZ = [
  { q: 'You just got your allowance / PTPTN. First thing you do?', a: ['Move some into savings right away', 'Treat myself, I deserve it', 'Pay what I owe friends and bills', "Nothing, I'll figure it out"] },
  { q: 'Your friends plan a RM80 weekend trip. You…', a: ['Go! Memories > money', 'Check my budget first', 'Suggest a cheaper plan', 'Make an excuse and stay home'] },
  { q: 'An 11.11 sale notification pops up.', a: ['Open it instantly', 'Check only my wishlist', 'Ignore it', 'Add to cart, never check out'] },
  { q: 'How do you feel checking your bank balance?', a: ['Calm, I know roughly what it is', 'Anxious, I avoid it', 'Curious, I check it daily', 'Surprised every time'] },
  { q: 'What does money mean to you most?', a: ['Security and peace of mind', 'Freedom and experiences', 'Helping family and friends', 'Status and nice things'] },
  { q: 'Your spending style in one word?', a: ['Planner', 'Spontaneous', 'Generous', 'Bargain hunter'] },
];

export default function Me() {
  const { profile, refresh, toast, month, startTour } = useStore();
  const [form, setForm] = useState(profile || {});
  const [quizIdx, setQuizIdx] = useState(-1);
  const [answers, setAnswers] = useState([]);
  const [quizRes, setQuizRes] = useState(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [vibe, setVibe] = useState(null);
  const [vibeLoading, setVibeLoading] = useState(false);

  useEffect(() => { if (profile) setForm(profile); }, [profile]);

  const save = async (patch) => {
    try {
      await api.saveProfile(patch || { name: form.name, university: form.university, monthlyIncome: Number(form.monthlyIncome) || 0, hourlyWage: Number(form.hourlyWage) || 8, islandName: form.islandName });
      toast('🦦 Profile saved');
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };

  const answer = async (a) => {
    const next = [...answers, { q: QUIZ[quizIdx].q, a }];
    setAnswers(next);
    if (quizIdx + 1 < QUIZ.length) { setQuizIdx(quizIdx + 1); return; }
    setQuizIdx(-1); setQuizLoading(true);
    try { setQuizRes(await api.moneyQuiz(next)); refresh(); }
    catch (e) { toast(e.message, 'error'); } finally { setQuizLoading(false); }
  };

  const runVibe = async () => {
    setVibeLoading(true);
    try { setVibe(await api.vibeCheck(month)); } catch (e) { toast(e.message, 'error'); } finally { setVibeLoading(false); }
  };

  const demo = async () => {
    if (!window.confirm('Load demo data? This replaces all your current transactions, goals, budgets and subscriptions.')) return;
    try { await api.seedDemo(); toast('🏝️ Demo island loaded'); refresh(); } catch (e) { toast(e.message, 'error'); }
  };
  const reset = async () => {
    if (!window.confirm('Delete ALL data and start a brand new island? This cannot be undone.')) return;
    try { await api.reset(); toast('🌱 Fresh island'); refresh(); } catch (e) { toast(e.message, 'error'); }
  };

  if (!profile) return null;
  const verdictColor = { aligned: 'good', off: 'bad', neutral: 'lav' };

  return (
    <Page>
      <Title icon="me" title="Me" tag="profile, personality & vibe check" />
      <div className="grid g3" style={{ alignItems: 'start' }}>
        <Glass className="card">
          <h3 className="mb"><Ico name="profile" /> Profile</h3>
          <label className="field">Name<input className="input" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field">University / school<input className="input" value={form.university || ''} onChange={(e) => setForm({ ...form, university: e.target.value })} /></label>
          <label className="field">Expected monthly income (RM)<input className="input" type="number" value={form.monthlyIncome ?? ''} onChange={(e) => setForm({ ...form, monthlyIncome: e.target.value })} /></label>
          <label className="field">Part-time hourly wage (RM)<input className="input" type="number" value={form.hourlyWage ?? ''} onChange={(e) => setForm({ ...form, hourlyWage: e.target.value })} /></label>
          <label className="field">Island name<input className="input" value={form.islandName || ''} onChange={(e) => setForm({ ...form, islandName: e.target.value })} /></label>
          <button className="btn primary" onClick={() => save()}>Save profile</button>
          <hr style={{ border: 0, borderTop: '1px dashed rgba(45,41,80,.15)', margin: '18px 0' }} />
          <div className="row wrap"><button className="btn sm" onClick={demo}>🏝️ Load demo data</button><button className="btn sm danger" onClick={reset}>🌱 Reset everything</button><button className="btn sm" onClick={startTour}>🧭 Replay tour</button></div>
          <div className="tiny muted mt">All data is saved as text files in backend/data.</div>
        </Glass>

        <Glass className="card">
          <h3><Ico name="puzzle" /> Your MBTI</h3>
          <div className="small muted bold mb">Kiki uses it to judge whether each expense fits who you are.</div>
          <div className="mbti-grid">
            {MBTIS.map((m) => <button key={m} className={profile.mbti === m ? 'on' : ''} onClick={() => save({ mbti: m })}>{m}</button>)}
          </div>
          {profile.mbti && <button className="btn ghost sm mt" onClick={() => save({ mbti: '' })}>Clear</button>}

          <h3 className="mt" style={{ marginTop: 22 }}><Ico name="love" /> Money personality quiz</h3>
          {profile.moneyType && quizIdx < 0 && !quizRes && (
            <div className="mt" style={{ background: 'var(--well)', boxShadow: 'var(--sh-well)', padding: 12, borderRadius: 16 }}>
              <b style={{ fontSize: 18 }}>{profile.moneyType}</b><div className="small">{profile.moneyTypeDesc}</div>
            </div>
          )}
          {quizIdx >= 0 ? (
            <div className="mt">
              <div className="tiny bold muted">Question {quizIdx + 1} / {QUIZ.length}</div>
              <h4 className="mb" style={{ marginTop: 4 }}>{QUIZ[quizIdx].q}</h4>
              {QUIZ[quizIdx].a.map((a) => <button key={a} className="quiz-opt" onClick={() => answer(a)}>{a}</button>)}
            </div>
          ) : quizLoading ? <Loading text="Finding your money creature…" /> : (
            <button className="btn mint mt" onClick={() => { setAnswers([]); setQuizRes(null); setQuizIdx(0); }}>{profile.moneyType ? 'Retake quiz' : 'Take the 6-question quiz'}</button>
          )}
          {quizRes && (
            <div className="mt" style={{ background: '#dccfff', boxShadow: 'var(--sh-btn)', padding: 14, borderRadius: 18 }}>
              <div style={{ fontSize: 50 }}>{quizRes.emoji}</div>
              <h3>{quizRes.type}</h3>
              <p className="small bold">{quizRes.description}</p>
              {quizRes.values.length > 0 && <div className="small"><b>Values:</b> {quizRes.values.join(', ')}</div>}
              {quizRes.strengths.length > 0 && <div className="small"><b>Strengths:</b> {quizRes.strengths.join(', ')}</div>}
              {quizRes.watchouts.length > 0 && <div className="small"><b>Watch out:</b> {quizRes.watchouts.join(', ')}</div>}
              {quizRes.budgetStyle && <div className="small mt"><b>Budget style for you:</b> {quizRes.budgetStyle}</div>}
            </div>
          )}
        </Glass>

        <Glass className="card">
          <h3><Ico name="search" /> Personality vibe check</h3>
          <div className="small muted bold mb">Does each expense in {monthLabel(month)} fit your {profile.mbti || 'MBTI'} / money personality?</div>
          {vibeLoading ? <Loading text="Checking every expense…" /> : (
            <button className="btn primary" onClick={runVibe} disabled={!profile.mbti && !profile.moneyType}>Run vibe check</button>
          )}
          {!profile.mbti && !profile.moneyType && <div className="tiny muted mt">Pick your MBTI or take the quiz first.</div>}
          {vibe && (
            <div className="mt">
              <div className="row"><div className="fredoka" style={{ fontSize: 40 }}>{Math.round(vibe.fitScore)}%</div><div className="small bold">{vibe.summary}</div></div>
              <div style={{ maxHeight: 420, overflowY: 'auto', marginTop: 10 }}>
                {vibe.items.map((it) => (
                  <div key={it.id} className="tx" style={{ alignItems: 'flex-start' }}>
                    <div className="em" style={{ background: 'var(--well)' }}>{it.emoji}</div>
                    <div className="info">
                      <b>{it.note || it.category} <span className="muted">· {RM(it.amount)}</span></b>
                      <span className={`badge ${verdictColor[it.verdict] || 'lav'}`}>{it.verdict === 'aligned' ? '✓ on-vibe' : it.verdict === 'off' ? '✗ off-vibe' : '~ neutral'}</span>
                      <div className="tiny bold muted" style={{ marginTop: 3 }}>{it.reason}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Glass>
      </div>
    </Page>
  );
}
