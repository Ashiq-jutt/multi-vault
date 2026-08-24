import { icon, alpha } from './lib.mjs';

const PRIMARY = '#7070D9';
const ACCENT = '#FBBF24';
const INK = '#F8F9FC';
const MUTED = '#9DA2B8';
const DIM = '#717892';
const LINE = '#252941';

/* The phone sits at the SAME position in every scene, so cross-fading between
   scenes reads as the app being used rather than as a slideshow. */
const PHONE_W = 372;
const PHONE_X = 1240;
const PHONE_Y = 137;

const CSS = `
  :root { --f: -apple-system, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif; }
  * { box-sizing: border-box; margin: 0; -webkit-font-smoothing: antialiased; }
  html, body { width: 1920px; height: 1080px; overflow: hidden; }
  body {
    background:
      radial-gradient(980px 560px at 78% -10%, rgba(112,112,217,0.20), transparent 62%),
      radial-gradient(700px 460px at 2% 108%, rgba(251,191,36,0.09), transparent 60%),
      #0B0D16;
    color: ${INK}; font-family: var(--f); position: relative;
  }
  .grid-bg { position:absolute; inset:0;
    background-image:linear-gradient(${LINE} 1px, transparent 1px), linear-gradient(90deg, ${LINE} 1px, transparent 1px);
    background-size:64px 64px; opacity:.20;
    mask-image:radial-gradient(880px 640px at 42% 48%, #000 28%, transparent 76%); }
  .col { display:flex; flex-direction:column; }
  .row { display:flex; align-items:center; }

  .copy { position:absolute; left:126px; top:0; height:1080px; width:1010px;
    display:flex; flex-direction:column; justify-content:center; gap:22px; }
  .step { display:inline-flex; align-items:center; gap:10px; align-self:flex-start;
    padding:9px 17px; border-radius:999px; background:rgba(112,112,217,.14);
    border:1px solid rgba(112,112,217,.34); color:${PRIMARY};
    font:600 17px/1 var(--f); letter-spacing:.10em; text-transform:uppercase; }
  h1 { font:700 84px/1.02 var(--f); letter-spacing:-2.6px; }
  h2 { font:700 62px/1.06 var(--f); letter-spacing:-1.8px; }
  .sub { font:400 29px/1.45 var(--f); color:${MUTED}; max-width:860px; }

  .phone { position:absolute; left:${PHONE_X}px; top:${PHONE_Y}px; width:${PHONE_W}px;
    border-radius:52px; padding:11px;
    background:linear-gradient(160deg, #33384f, #171a29 45%, #2b3049);
    box-shadow: 0 50px 110px rgba(0,0,0,.66), 0 0 0 1px rgba(255,255,255,.06); }
  .phone > img { display:block; width:100%; border-radius:42px; }
  .phone::after { content:''; position:absolute; inset:11px; border-radius:42px;
    pointer-events:none; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }

  .brand { position:absolute; left:126px; bottom:64px; display:flex; align-items:center;
    gap:12px; color:${INK}; font:700 24px/1 var(--f); letter-spacing:-.3px; }
  .chips { display:flex; flex-wrap:wrap; gap:12px; max-width:900px; }
  .chip { padding:11px 19px; border-radius:999px; border:1px solid ${LINE};
    background:rgba(255,255,255,.03); color:${MUTED}; font:500 21px/1 var(--f); }
`;

const brand = `<div class="brand">
  <span style="width:40px;height:40px;border-radius:12px;background:${alpha('#7070D9', 0.16)};
    border:1px solid ${alpha('#7070D9', 0.4)};display:flex;align-items:center;justify-content:center">
    ${icon('vault', 23, PRIMARY)}</span>MultiVault</div>`;

/* Each scene is rendered twice: a `bg` layer (gradient, grid, device, wordmark)
   and a transparent `tx` layer (just the copy). The encoder dissolves the device
   slowly and swaps the copy quickly, so headlines never double-expose. */
const LAYER_CSS = {
  bg: `.copy, .brand { display:none !important; }`,
  tx: `html, body { background:transparent !important; }
       .grid-bg, .phone, .brand { display:none !important; }`,
  // The wordmark is identical in every scene, so it is drawn once as a static
  // overlay — inside the background layer the push-in would make it ghost
  // against itself during a cross-dissolve.
  brand: `html, body { background:transparent !important; }
          .grid-bg, .phone, .copy { display:none !important; }`,
};

