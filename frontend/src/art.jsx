import React from 'react';

// Cartoon icons drawn by the team (originals in public/art, 160px copies in public/art/icons).
// Anything without a custom icon keeps its emoji.
const CATEGORY_ICON = {
  Food: 'food', Transport: 'transport', Shopping: 'shopping', Entertainment: 'entertainment', Bills: 'bills',
  Education: 'education', Health: 'health', Subscriptions: 'subscriptions', Others: 'others',
  Savings: 'jar', Allowance: 'money', 'Part-time': 'briefcase',
};

export const iconUrl = (name) => `/art/icons/${name}.png`;

/** <Ico name="fire" /> renders a cartoon icon sized like the text around it (or `size` px). */
export function Ico({ name, size, className = '', alt = '' }) {
  const style = size ? { width: size, height: size } : undefined;
  return <img className={`ico ${className}`} src={iconUrl(name)} alt={alt} style={style} draggable={false} />;
}

/** Icon for an expense/income category, falling back to the emoji when there is no custom art yet. */
export function CatIco({ cat, fallback, size }) {
  const name = CATEGORY_ICON[cat];
  return name ? <Ico name={name} size={size} alt={cat} /> : <>{fallback}</>;
}

export const catIconName = (cat) => CATEGORY_ICON[cat] || null;
