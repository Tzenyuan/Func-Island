import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, animate } from 'framer-motion';
import { useStore } from '../store.js';
import { api, RM, CAT, INCOME_EMOJI, thisMonth, shiftMonth } from '../api.js';
import { Glass, Page, Bar } from './ui.jsx';
import { brandIcon } from '../brandIcons.js';
import { Ico, CatIco, iconUrl, catIconName } from '../art.jsx';

// Plots on the island in three rows, back row first. Each row has a height cap so a building never reaches
// up into the row behind it, and plots in a row are spaced so neighbours never touch.
const ROWS = [
  { y: 365, xs: [495, 335, 655], maxH: 122 },
  { y: 455, xs: [495, 322, 668], maxH: 72 },
  { y: 545, xs: [495, 335, 655], maxH: 72 },
];
const PLOTS = ROWS.flatMap((r) => r.xs.map((x) => ({ x, y: r.y, maxH: r.maxH })));
const MAX_W = 146;

// Cartoon art made in Canva (frontend/public/art). Width/height ratio of each sprite.
const ART_RATIO = {
  Food: 341 / 335, Transport: 263 / 357, Shopping: 342 / 326, Entertainment: 320 / 317, Bills: 311 / 350,
  Education: 342 / 344, Health: 309 / 329, Subscriptions: 335 / 316, Others: 310 / 350,
};

const SKY = {
  sunny: '#9adcf5', cloudy: '#bccfe0', rainy: '#97abc4', stormy: '#6d7899',
};
const WEATHER_TEXT = {
  sunny: ['☀️', 'Sunny island', 'Spending is on track. The island is thriving!'],
  cloudy: ['⛅', 'A bit cloudy', 'Spending is creeping up. Keep an eye on it.'],
  rainy: ['🌧️', 'Rainy days', 'You are on pace to overspend this month.'],
  stormy: ['⛈️', 'Storm warning', 'Spending is way above income. Batten down the hatches!'],
};

/** Building width: bigger spending = bigger building, but never larger than its plot allows. */
export const buildingWidth = (spent, maxSpent) => (spent > 0 ? 64 + 82 * Math.sqrt(spent / maxSpent) : 0);
const SIZE_NAMES = ['Empty plot', 'Tiny hut', 'Small shop', 'Medium building', 'Big building', 'Mega tower'];
export const sizeName = (spent, maxSpent) => (spent <= 0 ? SIZE_NAMES[0] : SIZE_NAMES[Math.min(5, 1 + Math.floor((spent / maxSpent) * 4.999))]);

/** Where each category stands: the biggest spender gets the back-centre plot, then the rest of the back row,
 *  the middle row and the front row. Categories with no spending take the leftover plots as flat empty lots. */
function layoutIsland(cats, maxSpent) {
  const order = [...cats].sort((a, b) => b.spent - a.spent);
  const map = {};
  order.forEach((c, i) => {
    const p = PLOTS[i];
    const w = Math.min(buildingWidth(c.spent, maxSpent), MAX_W, p.maxH / ART_RATIO[c.name]);
    map[c.name] = { x: p.x, y: p.y, w, order: i };
  });
  return map;
}

/** An empty lot: flat ground and a little signpost, so it never covers anything. */
function EmptyPlot({ cat, x, y, onClick, selected, dim }) {
  return (
    <g className={`building plot ${selected ? 'selected' : ''}`} onClick={onClick} style={{ opacity: dim ? 0.45 : 1, transition: 'opacity .25s' }}
      role="button" aria-label={`${cat} plot, nothing spent`}>
      <title>{cat}: nothing spent yet</title>
      {selected && <ellipse className="sel-ring" cx={x} cy={y - 5} rx={38} ry={12} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="8 6" />}
      <ellipse cx={x} cy={y - 4} rx={30} ry={10} fill="#b98f5e" opacity=".5" />
      <ellipse cx={x} cy={y - 6} rx={26} ry={8} fill="#dcbd8f" opacity=".75" />
      <rect x={x - 1.5} y={y - 32} width={3} height={27} rx={1.5} fill="#8b6640" />
      <rect x={x - 15} y={y - 43} width={30} height={23} rx={7} fill="#c9ad84" />
      <rect x={x - 15} y={y - 45} width={30} height={23} rx={7} fill="#fff6e8" />
      <image href={iconUrl(catIconName(cat))} x={x - 9} y={y - 43} width={18} height={18} style={{ filter: 'grayscale(1)', opacity: 0.75 }} />
      <rect x={x - 34} y={y - 50} width={68} height={58} fill="transparent" />
    </g>
  );
}

