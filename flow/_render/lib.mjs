// Rendering primitives that mirror mobile/src/design-system 1:1.
// Tokens are copied verbatim from tokens/colors.ts, typography.ts and layout.ts.

export const ICONS = {
  vault: ['M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', 'M12 8.5v7M8.5 12h7', 'M15.5 3v18'],
  layers: ['M12 3 3 7.5 12 12l9-4.5z', 'M3 12.5 12 17l9-4.5', 'M3 17 12 21.5 21 17'],
  pulse: ['M3 12h4l2.5-6 4 12L16 12h5'],
  settings: ['M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z', 'M19.4 14.5a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-.97 1.47V21a2 2 0 1 1-4 0v-.11a1.6 1.6 0 0 0-1.05-1.47 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.47-.97H3a2 2 0 1 1 0-4h.11a1.6 1.6 0 0 0 1.47-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.77.32H9a1.6 1.6 0 0 0 .97-1.47V3a2 2 0 1 1 4 0v.11a1.6 1.6 0 0 0 .97 1.47 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.77V9a1.6 1.6 0 0 0 1.47.97H21a2 2 0 1 1 0 4h-.11a1.6 1.6 0 0 0-1.47.97z'],
  plus: ['M12 5v14M5 12h14'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35'],
  close: ['M18 6 6 18M6 6l12 12'],
  check: ['M20 6 9 17l-5-5'],
  'chevron-right': ['M9 18l6-6-6-6'],
  'chevron-left': ['M15 18l-6-6 6-6'],
  'chevron-down': ['M6 9l6 6 6-6'],
  'chevron-up': ['M18 15l-6-6-6 6'],
  'arrow-left': ['M19 12H5', 'M12 19l-7-7 7-7'],
  'more-horizontal': ['M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', 'M19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', 'M5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'],
  'more-vertical': ['M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', 'M12 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', 'M12 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'],
  refresh: ['M3 12a9 9 0 0 1 15.3-6.4L21 8', 'M21 3v5h-5', 'M21 12a9 9 0 0 1-15.3 6.4L3 16', 'M3 21v-5h5'],
  copy: ['M9 9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z', 'M5 15H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1'],
  trash: ['M3 6h18', 'M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2', 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6', 'M10 11v6M14 11v6'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  archive: ['M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M2 4h20v4H2z', 'M10 12h4'],
  share: ['M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M8.6 13.5l6.8 4M15.4 6.5l-6.8 4'],
  filter: ['M4 5h16l-6.4 7.6V19l-3.2-2v-4.4z'],
  grid: ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
  list: ['M8 6h13M8 12h13M8 18h13', 'M3.5 6h.01M3.5 12h.01M3.5 18h.01'],
  'external-link': ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4'],
  download: ['M12 3v12', 'M7 11l5 5 5-5', 'M4 20h16'],
  upload: ['M12 21V9', 'M7 13l5-5 5 5', 'M4 4h16'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4', 'M12 15v3'],
  unlock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 7.5-2'],
  shield: ['M12 2.5 4 6v6c0 4.6 3.3 8.4 8 9.5 4.7-1.1 8-4.9 8-9.5V6z'],
  'shield-check': ['M12 2.5 4 6v6c0 4.6 3.3 8.4 8 9.5 4.7-1.1 8-4.9 8-9.5V6z', 'M8.8 12.2l2.2 2.2 4.2-4.4'],
  fingerprint: ['M12 11v3a7 7 0 0 1-1.2 3.9', 'M8.5 8.7A4 4 0 0 1 16 11v2.5', 'M5.4 7.2a8 8 0 0 1 13.2 2.4', 'M4.6 12.4a11 11 0 0 1 .5-3', 'M7.6 19.6A9 9 0 0 0 9 15v-4a3 3 0 0 1 6 0v4.5c0 .8-.1 1.6-.3 2.4'],
  key: ['M15.5 9.5a4 4 0 1 0-3.9 4L10 15l-1.5 1.5L10 18l-1.5 1.5L6 21l-2-2 8.1-8.1', 'M17 8h.01'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  'eye-off': ['M10 5.7A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.1 4', 'M6.6 7.6A17 17 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.8-.4 4-1', 'M3 3l18 18', 'M9.9 9.9a3 3 0 0 0 4.2 4.2'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 21a7.5 7.5 0 0 1 15 0'],
  users: ['M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M2 21a7 7 0 0 1 14 0', 'M17 4.3a4 4 0 0 1 0 7.4', 'M19 13.5a7 7 0 0 1 3 5.5'],
  briefcase: ['M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2', 'M3 13h18'],
  folder: ['M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  globe: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M3.5 9h17M3.5 15h17', 'M12 3c2.4 2.4 3.6 5.4 3.6 9S14.4 18.6 12 21c-2.4-2.4-3.6-5.4-3.6-9S9.6 5.4 12 3z'],
  smartphone: ['M6 3.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z', 'M11 19h2'],
  monitor: ['M3 5h18v11H3z', 'M9 20h6M12 16v4'],
  bell: ['M18 9a6 6 0 0 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9z', 'M13.7 20a2 2 0 0 1-3.4 0'],
  mail: ['M3 6h18v12H3z', 'M3 7l9 6 9-6'],
  'message-circle': ['M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.9-.9L3 20.5l1.5-4.6a8.4 8.4 0 0 1-.9-3.9 8.4 8.4 0 0 1 8.4-8.5h.6a8.4 8.4 0 0 1 8 8z'],
  'message-square': ['M21 14a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z'],
  camera: ['M3 8h3.5L8 5.5h8L17.5 8H21v12H3z', 'M12 17.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'],
  play: ['M3 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z', 'M10 8.5l5.5 3.5L10 15.5z'],
  music: ['M9 18V5l11-2v13', 'M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M17 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  hash: ['M4 9h16M4 15h16M10 3 8 21M16 3l-2 18'],
  send: ['M21 3 3 10.5l7 3 3 7z', 'M21 3 10 14'],
  bookmark: ['M6 3h12v18l-6-4.5L6 21z'],
  'credit-card': ['M3 6h18v12H3z', 'M3 10h18', 'M7 15h3'],
  'book-open': ['M12 6.5C10.5 5 8.5 4.5 3 4.5v13c5.5 0 7.5.5 9 2 1.5-1.5 3.5-2 9-2v-13c-5.5 0-7.5.5-9 2z', 'M12 6.5v12'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5.2l3.2 2'],
  star: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.8-5.3-2.9-5.3 2.9 1.1-5.8L3.5 9.7l5.9-.8z'],
  heart: ['M12 20.5S3.5 15.3 3.5 9.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.6c0 5.7-8.5 10.9-8.5 10.9z'],
  'alert-triangle': ['M12 4 2.5 20h19z', 'M12 10v4M12 17.5h.01'],
  'alert-circle': ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 8v5M12 16.5h.01'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5M12 7.5h.01'],
  'check-circle': ['M21 12a9 9 0 1 1-3.6-7.2', 'M8.5 11.5l3 3L21 5'],
  'wifi-off': ['M3 3l18 18', 'M9.5 17.5 12 20l2.5-2.5a3.5 3.5 0 0 0-5 0z', 'M5 12.5a11 11 0 0 1 3-2.1', 'M19 12.5a11 11 0 0 0-6.5-2.9', 'M1.5 8.5A16 16 0 0 1 7 5.2', 'M16 5A16 16 0 0 1 22.5 8.5'],
  wifi: ['M9.5 17.5 12 20l2.5-2.5a3.5 3.5 0 0 0-5 0z', 'M5 13a10 10 0 0 1 14 0', 'M1.5 9.5a15 15 0 0 1 21 0'],
  cloud: ['M6.5 19a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.5 1.6A4 4 0 0 1 17.5 19z'],
  'cloud-off': ['M3 3l18 18', 'M6.5 19a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 2.2-3.4', 'M11.5 6.1A6 6 0 0 1 17.6 11.6 4 4 0 0 1 18.9 18.6'],
  zap: ['M13 2 4 14h7l-1 8 9-12h-7z'],
};

export function icon(name, size = 24, color = 'currentColor', { fill = false, stroke } = {}) {
  const paths = ICONS[name] || ICONS.globe;
  // Mirrors Icon.tsx: constant visual stroke weight, and `filled` = 15% fill
  // under a full-opacity outline rather than a solid shape.
  // NOTE: Icon.tsx uses `max(1.4, 2 * size / 24)`, which scales the stroke UP with
  // size — a 96px icon renders a ~32px stroke. These renders use the weight the
  // comment in that file actually intends: near-constant optical weight.
  const w = stroke ?? ((1.6 + size * 0.02) * 24) / size;
  const base = paths
    .map((d) => `<path d="${d}" fill="${fill ? color : 'none'}" opacity="${fill ? 0.15 : 1}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('');
  const outline = fill
    ? paths.map((d) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
    : '';
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${base}${outline}</svg>`;
}

export const light = {
  isDark: false,
  background: '#F8F9FC', surface: '#FFFFFF', surfaceRaised: '#FFFFFF', surfaceSunken: '#F1F2F7', overlay: '#FFFFFF',
  text: '#191C2A', textSecondary: '#545A72', textTertiary: '#9DA2B8', textInverse: '#FFFFFF',
  border: '#E3E5EE', borderStrong: '#CBCEDD', divider: '#F1F2F7',
  primary: '#5B5BD6', primaryHover: '#4747B8', primaryMuted: '#EEEEFB', onPrimary: '#FFFFFF',
  accent: '#F59E0B', accentMuted: '#FEF3C7',
  success: '#059669', successMuted: '#D1FAE5', warning: '#F97316', warningMuted: '#FFEDD5',
  danger: '#DC2626', dangerMuted: '#FEE2E2', info: '#3B82F6', infoMuted: '#DBEAFE',
  skeleton: '#E3E5EE', skeletonHighlight: '#F1F2F7',
  scrim: 'rgba(14, 16, 26, 0.45)', shadow: 'rgba(25, 28, 42, 0.12)',
};

export const dark = {
  isDark: true,
  background: '#0E101A', surface: '#191C2A', surfaceRaised: '#282C3D', surfaceSunken: '#0A0C14', overlay: '#282C3D',
  text: '#F8F9FC', textSecondary: '#9DA2B8', textTertiary: '#717892', textInverse: '#0E101A',
  border: '#2E3245', borderStrong: '#3D4257', divider: '#222534',
  primary: '#7070D9', primaryHover: '#8F8FE1', primaryMuted: 'rgba(112, 112, 217, 0.16)', onPrimary: '#FFFFFF',
  accent: '#FBBF24', accentMuted: 'rgba(251, 191, 36, 0.16)',
  success: '#34D399', successMuted: 'rgba(52, 211, 153, 0.16)', warning: '#FB923C', warningMuted: 'rgba(251, 146, 60, 0.16)',
  danger: '#F87171', dangerMuted: 'rgba(248, 113, 113, 0.16)', info: '#60A5FA', infoMuted: 'rgba(96, 165, 250, 0.16)',
  skeleton: '#222534', skeletonHighlight: '#2E3245',
  scrim: 'rgba(0, 0, 0, 0.6)', shadow: 'rgba(0, 0, 0, 0.4)',
};

export function alpha(hex, a) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${a})`;
}

/** Rounded-square service avatar — mirrors ServiceAvatar.tsx. */
export function avatar(t, iconKey, color, size = 44, initials) {
  const tint = color || t.primary;
  const inner = initials
    ? `<span style="font:600 ${Math.round(size * 0.32)}px/1 var(--f);color:${tint}">${initials}</span>`
    : icon(iconKey, Math.round(size * 0.5), tint);
  return `<div class="avatar" style="width:${size}px;height:${size}px;border-radius:${size * 0.3}px;
    background:${alpha(tint, t.isDark ? 0.22 : 0.12)};border:1px solid ${alpha(tint, t.isDark ? 0.35 : 0.2)}">${inner}</div>`;
}

export function badge(t, label, tone = 'neutral') {
  const tones = {
    neutral: [t.surfaceSunken, t.textSecondary],
    success: [t.successMuted, t.success],
    warning: [t.warningMuted, t.warning],
    danger: [t.dangerMuted, t.danger],
    info: [t.infoMuted, t.info],
    primary: [t.primaryMuted, t.primary],
  }[tone];
  return `<span class="badge" style="background:${tones[0]};color:${tones[1]}">${label}</span>`;
}

/** iOS status bar. */
export function statusBar(t, time = '9:41') {
  const c = t.text;
  return `<div class="statusbar" style="color:${c}">
    <span class="sb-time">${time}</span>
    <span class="sb-right">
      <svg width="18" height="12" viewBox="0 0 18 12"><g fill="${c}">
        <rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/>
        <rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></g></svg>
      <svg width="16" height="12" viewBox="0 0 16 12"><g fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round">
        <path d="M1 4.2a10 10 0 0 1 14 0"/><path d="M3.6 7a6.5 6.5 0 0 1 8.8 0"/></g>
        <path d="M8 11.4 6.4 9.6a2.3 2.3 0 0 1 3.2 0z" fill="${c}"/></svg>
      <svg width="25" height="12" viewBox="0 0 25 12">
        <rect x="0.5" y="0.5" width="21" height="11" rx="3.2" fill="none" stroke="${c}" stroke-opacity="0.4"/>
        <rect x="2" y="2" width="15" height="8" rx="2" fill="${c}"/>
        <path d="M23 4.2v3.6a2 2 0 0 0 0-3.6z" fill="${c}" fill-opacity="0.4"/></svg>
    </span>
  </div>`;
}

export function homeIndicator(t) {
  return `<div class="home-ind"><div style="background:${t.text}"></div></div>`;
}

/** Bottom tab bar with the centre FAB — mirrors MainTabs.tsx. */
export function tabBar(t, active = 'Vault') {
  const tabs = [
    ['Vault', 'vault'], ['Spaces', 'layers'], ['Activity', 'pulse'], ['Settings', 'settings'],
  ];
  const cell = (name, ic) => {
    const on = name === active;
    const c = on ? t.primary : t.textTertiary;
    return `<div class="tab ${name === 'Spaces' ? 'mr' : ''}${name === 'Activity' ? 'ml' : ''}">
      ${icon(ic, 22, c, { fill: on })}<span style="color:${c}">${name}</span></div>`;
  };
  return `<div class="tabbar" style="background:${t.surface};border-top:1px solid ${t.border}">
    ${tabs.map(([n, i]) => cell(n, i)).join('')}
    <div class="fab" style="background:${t.primary};box-shadow:0 6px 14px ${t.shadow}">${icon('plus', 26, t.onPrimary)}</div>
  </div>`;
}

export const CSS = (t) => `
  :root { --f: -apple-system, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif; }
  * { box-sizing: border-box; -webkit-font-smoothing: antialiased; }
  html, body { margin:0; padding:0; }
  body {
    width:393px; height:852px; overflow:hidden; position:relative;
    background:${t.background}; color:${t.text}; font-family:var(--f);
  }
  .ic { display:block; flex:none; }
  .avatar { display:flex; align-items:center; justify-content:center; flex:none; }
  .row { display:flex; align-items:center; }
  .col { display:flex; flex-direction:column; }
  .flex { flex:1; min-width:0; }
  .clip { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

  /* type scale — typography.ts */
  .t-displayLarge { font:700 34px/41px var(--f); letter-spacing:-0.6px; }
  .t-display      { font:700 28px/34px var(--f); letter-spacing:-0.4px; }
  .t-title        { font:600 22px/28px var(--f); letter-spacing:-0.3px; }
  .t-heading      { font:600 18px/24px var(--f); letter-spacing:-0.2px; }
  .t-subheading   { font:500 16px/22px var(--f); }
  .t-body         { font:400 16px/24px var(--f); }
  .t-bodySmall    { font:400 14px/20px var(--f); }
  .t-label        { font:500 14px/18px var(--f); }
  .t-caption      { font:400 12px/16px var(--f); }
  .t-overline     { font:600 11px/14px var(--f); letter-spacing:0.8px; text-transform:uppercase; }
  .t-button       { font:600 16px/20px var(--f); letter-spacing:-0.1px; }
  .t-mono         { font:400 13px/18px Menlo, monospace; }

  .sec  { color:${t.textSecondary}; }
  .ter  { color:${t.textTertiary}; }

  .card {
    background:${t.surface}; border:1px solid ${t.border}; border-radius:16px; padding:16px;
    box-shadow:0 1px 3px ${t.shadow};
  }
  .badge {
    display:inline-flex; align-items:center; border-radius:999px; padding:4px 8px;
    font:400 12px/16px var(--f); white-space:nowrap;
  }
  .chip {
    display:inline-flex; align-items:center; border-radius:999px; padding:8px 12px;
    border:1px solid ${t.border}; background:${t.surface}; font:500 14px/18px var(--f); flex:none;
  }
  .chip .n { margin-left:6px; padding:0 6px; min-width:20px; text-align:center; border-radius:999px;
    background:${t.surfaceSunken}; color:${t.textSecondary}; font:400 12px/16px var(--f); }
  .iconbtn { width:40px; height:40px; border-radius:20px; background:${t.surface};
    display:flex; align-items:center; justify-content:center; flex:none; border:1px solid ${t.border}; }
  .seg { display:flex; background:${t.surfaceSunken}; border-radius:12px; padding:4px; }
  .seg > div { flex:1; text-align:center; padding:7px 0; border-radius:9px; font:500 14px/18px var(--f);
    color:${t.textSecondary}; }
  .seg > div.on { background:${t.surface}; color:${t.text}; box-shadow:0 1px 3px ${t.shadow}; }
  .switch { width:48px; height:29px; border-radius:999px; position:relative; flex:none; }
  .switch i { position:absolute; top:2.5px; width:24px; height:24px; border-radius:12px; background:#fff;
    box-shadow:0 1px 3px rgba(0,0,0,.25); }
  .btn { display:flex; align-items:center; justify-content:center; gap:8px; border-radius:12px;
    font:600 16px/20px var(--f); letter-spacing:-0.1px; }
  .btn-lg { padding:16px 24px; min-height:52px; }
  .btn-md { padding:12px 20px; min-height:44px; }
  .listrow { display:flex; align-items:center; gap:12px; padding:12px 16px; min-height:44px; }
  .divider { height:1px; background:${t.divider}; margin-left:60px; }

  .statusbar { position:absolute; top:0; left:0; right:0; height:59px; display:flex; align-items:flex-end;
    justify-content:space-between; padding:0 24px 8px; z-index:20; pointer-events:none; }
  .sb-time { font:600 17px/22px var(--f); letter-spacing:-0.2px; padding-left:8px; }
  .sb-right { display:flex; align-items:center; gap:6px; }
  .home-ind { position:absolute; left:0; right:0; bottom:0; height:34px; display:flex; align-items:center;
    justify-content:center; z-index:30; pointer-events:none; }
  .home-ind > div { width:139px; height:5px; border-radius:3px; opacity:.35; }

  .tabbar { position:absolute; left:0; right:0; bottom:0; height:90px; padding:6px 0 34px;
    display:flex; align-items:flex-start; z-index:15; }
  .tabbar .tab { flex:1; display:flex; flex-direction:column; align-items:center; gap:2px;
    font:400 12px/16px var(--f); }
  .tabbar .tab.mr { margin-right:36px; }
  .tabbar .tab.ml { margin-left:36px; }
  .tabbar .fab { position:absolute; left:50%; transform:translateX(-50%); bottom:48px;
    width:54px; height:54px; border-radius:27px; display:flex; align-items:center; justify-content:center; }

  .content { position:absolute; top:59px; left:0; right:0; bottom:0; }
  .pad { padding:0 16px; }
  .sheet { position:absolute; left:0; right:0; bottom:0; background:${t.overlay};
    border-radius:28px 28px 0 0; padding:8px 0 34px; z-index:25; box-shadow:0 -12px 28px ${t.shadow}; }
  .grabber { width:36px; height:4px; border-radius:2px; background:${t.borderStrong}; margin:6px auto 12px; }
  .scrim { position:absolute; inset:0; background:${t.scrim}; z-index:24; }
`;

export function page(t, body, { time = '9:41' } = {}) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS(t)}</style></head><body>
${statusBar(t, time)}
${body}
${homeIndicator(t)}
</body></html>`;
}
