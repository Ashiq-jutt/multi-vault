import { icon, dark as D, alpha } from './lib.mjs';

const BG = '#0B0D16';
const INK = '#F8F9FC';
const MUTED = '#9DA2B8';
const DIM = '#717892';
const PRIMARY = '#7070D9';
const ACCENT = '#FBBF24';
const LINE = '#252941';
const CARD = '#141726';

const CSS = `
  :root { --f: -apple-system, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif; }
  * { box-sizing: border-box; margin: 0; -webkit-font-smoothing: antialiased; }
  html, body { width: 1600px; height: 1200px; overflow: hidden; }
  body {
    background:
      radial-gradient(1100px 620px at 88% -12%, rgba(112,112,217,0.22), transparent 62%),
      radial-gradient(760px 520px at 4% 106%, rgba(251,191,36,0.10), transparent 60%),
      ${BG};
    color: ${INK}; font-family: var(--f); position: relative;
  }
  .grid-bg { position:absolute; inset:0;
    background-image:linear-gradient(${LINE} 1px, transparent 1px), linear-gradient(90deg, ${LINE} 1px, transparent 1px);
    background-size:64px 64px; opacity:.22; mask-image:radial-gradient(900px 700px at 50% 40%, #000 30%, transparent 78%); }
  .wrap { position:relative; height:100%; display:flex; }
  .row { display:flex; align-items:center; }
  .col { display:flex; flex-direction:column; }

  .eyebrow { align-self:flex-start; display:inline-flex; align-items:center; gap:9px; padding:8px 15px; border-radius:999px;
    background:rgba(112,112,217,.14); border:1px solid rgba(112,112,217,.34); color:${PRIMARY};
    font:600 15px/1 var(--f); letter-spacing:.10em; text-transform:uppercase; }
  h1 { font:700 68px/1.04 var(--f); letter-spacing:-2.2px; }
  h2 { font:700 52px/1.08 var(--f); letter-spacing:-1.4px; }
  .lead { font:400 24px/1.5 var(--f); color:${MUTED}; }
  .small { font:400 18px/1.55 var(--f); color:${DIM}; }

  .bullets { display:flex; flex-direction:column; gap:20px; }
  .bullet { display:flex; gap:15px; align-items:flex-start; }
  .bullet .dot { width:36px; height:36px; border-radius:11px; flex:none; display:flex; align-items:center;
    justify-content:center; background:rgba(112,112,217,.14); border:1px solid rgba(112,112,217,.3); }
  .bullet b { display:block; font:600 21px/1.35 var(--f); color:${INK}; }
  .bullet span { display:block; font:400 18px/1.5 var(--f); color:${MUTED}; margin-top:3px; }

  .chips { display:flex; flex-wrap:wrap; gap:10px; }
  .chip { padding:9px 15px; border-radius:999px; border:1px solid ${LINE}; background:rgba(255,255,255,.03);
    color:${MUTED}; font:500 17px/1 var(--f); }

  .phone { position:relative; border-radius:52px; padding:11px; flex:none;
    background:linear-gradient(160deg, #33384f, #171a29 45%, #2b3049);
    box-shadow: 0 50px 100px rgba(0,0,0,.62), 0 0 0 1px rgba(255,255,255,.06); }
  .phone > img { display:block; width:100%; border-radius:42px; }
  .phone::after { content:''; position:absolute; inset:11px; border-radius:42px; pointer-events:none;
    box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
  .cap { text-align:center; margin-top:18px; font:500 17px/1.4 var(--f); color:${DIM}; }

  .footer { position:absolute; left:72px; right:72px; bottom:40px; display:flex; align-items:center;
    justify-content:space-between; color:${DIM}; font:500 16px/1 var(--f); }
  .brand { display:flex; align-items:center; gap:11px; color:${INK}; font:700 20px/1 var(--f); letter-spacing:-.3px; }
`;

export function slide(body, { pad = true } = {}) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
<div class="grid-bg"></div>${body}</body></html>`;
}

export const brand = `<div class="brand">
  <span style="width:34px;height:34px;border-radius:10px;background:${alpha('#7070D9', 0.16)};border:1px solid ${alpha('#7070D9', 0.4)};display:flex;align-items:center;justify-content:center">
    ${icon('vault', 20, PRIMARY)}</span>MultiVault</div>`;

export const footer = (right) => `<div class="footer">${brand}<span>${right}</span></div>`;

export const phone = (file, width = 330, caption) => `<div class="col" style="align-items:center">
  <div class="phone" style="width:${width}px"><img src="../../screenshots/${file}.png"></div>
  ${caption ? `<div class="cap" style="max-width:${width + 40}px">${caption}</div>` : ''}
</div>`;

export const bullet = (ic, title, body) => `<div class="bullet">
  <span class="dot">${icon(ic, 19, PRIMARY)}</span>
  <span><b>${title}</b><span>${body}</span></span></div>`;

export const S = { BG, INK, MUTED, DIM, PRIMARY, ACCENT, LINE, CARD };
