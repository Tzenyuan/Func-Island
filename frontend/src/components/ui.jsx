import React from 'react';
import { motion } from 'framer-motion';
import { brandIcon } from '../brandIcons.js';
import { Ico } from '../art.jsx';

export function Glass({ className = '', children, style, ...rest }) {
  return <div className={`glass ${className}`} style={style} {...rest}>{children}</div>;
}

export function Page({ children }) {
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
      transition={{ type: 'spring', stiffness: 180, damping: 22 }}>
      {children}
    </motion.div>
  );
}

export function Title({ emoji, icon, title, tag, right }) {
  return (
    <div className="section-title between">
      <div className="row"><span className="title-ic">{icon ? <Ico name={icon} size={48} /> : emoji}</span><h2>{title}</h2>{tag && <span className="tag">{tag}</span>}</div>
      {right}
    </div>
  );
}

export function Bar({ value, color }) {
  const pct = Math.max(0, Math.min(1, value || 0)) * 100;
  return <div className="bar"><i style={{ width: `${pct}%`, background: color }} /></div>;
}

export function Loading({ text = 'Thinking...' }) {
  return <div className="row muted bold" style={{ padding: 10 }}><span className="spinner" /> {text}</div>;
}

export function Modal({ onClose, children }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div className="glass modal" initial={{ scale: .9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
        {children}
      </motion.div>
    </div>
  );
}

/** Logo for a subscription. Uses the brand's favicon; falls back to a coloured letter. */
export function Logo({ domain, name, size = 54 }) {
  const [failed, setFailed] = React.useState(false);
  const letter = (name || '?').trim().charAt(0).toUpperCase();
  const hue = [...(name || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const brand = brandIcon(domain, name);
  if (brand) {
    return (
      <div className="logo" style={{ width: size, height: size }} title={brand.title}>
        <svg viewBox="0 0 24 24" style={{ width: '62%', height: '62%' }}><path d={brand.path} fill={`#${brand.hex}`} /></svg>
      </div>
    );
  }
  if (!domain || failed) {
    return <div className="logo" style={{ width: size, height: size, background: `hsl(${hue} 70% 65%)` }}>{letter}</div>;
  }
  return (
    <div className="logo" style={{ width: size, height: size }}>
      <img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`} alt={name}
        onError={() => setFailed(true)} />
    </div>
  );
}