function Building({ cat, x, y, w, spent, budget, night, onClick, index, selected, dim }) {
  if (spent <= 0) return <EmptyPlot cat={cat} x={x} y={y} onClick={onClick} selected={selected} dim={dim} />;
  const h = w * ART_RATIO[cat];
  const left = x - w / 2;
  const top = y - h;
  const ratio = budget > 0 ? spent / budget : 0;
  const status = budget <= 0 ? 'none' : ratio > 1 ? 'over' : ratio > 0.8 ? 'near' : 'ok';
  const empty = spent <= 0;
  return (
    <g className={`building ${selected ? 'selected' : ''}`} onClick={onClick} style={{ opacity: dim ? 0.45 : 1, transition: 'opacity .25s' }}
      role="button" aria-label={`${cat} building`}>
      {selected && <ellipse className="sel-ring" cx={x} cy={y - 2} rx={w * 0.6} ry={w * 0.15} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="8 6" />}
      <ellipse cx={x} cy={y - 2} rx={w * 0.46} ry={w * 0.09} fill="rgba(40,70,40,.22)" />
      {/* invisible hit box so the whole building area is tappable, not just the painted pixels */}
      <rect x={left} y={top} width={w} height={h} fill="transparent" />
      <g className="grow" style={{ animationDelay: `${index * 0.07}s` }}>
        <image href={`/art/${cat}.png`} x={left} y={top} width={w} height={h} preserveAspectRatio="xMidYMax meet"
          style={{ filter: empty ? 'grayscale(1) opacity(.45)' : night ? 'brightness(.78) saturate(.9)' : 'none' }} />
        {status === 'over' && [0, 1, 2].map((i) => (
          <circle key={i} className="smoke" cx={left + w - 14} cy={top + 10} r={7} fill="rgba(110,110,130,.6)" style={{ animationDelay: `${i * 0.8}s` }} />
        ))}
        {status === 'ok' && !empty && <text className="sparkle" x={left + w - 10} y={top + 16} fontSize={14}>✨</text>}
        {night && !empty && <circle cx={x} cy={y - h * 0.4} r={w * 0.35} fill="#ffe58a" opacity=".12" className="sparkle" />}
      </g>
    </g>
  );
}

function Boat({ x, y, size, label, emoji, delay, k = 1 }) {
  const s = size;
  return (
    <g className="boat" style={{ animationDelay: `${delay}s` }}>
      <image href={iconUrl('ship')} x={x - 40 * s} y={y - 56 * s} width={80 * s} height={80 * s} />
      <circle cx={x + 30 * s} cy={y - 41 * s} r={13} fill="#d3b590" /><circle cx={x + 30 * s} cy={y - 44 * s} r={13} fill="#fff6e8" />
      <text x={x + 30 * s} y={y - 39.5 * s} fontSize={13} textAnchor="middle">{emoji}</text>
      <text x={x} y={y + 26 * s} textAnchor="middle" fontSize={11 * k} fontWeight={800} fill="#fff" fontFamily="Nunito"
        style={{ paintOrder: 'stroke', stroke: 'rgba(30,60,110,.55)', strokeWidth: 3 }}>{label}</text>
    </g>
  );
}

/** True on phone-width screens. There the map is drawn wider (swipe sideways) with bigger labels. */
function useNarrow() {
  const q = '(max-width: 720px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return narrow;
}

/** Number that rolls up to its value. */
function CountUp({ value }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const ctrl = animate(from.current, value, { duration: 1.1, ease: 'easeOut', onUpdate: (v) => { from.current = v; setShown(v); } });
    return () => ctrl.stop();
  }, [value]);
  return <>{RM(shown)}</>;
}