const page = (body, layer) =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${LAYER_CSS[layer]}</style></head><body>
<div class="grid-bg"></div>${body}${brand}</body></html>`;

const scene = (step, title, sub, shot) => (layer) => page(`
  <div class="copy">
    <span class="step">${step}</span>
    <h2>${title}</h2>
    <div class="sub">${sub}</div>
  </div>
  <div class="phone"><img src="../../screenshots/${shot}.png"></div>`, layer);

/* seconds each scene holds, before cross-fades are subtracted */
export const SCENES = [
  { name: 'v01-title', hold: 3.2, html: (layer) => page(`
    <div class="copy" style="width:1400px;gap:30px">
      <span class="step">${icon('shield-check', 16, PRIMARY)} React Native · NestJS · PostgreSQL</span>
      <h1>One app.<br>Every account.</h1>
      <div class="sub" style="max-width:1080px;font-size:31px">
        A multi-account workspace where every account keeps its own isolated session — and switching takes one tap.
      </div>
    </div>`, layer) },

  { name: 'v02-onboarding', hold: 3.3, html: scene('01 — The promise', 'Separate by design',
    'Every instance gets its own cookies, storage and login session.', '15-onboarding') },

  { name: 'v03-lock', hold: 3.2, html: scene('02 — Getting in', 'Locked by default',
    'PIN or Face ID, with auto-lock on background, restart and idle.', '10-app-lock') },

  { name: 'v04-vault', hold: 3.4, html: scene('03 — The vault', 'Every account, one glance',
    'Grouped into Spaces, sorted the way you think, smooth past 100 instances.', '01-vault-grid-dark') },

  { name: 'v05-list', hold: 3.1, html: scene('04 — Your view', 'Grid or list. Light or dark.',
    'One token set drives both themes — the components never change.', '02-vault-list-light') },

  { name: 'v06-switch', hold: 3.3, html: scene('05 — Switching', 'One tap, any account',
    'Recents and favourites, reachable from anywhere in the app.', '03-quick-switch') },

  { name: 'v07-search', hold: 3.0, html: scene('06 — Finding', 'Instant global search',
    'Instances, account labels, spaces and the service catalogue.', '04-search') },

  { name: 'v08-spaces', hold: 3.0, html: scene('07 — Organising', 'Spaces keep work apart',
    'Personal, Work, Clients — create, recolour, reorder, move.', '05-spaces') },

  { name: 'v09-create', hold: 3.4, html: scene('08 — Adding an account', 'Five honest steps',
    'Every service states exactly how far it can actually be isolated.', '06-create-service') },

  { name: 'v10-review', hold: 3.4, html: scene('09 — Before you commit', 'What it will not do',
    'Real limitations shown on the way in — never in a support article later.', '07-create-review') },

  { name: 'v11-runtime', hold: 3.5, html: scene('10 — The runtime', 'Sessions that stay separate',
    'Own storage partition per instance, with warm containers for instant switching.', '08-instance-runtime') },

  { name: 'v12-delete', hold: 3.2, html: scene('11 — Destructive actions', 'Disclosed precisely',
    'What was erased here, what left our servers, and what we never touched.', '16-delete-disclosure') },

  { name: 'v13-security', hold: 3.4, html: scene('12 — Security', 'Scored, not vague',
    'A checklist of the things that would actually make the account stronger.', '09-security-center') },

  { name: 'v14-activity', hold: 3.1, html: scene('13 — Accountability', 'Every event, logged',
    'Sign-ins, instance changes and security events — purged after 90 days.', '11-activity') },

  { name: 'v15-devices', hold: 3.1, html: scene('14 — Devices', 'Revoke anything, anywhere',
    'Per-device sessions, and an honest note about what this list does not cover.', '12-devices') },

  { name: 'v16-plans', hold: 3.0, html: scene('15 — Plans', 'Limits the client cannot fake',
    'Instance, space and device caps are enforced server-side.', '13-subscription') },

  { name: 'v17-end', hold: 3.8, html: (layer) => page(`
    <div class="copy" style="width:1500px;gap:32px">
      <span class="step">Built end to end</span>
      <h1 style="font-size:70px">21 screens. 85 endpoints.<br>23 data models.</h1>
      <div class="chips">
        ${['React Native', 'TypeScript', 'NestJS', 'PostgreSQL + Prisma', 'Redis + BullMQ', 'WebSockets', 'Biometrics', 'E2E encrypted sync']
          .map((c) => `<span class="chip">${c}</span>`).join('')}
      </div>
      <div class="sub" style="font-size:26px;color:${DIM};max-width:1100px">
        Product architecture, UX, design system, mobile app, API, database and security model — one coherent codebase.
      </div>
    </div>`, layer) },
];
