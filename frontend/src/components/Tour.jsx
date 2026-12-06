import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../store.js';
import { KikiFace } from './Kiki.jsx';

// First-visit guided tour: dims the page, spotlights one part at a time and explains it in a small card.
// Each step names the screen it lives on (the tour switches there) and the CSS selectors to highlight.
const STEPS = [
  {
    title: 'Selamat datang! 👋',
    body: "I'm Kiki. Let me show you around your money island. It takes about a minute, and you can skip anytime.",
  },
  {
    tab: 'island', targets: ['.spend-left'],
    title: '💵 Money left this month',
    body: 'The big number is what you can still spend this month: your income, minus spending, plus anything left over from last month.',
  },
  {
    tab: 'island', targets: ['.island-wrap'],
    title: '🏝️ Your island = your money',
    body: 'Buildings grow as you spend in each category. Ships are income, the lighthouse shows your savings and boats are subscriptions. Tap a building to set a budget.',
  },
  {
    tab: 'island', targets: ['.weather-chip'],
    title: '☀️ The weather is your money health',
    body: 'Sunny means you are on track. Clouds, rain or a storm warn you early that you may run out before the month ends.',
  },
  {
    tab: 'island', targets: ['.month-pill'],
    title: '📅 Switch months',
    body: 'Look back at past months or plan ahead. Money you did not use carries over into the next month automatically.',
  },
  {
    tab: 'tide', targets: ['.coin-drop'],
    title: '🌊 Tide Log: add income and spending',
    body: 'Pick Spend or Earn, type the amount, choose a category and save. Use "Scan receipt" at the top to add a whole receipt from a photo.',
  },
  {
    targets: ['.kiki-fab'],
    title: '🐱 Or just tell Kiki',
    body: 'Chat with me like a friend: "nasi lemak RM6.50 and grab RM9". I record both for you, and you can ask me anything about your money.',
  },
  {
    targets: ['[data-tour="goals"]', '[data-tour="harbor"]'],
    title: '🫙 Jars and ⚓ Harbor',
    body: 'Jars are savings goals that fill up as you save. Harbor keeps your subscriptions (Netflix, Spotify…) and records them every month by itself.',
  },
  {
    targets: ['[data-tour="insights"]', '[data-tour="casefile"]', '[data-tour="thinktwice"]'],
    title: '🔮 Understand and control spending',
    body: 'Insights shows trends and your spending personality. Case File explains where your money went. Think Twice checks a purchase before you buy it.',
  },
  {
    targets: ['[data-tour="me"]'],
    title: "🦦 That's it, have fun!",
    body: 'Me has your profile, money quiz and reset. You can replay this tour there anytime. Start by adding your first income or spending!',
  },
];

const PAD = 10;      // space around the highlighted part
const CARD_W = 340;
const CARD_H = 230;  // rough card height, used to decide whether it fits above or below

// the part of an element you can actually see: cut by any scrolling box around it (e.g. the dock on phones) and the window
function visibleRect(el) {
  const b = el.getBoundingClientRect();
  let r = { top: b.top, left: b.left, right: b.right, bottom: b.bottom };
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
    const c = p.getBoundingClientRect();
    r = { top: Math.max(r.top, c.top), left: Math.max(r.left, c.left), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) };
  }
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  r = { top: Math.max(r.top, 0), left: Math.max(r.left, 0), right: Math.min(r.right, vw), bottom: Math.min(r.bottom, vh) };
  return r.right - r.left > 4 && r.bottom - r.top > 4 ? r : null;
}

function rectOf(selectors) {
  let r = null;
  for (const sel of selectors || []) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const b = visibleRect(el);
    if (!b) continue;
    r = r
      ? { top: Math.min(r.top, b.top), left: Math.min(r.left, b.left), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) }
      : { top: b.top, left: b.left, right: b.right, bottom: b.bottom };
  }
  return r;
}

export default function Tour({ onClose }) {
  const { go } = useStore();
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  // move to the step's screen, then scroll its part into view
  useEffect(() => {
    if (step.tab) go(step.tab);
    const t = setTimeout(() => {
      const el = step.targets && document.querySelector(step.targets[0]);
      if (!el) return;
      if (el.closest('.dock')) {
        // phones: the dock scrolls sideways, so bring the highlighted buttons into it (the dock itself never moves)
        const dock = el.closest('.dock');
        dock.scrollTo({ left: Math.max(0, el.offsetLeft - 8), behavior: 'smooth' });
      } else {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 380);
    return () => clearTimeout(t);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the spotlight on the part while the page animates, scrolls or resizes
  useLayoutEffect(() => {
    const update = () => setRect(rectOf(step.targets));
    update();
    const timer = setInterval(update, 120);
    window.addEventListener('resize', update);
    return () => { clearInterval(timer); window.removeEventListener('resize', update); };
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = useCallback(() => (last ? onClose() : setI((n) => n + 1)), [last, onClose]);
  const back = useCallback(() => setI((n) => Math.max(0, n - 1)), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') next(); // Enter already presses the focused Next button
      else if (e.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, back, onClose]);

  const vw = document.documentElement.clientWidth; // visible width, without the scrollbar
  const vh = document.documentElement.clientHeight;
  const hole = rect && {
    top: rect.top - PAD, left: rect.left - PAD,
    width: rect.right - rect.left + PAD * 2, height: rect.bottom - rect.top + PAD * 2,
  };

  // card goes below the part if there is room, else above, else floats near the bottom
  const cardW = Math.min(CARD_W, vw - 24);
  let cardPos;
  if (!hole) {
    cardPos = { top: Math.max(16, vh / 2 - CARD_H / 2), left: (vw - cardW) / 2 };
  } else {
    const centerX = hole.left + hole.width / 2;
    const left = Math.min(Math.max(12, centerX - cardW / 2), vw - cardW - 12);
    if (vh - (hole.top + hole.height) >= CARD_H + 16) cardPos = { top: hole.top + hole.height + 14, left };
    else if (hole.top >= CARD_H + 16) cardPos = { bottom: vh - hole.top + 14, left };
    else cardPos = { top: Math.max(16, vh - CARD_H - 130), left: (vw - cardW) / 2 };
  }

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="App tour">
      {/* catches clicks so the page underneath is not changed during the tour */}
      <div className="tour-block" onClick={(e) => e.stopPropagation()} />
      {hole
        ? <div className="tour-hole" style={hole} />
        : <div className="tour-dim" />}

      <AnimatePresence mode="wait">
        <motion.div key={i} className="glass tour-card" style={{ ...cardPos, width: cardW }}
          initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}>
          <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
            {i === 0 && <KikiFace size={58} />}
            <div style={{ flex: 1 }}>
              <div className="tiny bold muted">STEP {i + 1} OF {STEPS.length}</div>
              <h3 style={{ margin: '4px 0 6px' }}>{step.title}</h3>
              <p className="small" style={{ margin: 0 }}>{step.body}</p>
            </div>
          </div>
          <div className="tour-dots">
            {STEPS.map((_, n) => <i key={n} className={n === i ? 'on' : n < i ? 'done' : ''} />)}
          </div>
          <div className="tour-actions">
            {last ? <span /> : <button className="btn sm ghost" onClick={onClose}>Skip tour</button>}
            <div className="row" style={{ gap: 8 }}>
              {i > 0 && <button className="btn sm" onClick={back}>Back</button>}
              <button className="btn sm primary" onClick={next} autoFocus>{last ? "Let's go! 🚀" : i === 0 ? 'Show me' : 'Next'}</button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