/** The one money card: what is left in the month on screen (that month's income − spending − money put in jars). */
function SpendLeft({ stats, month, weather, carryIn = 0, carryOut, onReset }) {
  const mName = (m) => new Date(`${m}-01T00:00`).toLocaleDateString('en-MY', { month: 'long' });
  const name = mName(month);
  const prevName = mName(shiftMonth(month, -1));
  const nextName = mName(shiftMonth(month, 1));
  const now = thisMonth();
  const past = month < now;
  const carry = Math.round(carryIn * 100) / 100;
  const left = carryOut ?? carry + stats.net; // last month's leftover + this month's income − spent − saved
  const income = stats.income;
  const have = income + Math.max(0, carry); // money available this month
  const used = stats.spending;
  const pct = have > 0 ? Math.min(1, used / have) : used > 0 ? 1 : 0;
  const empty = income === 0 && used === 0 && carry === 0;
  const fast = month === now && (weather === 'rainy' || weather === 'stormy'); // on pace to overspend
  const mood = empty ? 'good' : left < 0 ? 'bad' : pct > 0.8 || fast ? 'warn' : 'good';
  const msg = empty ? 'Nothing here yet. Add income or spending in Tide Log 🌊'
    : have === 0 ? 'No income added for this month yet ⛵'
    : left < 0 ? 'You spent more than you had 😬'
    : past ? 'You finished this month in the green 🌴'
    : pct > 0.8 ? 'Getting tight. Every ringgit counts!'
    : fast ? 'Spending fast! At this pace you may run out before month end 🐢'
    : 'Looking chill. Your island is happy 🌴';
  return (
    <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
      <Glass className={`spend-left mb ${mood}`}>
        <img className="sl-art" src={iconUrl('money')} alt="" />
        <div className="sl-main">
          <div className="sl-label">{month === now ? 'Money left this month' : past ? `Left over in ${name}` : `Money for ${name}`}</div>
          <div className="sl-amount"><CountUp value={left} /></div>
          <div className="sl-msg">{msg}</div>
          {/* the leftover sailing in from last month, and (for a finished month) sailing out to the next */}
          <div className="sl-carry">
            {carry !== 0 && (
              <motion.span key={`in-${month}`} className={`carry-chip in ${carry < 0 ? 'neg' : ''}`}
                initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 16, delay: 0.25 }}>
                {carry > 0 ? `⛵ +${RM(carry)} carried from ${prevName}` : `⚠️ ${RM(-carry)} short from ${prevName}`}
              </motion.span>
            )}
            {past && left !== 0 && (
              <motion.span key={`out-${month}`} className={`carry-chip out ${left < 0 ? 'neg' : ''}`}
                initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 16, delay: 0.45 }}>
                {left > 0 ? `${RM(left)} sails into ${nextName} ⛵➜` : `${RM(-left)} short goes into ${nextName} ➜`}
              </motion.span>
            )}
          </div>
        </div>
        <div className="sl-side">
          {!empty && <>
            <div className="sl-bar"><motion.div className="sl-fill" initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={{ duration: 1.1 }} /></div>
            <div className="small bold">Spent {RM(used, 0)}{have > 0 ? ` of ${RM(have, 0)}` : ''}</div>
            {carry > 0 && income > 0 && <div className="tiny muted bold">{RM(income, 0)} income + {RM(carry, 0)} carried</div>}
          </>}
          <button className="btn sm ghost sl-reset" onClick={onReset}>↺ Start {name} from zero</button>
        </div>
      </Glass>
    </motion.div>
  );
}

export default function Island() {
  const { summary, go, refresh, toast, profile, month, version } = useStore();
  const [sel, setSel] = useState(null);
  const [budgetInput, setBudgetInput] = useState('');
  const stats = summary?.stats;
  const hour = new Date().getHours();
  const night = hour >= 19 || hour < 7;
  const weather = summary?.weather || 'sunny';

  const cats = stats?.categories || [];
  const maxSpent = Math.max(1, ...cats.map((c) => c.spent));
  const goals = summary?.goals || [];
  const goalProgress = goals.length ? goals.reduce((a, g) => a + g.progress, 0) / goals.length : 0;
  const incomes = stats?.incomeSources || [];
  // last month's leftover arrives as its own ship, first in line
  const carryIn = summary?.carryIn || 0;
  const prevShort = month ? new Date(`${shiftMonth(month, -1)}-01T00:00`).toLocaleDateString('en-MY', { month: 'short' }) : '';
  const ships = carryIn > 0 ? [{ name: `From ${prevShort}`, amount: carryIn, emoji: '🧳' }, ...incomes] : incomes;
  const maxIncome = Math.max(1, ...ships.map((i) => i.amount));
  const subs = (summary?.subscriptions || []).filter((s) => s.active);
  const sky = night ? '#3b3f7d' : SKY[weather];
  const cloud = night ? ['#5b5f9e', '#8186bf'] : weather === 'stormy' ? ['#59617f', '#8b93ae'] : ['#c9dbe8', '#ffffff'];
  const sea = night ? ['#3a78b0', '#31689e', '#28578a'] : ['#63c6e4', '#4db5da', '#389fca'];
  const [wEmoji, wTitle, wText] = WEATHER_TEXT[weather];
  const narrow = useNarrow();
  const k = narrow ? 1.3 : 1; // label scale: the phone map is drawn smaller, so its labels are drawn bigger
  const scrollRef = useRef(null);
  const cardRef = useRef(null);

  const selCat = sel ? cats.find((c) => c.name === sel) : null;
  const layout = useMemo(() => layoutIsland(cats, maxSpent), [cats, maxSpent]);
  const byDepth = [...cats].sort((a, b) => layout[a.name].y - layout[b.name].y || layout[a.name].x - layout[b.name].x);
  const selSlot = sel && layout[sel] ? [layout[sel].x, layout[sel].y] : null;

  const ranked = cats.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent).map((c) => c.name);
  const rankOf = (name) => ranked.indexOf(name) + 1;
  const pick = (c) => { setSel(sel === c.name ? null : c.name); setBudgetInput(c.budget || ''); };

  // the biggest spends in the tapped building's category this month
  const [selTx, setSelTx] = useState([]);
  useEffect(() => {
    if (!sel) return;
    let live = true;
    api.transactions(month).then((list) => {
      if (live) setSelTx((list || []).filter((t) => t.category === sel && t.signed < 0).sort((a, b) => b.amount - a.amount));
    }).catch(() => live && setSelTx([]));
    return () => { live = false; };
  }, [sel, month, version]);

  const saveBudget = async () => {
    try {
      await api.setBudget(sel, Number(budgetInput));
      toast(`📏 ${sel} budget set to ${RM(budgetInput, 0)}`);
      setBudgetInput('');
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };

  const resetMonth = async () => {
    const name = new Date(`${month}-01T00:00`).toLocaleDateString('en-MY', { month: 'long', year: 'numeric' });
    if (!window.confirm(`Start ${name} from zero?

This deletes every expense and income you added in ${name}. Subscription charges and jar savings stay. This cannot be undone.`)) return;
    try {
      const r = await api.resetMonth(month);
      toast(`↺ ${name} starts from zero (${r.removed} removed)`);
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };

  const stars = useMemo(() => Array.from({ length: 40 }, (_, i) => [(i * 137) % 1000, (i * 71) % 260, (i % 3) + 1]), []);
  const tip = useMemo(() => {
    if (!stats) return '';
    if (stats.spendCount === 0) return 'Your island is empty! Tell Kiki what you spent, like "nasi lemak RM6.50", and watch it grow.';
    const over = cats.filter((c) => c.budget > 0 && c.spent > c.budget);
    if (over.length) return `${over.map((c) => CAT[c.name].emoji + ' ' + c.name).join(', ')} ${over.length > 1 ? 'are' : 'is'} over budget. The smoke means trouble!`;
    const top = [...cats].sort((a, b) => b.spent - a.spent)[0];
    return `${CAT[top.name].label} is your tallest building (${RM(top.spent)}). At this pace you'll spend ${RM(summary.projected ?? stats.projected, 0)} this month.`;
  }, [stats, cats, summary]);

  // phone: start the map centred on the island; the lighthouse and harbour are a swipe away
  useEffect(() => {
    const el = scrollRef.current;
    if (narrow && el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [narrow, !!stats]);
  // phone: the building card sits under the map, so bring it into view when a building is tapped
  useEffect(() => {
    if (narrow && sel) setTimeout(() => cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
  }, [narrow, sel]);

  if (!stats) return null;

  return (
    <Page>
      <SpendLeft stats={stats} month={month} weather={weather} carryIn={summary.carryIn} carryOut={summary.carryOut} onReset={resetMonth} />

      <Glass className="island-wrap">
        {/* viewBox starts at y=120: the empty top of the sky is cropped so the map is shorter */}
        <div className="island-scroll" ref={scrollRef}>
        <svg className="island-svg" viewBox="0 120 1000 570" onClick={(e) => !e.target.closest('.building, .price-tag') && setSel(null)}>
          <rect width="1000" height="690" fill={sky} />
          {night && stars.map(([sx, sy, r], i) => <circle key={i} cx={sx} cy={sy} r={r * 0.8} fill="#fff" className="sparkle" style={{ animationDelay: `${(i % 7) * 0.3}s` }} />)}
          {/* sun or moon: a clay ball */}
          <g opacity={weather === 'stormy' && !night ? 0.35 : 1}>
            <circle cx="880" cy="185" r="38" fill={night ? '#d6cff5' : '#f2a42e'} />
            <circle cx="876" cy="181" r="33" fill={night ? '#f6f1ff' : '#ffc94d'} />
            <ellipse cx="864" cy="168" rx="11" ry="7" fill="#fff" opacity=".75" transform="rotate(-35 864 168)" />
            {night && <><circle cx="888" cy="190" r="6" fill="#dcd5f5" /><circle cx="872" cy="198" r="4" fill="#dcd5f5" /></>}
          </g>

          {/* clay clouds: shade, body, top light */}
          {[0, 1, 2].map((i) => (
            <g key={i} className="cloud" pointerEvents="none" style={{ animationDelay: `${-i * 20}s`, animationDuration: `${50 + i * 15}s` }}>
              <g transform={`translate(0, ${135 + i * 38}) scale(${0.95 - i * 0.15})`}>
                <path d="M18 56 a22 22 0 0 1 4 -43 a34 34 0 0 1 60 -8 a30 30 0 0 1 48 18 a18 18 0 0 1 -2 33 z" transform="translate(2 6)" fill={cloud[0]} />
                <path d="M18 56 a22 22 0 0 1 4 -43 a34 34 0 0 1 60 -8 a30 30 0 0 1 48 18 a18 18 0 0 1 -2 33 z" fill={cloud[1]} />
                <ellipse cx="50" cy="8" rx="17" ry="7" fill="#fff" opacity=".35" transform="rotate(-14 50 8)" />
              </g>
            </g>
          ))}

          {/* clay sea: three solid rolls, each with a light rim */}
          {[['wave1', 408, 14], ['wave2', 476, 12], ['wave3', 566, 10]].map(([cls, wy, amp], i) => (
            <g key={cls} className={cls} pointerEvents="none">
              <path d={`M0 ${wy} q50 -${amp} 100 0 ${'t100 0 '.repeat(12)} V700 H0z`} fill={sea[i]} />
              <path d={`M0 ${wy + 7} q50 -${amp} 100 0 ${'t100 0 '.repeat(12)}`} fill="none" stroke="#fff" strokeOpacity={night ? 0.2 : 0.4} strokeWidth="7" strokeLinecap="round" />
            </g>
          ))}

          {/* subscription harbour: its own dock in the bottom-right sea, one floating badge per subscription */}
          <g style={{ cursor: 'pointer' }} onClick={() => go('harbor')}>
            <rect x="812" y="596" width="182" height="11" rx="3" fill="#b98a5c" />
            {[822, 866, 910, 954, 986].map((px) => <rect key={px} x={px - 3} y="600" width="6" height="26" fill="#8b6640" />)}
            {subs.slice(0, 5).map((s, i) => {
              const bx = 830 + i * 36, by = 640 + (i % 2) * 6;
              const bi = brandIcon(s.domain, s.name);
              return (
                <g key={s.id} className="boat" style={{ animationDelay: `${i * 0.6}s` }}>
                  <title>{s.name} · {RM(s.amount)}/mo</title>
                  <ellipse cx={bx} cy={by + 14} rx="15" ry="4" fill="rgba(255,255,255,.45)" />
                  <circle cx={bx} cy={by} r="15" fill="#fff" stroke="#e2c9a6" strokeWidth="2.5" />
                  {bi ? (
                    <svg x={bx - 9} y={by - 9} width="18" height="18" viewBox="0 0 24 24"><path d={bi.path} fill={`#${bi.hex}`} /></svg>
                  ) : (
                    <image href={`https://www.google.com/s2/favicons?domain=${s.domain}&sz=64`} x={bx - 9} y={by - 9} width="18" height="18" />
                  )}
                </g>
              );
            })}
            {subs.length > 5 && <text x="990" y="626" textAnchor="end" fontSize="12" fontWeight="800" fill="#fff">+{subs.length - 5}</text>}
            <text x="903" y="678" textAnchor="middle" fontSize={11.5 * k} fontWeight="800" fill="#fff" fontFamily="Nunito"
              style={{ paintOrder: 'stroke', stroke: 'rgba(30,60,110,.55)', strokeWidth: 3 }}>⚓ {subs.length} subs · {RM(summary.subsMonthly, 0)}/mo</text>
          </g>

          {/* island (cartoon art generated in Canva) */}
          <g className="island-bob">
            <image href="/art/island.png" x="150" y="222" width="700" height="418" style={{ filter: night ? 'brightness(.72) saturate(.85)' : 'none' }} />
          </g>

          {/* buildings: bigger = more spent this month */}
          {byDepth.map((c) => {
            const { x, y, w, order } = layout[c.name];
            return <Building key={c.name} cat={c.name} x={x} y={y} w={w} spent={c.spent} budget={c.budget} night={night} index={order}
              selected={sel === c.name} dim={sel && sel !== c.name}
              onClick={(e) => { e.stopPropagation(); pick(c); }} />;
          })}

          {/* price labels drawn last so buildings never cover them */}
          {cats.map((c) => {
            if (c.spent <= 0) return null;
            const label = RM(c.spent, 0); // keeps cents: RM6.50 stays RM6.50
            const w = Math.max(86, label.length * 7 + 40); // tag grows for longer amounts
            return (
            <g key={c.name} className="price-tag" transform={`translate(${layout[c.name].x}, ${layout[c.name].y + 2})`} style={{ cursor: 'pointer' }}
              onClick={(e) => { e.stopPropagation(); pick(c); }}>
              <g transform={`scale(${k})`}>
              <rect x={-w / 2} y={-10} width={w} height={25} rx={12.5} fill={sel === c.name ? '#1f131b' : '#d3b590'} />
              <rect x={-w / 2} y={-13} width={w} height={25} rx={12.5} fill={sel === c.name ? '#3d2b36' : '#fff6e8'} />
              <rect x={-w / 2 + 10} y={-11} width={w - 20} height={3} rx={1.5} fill="#fff" opacity={sel === c.name ? 0.2 : 0.95} />
              <image href={iconUrl(catIconName(c.name))} x={-w / 2 + 5} y={-9} width={18} height={18} />
              <text textAnchor="middle" x={6} y={4} fontSize={11.5} fontWeight={800} fill={sel === c.name ? '#fff' : '#3d2b36'} fontFamily="Nunito">
                {label}
              </text>
              {c.budget > 0 && <circle cx={w / 2 - 7} cy={-1} r={4.5} fill={c.spent > c.budget ? '#e0412f' : c.spent > c.budget * 0.8 ? '#f0a020' : '#2aa36b'}>
                <title>{c.spent > c.budget ? 'over budget' : c.spent > c.budget * 0.8 ? 'near budget' : 'within budget'}</title></circle>}
              </g>
            </g>
            );
          })}

          {/* treasure chest = wallet */}
          <g transform="translate(493 588)">
            <ellipse cx="0" cy="14" rx="30" ry="6" fill="rgba(90,50,30,.28)" />
            <rect x="-24" y="-12" width="48" height="27" rx="8" fill="#8f5424" />
            <rect x="-24" y="-12" width="48" height="22" rx="8" fill="#b87434" />
            <path d="M-25 -10 q0 -18 25 -18 t25 18 z" fill="#d18f48" />
            <path d="M-17 -19 q8 -6 20 -6" stroke="#f3c88e" strokeWidth="4" strokeLinecap="round" fill="none" />
            <rect x="-25" y="-13" width="50" height="5" rx="2.5" fill="#7a4319" />
            <rect x="-6" y="-12" width="12" height="13" rx="4" fill="#d99a18" /><rect x="-6" y="-13" width="11" height="11" rx="4" fill="#ffd25a" />
            {(summary.carryOut ?? summary.wallet) > 0 && <text x="18" y="-18" className="sparkle" fontSize="14">✨</text>}
          </g>

          {/* lighthouse = goals */}
          <g style={{ cursor: 'pointer' }} onClick={() => go('goals')}>
            <title>Savings goals: {Math.round(goalProgress * 100)}%</title>
            <image href={iconUrl('lighthouse')} x="852" y="322" width="150" height="150" style={{ filter: night ? 'brightness(.75) saturate(.9)' : 'none' }} />
            <circle cx="929" cy="349" r="9" fill="#ffe58a" opacity={0.25 + goalProgress * 0.6} className="sparkle" pointerEvents="none" />
            <text x="927" y="490" textAnchor="middle" fontSize={12 * k} fontWeight="800" fill="#fff" fontFamily="Nunito"
              style={{ paintOrder: 'stroke', stroke: 'rgba(20,50,90,.7)', strokeWidth: 3 }}>goals {Math.round(goalProgress * 100)}%</text>
          </g>

          {/* income ships */}
          {ships.slice(0, 4).map((inc, i) => (
            <Boat key={inc.name} x={270 + i * 155} y={640 + (i % 2) * 12} size={0.7 + 0.5 * (inc.amount / maxIncome)}
              emoji={inc.emoji || INCOME_EMOJI[inc.name] || '💰'} label={`${inc.name} ${RM(inc.amount, 0)}`} delay={i * 0.7} k={k} />
          ))}
          {ships.length === 0 && (
            <text x="500" y="668" textAnchor="middle" fontSize={13 * k} fontWeight="800" fill="#fff" opacity=".85" fontFamily="Nunito">
              no income ships this month yet… 🛶
            </text>
          )}

          {/* weather overlays */}
          {(weather === 'rainy' || weather === 'stormy') && (
            <g className="rain" stroke="rgba(255,255,255,.6)" strokeWidth="2" pointerEvents="none">
              {Array.from({ length: 60 }, (_, i) => (
                <line key={i} x1={(i * 53) % 1000} y1={(i * 31) % 660} x2={(i * 53) % 1000 - 6} y2={(i * 31) % 660 + 16} style={{ animationDelay: `${(i % 10) * 0.07}s` }} />
              ))}
            </g>
          )}
          {weather === 'stormy' && <rect className="flash" y="120" width="1000" height="570" fill="#fff" pointerEvents="none" />}
        </svg>
        </div>

        <div className="weather-chip">{wEmoji} {wTitle} · health {Math.round(summary.health)}</div>
        <div className="island-legend">tap a building · dot = budget (🟢 ok · 🟠 close · 🔴 over)</div>
        <div className="island-hint">👆 tap a building · ↔ swipe for 🗼 goals &amp; ⚓ subs<br />dot = budget: 🟢 ok · 🟠 close · 🔴 over</div>

        <AnimatePresence>
          {selCat && selSlot && (
            <motion.div key={sel} ref={cardRef} className={`glass popover building-card ${selSlot[0] < 500 ? 'right' : 'left'}`}
              initial={{ opacity: 0, x: selSlot[0] < 500 ? 30 : -30, scale: .96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, scale: .96 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}>
              <div className="bc-head" style={{ background: `${CAT[sel].color}99` }}>
                <motion.img src={`/art/${sel}.png`} alt="" className="bc-art" initial={{ y: 20, scale: .6 }} animate={{ y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 14 }} style={{ filter: selCat.spent > 0 ? 'none' : 'grayscale(1) opacity(.5)' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ margin: 0 }}>{CAT[sel].label}</h3>
                  <div className="tiny bold muted">{sel}</div>
                  <span className="badge lav" style={{ marginTop: 4, display: 'inline-block' }}>{sizeName(selCat.spent, maxSpent)}{rankOf(sel) ? ` · #${rankOf(sel)} on island` : ''}</span>
                </div>
                <button className="icon-btn" onClick={() => setSel(null)} aria-label="Close">✕</button>
              </div>
              <div className="fredoka" style={{ fontSize: 30, lineHeight: 1.1 }}>{RM(selCat.spent)}</div>
              <div className="small muted bold">
                {selCat.spent > 0
                  ? `${selCat.count} spend${selCat.count > 1 ? 's' : ''} · avg ${RM(selCat.spent / Math.max(1, selCat.count))} · ${Math.round(selCat.share * 100)}% of all spending`
                  : `Empty plot: nothing spent on ${sel.toLowerCase()} this month 🎉`}
              </div>
              {selCat.spent > 0 && (
                <div className="bc-size" title="Building size compared with your biggest category">
                  <span className="tiny bold muted">size</span>
                  <div className="bar" style={{ flex: 1 }}><motion.i initial={{ width: 0 }} animate={{ width: `${(selCat.spent / maxSpent) * 100}%` }} style={{ background: CAT[sel].color }} /></div>
                </div>
              )}
              {selCat.budget > 0 ? (
                <>
                  <Bar value={selCat.spent / selCat.budget} color={selCat.spent > selCat.budget ? 'var(--bad)' : selCat.spent > selCat.budget * 0.8 ? 'var(--warn)' : 'var(--good)'} />
                  <div className="tiny muted bold mt" style={{ marginTop: 6 }}>
                    {selCat.spent > selCat.budget ? `Over by ${RM(selCat.spent - selCat.budget)} 😵` : `${RM(selCat.budget - selCat.spent)} left of ${RM(selCat.budget, 0)}`}
                  </div>
                </>
              ) : <div className="tiny muted bold">No budget yet. Set one to get a coloured budget dot on its label</div>}
              <div className="row mt">
                <input className="input" type="number" min="0" placeholder="Monthly budget RM" value={budgetInput} onChange={(e) => setBudgetInput(e.target.value)} />
                <button className="btn primary sm" onClick={saveBudget}>Set</button>
              </div>
              {selTx.length > 0 && (
                <div className="bc-list">
                  <div className="tiny bold muted">Biggest spends here</div>
                  {selTx.slice(0, 4).map((t, i) => (
                    <motion.div key={t.id} className="bc-row" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }}>
                      <span className="bc-note">{t.note || t.category}</span>
                      <span className="tiny muted">{t.date.slice(5)}</span>
                      <b>{RM(t.amount)}</b>
                    </motion.div>
                  ))}
                </div>
              )}
              <button className="btn ghost sm mt" style={{ width: '100%' }} onClick={() => go('tide')}>See everything in Tide Log →</button>
            </motion.div>
          )}
        </AnimatePresence>
      </Glass>

      <div className="grid g2 mt">
        <Glass className="card">
          <div className="row between mb"><h3>{wEmoji} Island report</h3><span className="badge lav">{profile?.name || 'you'}</span></div>
          <div className="bold">{wText}</div>
          <div className="muted mt">{tip}</div>
          <div className="row wrap mt">
            <button className="btn primary sm" onClick={() => go('casefile')}><Ico name="search" /> Where did my money go?</button>
            <button className="btn sm" onClick={() => go('insights')}><Ico name="brain" /> My spending personality</button>
            <button className="btn sm" onClick={() => go('tide')}><Ico name="camera" /> Scan a receipt</button>
          </div>
        </Glass>
        <Glass className="card">
          <div className="row between mb"><h3><Ico name="tide" /> Latest tide</h3><button className="btn ghost sm" onClick={() => go('tide')}>see all</button></div>
          {summary.recent.length === 0 && <div className="muted">Nothing washed ashore yet.</div>}
          {summary.recent.slice(0, 5).map((t) => (
            <div key={t.id} className="tx">
              <div className="em" style={{ background: (CAT[t.category]?.color || '#c9f0dc') + '99' }}><CatIco cat={t.category} fallback={t.emoji} /></div>
              <div className="info"><b>{t.note || t.category}</b><span className="tiny muted">{t.category} · {t.date}</span></div>
              <div className={`amt ${t.signed > 0 ? 'in' : ''}`}>{t.signed > 0 ? '+' : '−'}{RM(t.amount)}</div>
            </div>
          ))}
        </Glass>
      </div>
    </Page>
  );
}
