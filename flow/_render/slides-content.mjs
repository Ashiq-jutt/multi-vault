import { slide, phone, bullet, footer, brand, S } from './slides.mjs';
import { icon, alpha } from './lib.mjs';

export const slides = [];
const add = (name, body, opts) => slides.push({ name, html: slide(body, opts) });

const PAD = 'padding:72px';

/* ---------------- 01 cover ---------------- */
add('01-cover', `
<div class="wrap" style="${PAD}">
  <div class="col" style="width:690px;justify-content:center;gap:28px">
    <span class="eyebrow">${icon('shield-check', 16, S.PRIMARY)} React Native · NestJS · PostgreSQL</span>
    <h1>One app.<br>Every account.</h1>
    <div class="lead" style="max-width:600px">
      MultiVault is a production-grade mobile workspace for people who run several accounts on the same
      service — personal, work, client — each in its own isolated session, on one phone.
    </div>
    <div class="chips" style="max-width:620px">
      ${['React Native CLI', 'TypeScript', 'NestJS', 'PostgreSQL + Prisma', 'Redis + BullMQ', 'Zustand', 'TanStack Query', 'Reanimated', 'WebSockets', 'Biometrics & Keychain', 'AWS'].map((c) => `<span class="chip">${c}</span>`).join('')}
    </div>
    <div class="row" style="gap:44px;margin-top:8px">
      ${[['21', 'screens'], ['85', 'REST endpoints'], ['23', 'data models'], ['21k', 'lines of TS']].map(([n, l]) => `
        <div class="col"><span style="font:700 40px/1 var(--f);letter-spacing:-1.4px">${n}</span>
        <span class="small" style="margin-top:6px">${l}</span></div>`).join('')}
    </div>
  </div>

  <div style="flex:1;position:relative">
    <div style="position:absolute;left:-10px;top:250px;transform:rotate(-8deg)">${phone('15-onboarding', 258)}</div>
    <div style="position:absolute;left:478px;top:238px;transform:rotate(8deg)">${phone('09-security-center', 258)}</div>
    <div style="position:absolute;left:212px;top:126px;">${phone('01-vault-grid-dark', 318)}</div>
  </div>
</div>
${footer('Multi-account manager · iOS &amp; Android')}`);

/* ---------------- 02 vault ---------------- */
add('02-the-vault', `
<div class="wrap" style="${PAD};align-items:center;gap:64px">
  <div class="col" style="width:640px;gap:26px">
    <span class="eyebrow">01 — The vault</span>
    <h2>Every account,<br>one glance</h2>
    <div class="lead">A single dashboard for every instance you own, grouped by Space and sorted the way you think.</div>
    <div class="bullets" style="margin-top:6px">
      ${bullet('grid', 'Grid and list, instantly', 'FlashList-backed virtualisation keeps scrolling at 60fps with 100+ instances.')}
      ${bullet('layers', 'Spaces as a filter rail', 'Personal, Work, Clients — with live instance counts from the API.')}
      ${bullet('star', 'Favourites, recents, custom order', 'Sort preference is persisted per user in MMKV and synced across devices.')}
      ${bullet('wifi-off', 'Offline-first', 'Cached instances still open with no network; edits queue in an outbox and sync on reconnect.')}
    </div>
  </div>
  <div class="row" style="flex:1;justify-content:center;gap:52px">
    ${phone('01-vault-grid-dark', 330, 'Grid view · dark')}
    ${phone('02-vault-list-light', 330, 'List view · light')}
  </div>
</div>
${footer('Dashboard')}`);

/* ---------------- 03 organise & switch ---------------- */
add('03-organise-and-switch', `
<div class="wrap" style="${PAD};align-items:center;gap:56px">
  <div class="col" style="width:560px;gap:26px">
    <span class="eyebrow">02 — Organise &amp; switch</span>
    <h2>Switch in<br>one tap</h2>
    <div class="lead">The whole point of a multi-account app is never having to sign out. Switching is a first-class gesture, not a settings screen.</div>
    <div class="bullets" style="margin-top:6px">
      ${bullet('zap', 'Quick-switch sheet', 'Reachable from the dashboard and from inside a running instance — recents and favourites first.')}
      ${bullet('search', 'Global instant search', 'Fuzzy matching across instances, account labels, spaces and the service catalogue.')}
      ${bullet('folder', 'Spaces you control', 'Create, rename, recolour, reorder and move instances between contexts.')}
    </div>
  </div>
  <div class="row" style="flex:1;justify-content:center;gap:40px">
    ${phone('03-quick-switch', 300, 'Quick switch')}
    ${phone('04-search', 300, 'Global search')}
    ${phone('05-spaces', 300, 'Spaces')}
  </div>
</div>
${footer('Navigation')}`);

/* ---------------- 04 create flow ---------------- */
add('04-create-flow', `
<div class="wrap" style="${PAD};align-items:center;gap:64px">
  <div class="col" style="width:660px;gap:26px">
    <span class="eyebrow">03 — Onboarding a new account</span>
    <h2>A five-step flow<br>that never oversells</h2>
    <div class="lead">Service → name → space → privacy → review. Every screen states what the platform can and cannot actually do.</div>
    <div class="bullets" style="margin-top:6px">
      ${bullet('check-circle', 'Capability badges from the catalogue', '“Isolated”, “Limited” and “Hand-off” come straight from the service record — a limited service never looks like a fully isolated one.')}
      ${bullet('alert-triangle', 'Limitations shown before you commit', 'The warning about a service’s real constraints appears on the picker, not after the instance exists.')}
      ${bullet('lock', 'Per-instance privacy at creation', 'Biometric gate, private mode, clear-session-on-exit and desktop UA are all set up front.')}
    </div>
  </div>
  <div class="row" style="flex:1;justify-content:center;gap:52px">
    ${phone('06-create-service', 330, 'Step 1 · choose a service')}
    ${phone('07-create-review', 330, 'Step 5 · review')}
  </div>
</div>
${footer('Create instance')}`);

/* ---------------- 05 security ---------------- */
add('05-security', `
<div class="wrap" style="${PAD};align-items:center;gap:64px">
  <div class="col" style="width:660px;gap:26px">
    <span class="eyebrow">04 — Security</span>
    <h2>Built like a vault,<br>not a launcher</h2>
    <div class="lead">A scored Security Center with actionable checks, plus a lock model that survives backgrounding, restarts and idle time.</div>
    <div class="bullets" style="margin-top:6px">
      ${bullet('key', 'PIN + biometrics', 'Face ID / fingerprint enrolment through the OS keystore; the PIN is salted and hashed, never stored in plain text.')}
      ${bullet('lock', 'Policy-driven auto-lock', 'Lock on background, after restart, or after an idle window — enforced by a gate above the navigator.')}
      ${bullet('eye-off', 'Screenshot protection', 'FLAG_SECURE on Android and a secure overlay on iOS, applied only where the platform genuinely supports it.')}
      ${bullet('shield-check', 'No third-party passwords, ever', 'Users sign in on the service’s own page. MultiVault stores no credentials for other services.')}
    </div>
  </div>
  <div class="row" style="flex:1;justify-content:center;gap:52px">
    ${phone('09-security-center', 330, 'Security Center')}
    ${phone('10-app-lock', 330, 'App lock gate')}
  </div>
</div>
${footer('Security')}`);

/* ---------------- 06 runtime ---------------- */
add('06-isolated-runtime', `
<div class="wrap" style="${PAD};align-items:center;gap:64px">
  <div class="col" style="width:660px;gap:26px">
    <span class="eyebrow">05 — The runtime</span>
    <h2>Sessions that<br>stay separate</h2>
    <div class="lead">Each instance runs in its own storage partition, with an LRU pool of warm containers so switching feels instant without leaking memory.</div>
    <div class="bullets" style="margin-top:6px">
      ${bullet('layers', 'Partitioned storage per instance', 'Independent cookies, localStorage, sessionStorage and cache. Signing in to one never signs you in to another.')}
      ${bullet('refresh', 'Warm-container LRU', 'Up to three live containers are kept hot; the least recently used is torn down so memory stays flat at 100+ instances.')}
      ${bullet('trash', 'Honest deletion disclosure', 'The app reports exactly what was erased on-device and on the server — and says plainly what it does not control.')}
      ${bullet('external-link', 'Graceful hand-off', 'Where a service cannot legitimately be isolated, the app says so and hands off to the official app instead of faking it.')}
    </div>
  </div>
  <div class="row" style="flex:1;justify-content:center;gap:52px">
    ${phone('08-instance-runtime', 330, 'Isolated instance runtime')}
    ${phone('16-delete-disclosure', 330, 'Destructive-action disclosure')}
  </div>
</div>
${footer('Runtime')}`);

/* ---------------- 07 account control ---------------- */
add('07-account-control', `
<div class="wrap" style="${PAD};align-items:center;gap:52px">
  <div class="col" style="width:560px;gap:26px">
    <span class="eyebrow">06 — Account control</span>
    <h2>Auditable<br>by default</h2>
    <div class="lead">Device management, a full activity log and subscription limits — all served by the NestJS API and enforced on both sides.</div>
    <div class="bullets" style="margin-top:6px">
      ${bullet('pulse', 'Immutable activity log', 'Sign-ins, instance changes, device events and security actions, retained 90 days then purged by a scheduled job.')}
      ${bullet('smartphone', 'Sessions you can revoke', 'Per-device refresh-token sessions with one-tap revoke and “sign out everywhere”.')}
      ${bullet('credit-card', 'Plan limits enforced server-side', 'Instance, space and device caps come from a PlanLimit table, so the client can never talk itself into more.')}
    </div>
  </div>
  <div class="row" style="flex:1;justify-content:center;gap:34px">
    ${phone('11-activity', 288, 'Activity log')}
    ${phone('12-devices', 288, 'Devices &amp; sessions')}
    ${phone('13-subscription', 288, 'Plan &amp; usage')}
  </div>
</div>
${footer('Account')}`);

/* ---------------- 08 design system ---------------- */
{
  const sw = (hex, name) => `<div class="col" style="gap:9px">
    <div style="width:104px;height:74px;border-radius:14px;background:${hex};border:1px solid rgba(255,255,255,.08)"></div>
    <div style="font:600 15px/1 var(--f)">${name}</div>
    <div style="font:400 13px/1 var(--f);color:${S.DIM};font-family:Menlo,monospace">${hex}</div></div>`;
  const type = (label, css, sample) => `<div class="row" style="gap:26px;align-items:baseline;padding:11px 0;border-bottom:1px solid ${S.LINE}">
    <span style="width:150px;color:${S.DIM};font:500 15px/1 var(--f)">${label}</span>
    <span style="${css}">${sample}</span></div>`;
  add('08-design-system', `
<div class="wrap col" style="${PAD};gap:34px">
  <div class="row" style="justify-content:space-between;align-items:flex-end">
    <div class="col" style="gap:16px">
      <span class="eyebrow">07 — Design system</span>
      <h2 style="font-size:46px">One token set, zero hardcoded hex</h2>
    </div>
    <div class="small" style="max-width:430px;text-align:right">Colour, type, spacing, radius, elevation and motion are defined once and consumed through a themed provider. Light and dark are the same components.</div>
  </div>

  <div class="row" style="gap:34px;align-items:stretch;flex:1">
    <div class="col" style="flex:1.15;gap:20px;background:${S.CARD};border:1px solid ${S.LINE};border-radius:22px;padding:28px">
      <div style="font:600 19px/1 var(--f)">Palette</div>
      <div class="row" style="gap:14px;flex-wrap:wrap">
        ${sw('#5B5BD6', 'primary')}${sw('#7070D9', 'primary dark')}${sw('#F59E0B', 'accent')}
        ${sw('#059669', 'success')}${sw('#F97316', 'warning')}${sw('#DC2626', 'danger')}
      </div>
      <div style="font:600 19px/1 var(--f);margin-top:6px">Surfaces</div>
      <div class="row" style="gap:14px;flex-wrap:wrap">
        ${sw('#F8F9FC', 'bg light')}${sw('#FFFFFF', 'surface light')}${sw('#0E101A', 'bg dark')}
        ${sw('#191C2A', 'surface dark')}${sw('#282C3D', 'raised dark')}${sw('#2E3245', 'border dark')}
      </div>
      <div class="row" style="gap:10px;flex-wrap:wrap;margin-top:8px">
        ${['4pt spacing grid', 'radius xs→pill', '5 elevation levels', '3 spring presets', 'reduce-motion aware', 'AA contrast'].map((c) => `<span class="chip" style="font-size:15px;padding:7px 13px">${c}</span>`).join('')}
      </div>

      <div style="font:600 19px/1 var(--f);margin-top:14px">Primitives</div>
      <div class="row" style="gap:12px;flex-wrap:wrap;align-items:center">
        <span style="padding:13px 22px;border-radius:12px;background:#5B5BD6;color:#fff;font:600 16px/1 var(--f)">Create instance</span>
        <span style="padding:13px 22px;border-radius:12px;background:#282C3D;border:1px solid #3D4257;color:#F8F9FC;font:600 16px/1 var(--f)">Secondary</span>
        <span style="padding:13px 18px;border-radius:12px;color:#7070D9;font:600 16px/1 var(--f)">Ghost</span>
        <span style="padding:13px 22px;border-radius:12px;background:#DC2626;color:#fff;font:600 16px/1 var(--f)">Delete</span>
      </div>
      <div class="row" style="gap:10px;flex-wrap:wrap;align-items:center">
        ${[['Isolated', '#059669', 'rgba(52,211,153,.16)'], ['Limited', '#FB923C', 'rgba(251,146,60,.16)'], ['Hand-off', '#9DA2B8', '#0A0C14'], ['This device', '#34D399', 'rgba(52,211,153,.16)'], ['PRO plan', '#7070D9', 'rgba(112,112,217,.16)'], ['3', '#F87171', 'rgba(248,113,113,.16)']]
          .map(([l, c, bg]) => `<span style="padding:5px 11px;border-radius:999px;background:${bg};color:${c};font:400 14px/1.35 var(--f)">${l}</span>`).join('')}
        <span style="width:48px;height:29px;border-radius:999px;background:#5B5BD6;position:relative;display:inline-block">
          <i style="position:absolute;top:2.5px;left:21.5px;width:24px;height:24px;border-radius:12px;background:#fff"></i></span>
        <span style="width:48px;height:29px;border-radius:999px;background:#3D4257;position:relative;display:inline-block">
          <i style="position:absolute;top:2.5px;left:2.5px;width:24px;height:24px;border-radius:12px;background:#fff"></i></span>
        <span style="display:inline-flex;background:#0A0C14;border-radius:12px;padding:4px">
          ${['Custom', 'Recent', 'A–Z'].map((l, i) => `<span style="padding:7px 16px;border-radius:9px;font:500 14px/1.3 var(--f);${i === 1 ? 'background:#191C2A;color:#F8F9FC' : 'color:#9DA2B8'}">${l}</span>`).join('')}
        </span>
      </div>

      <div style="font:600 19px/1 var(--f);margin-top:14px">Elevation</div>
      <div class="row" style="gap:16px">
        ${[[1, '0 1px 3px'], [2, '0 2px 6px'], [3, '0 6px 14px'], [4, '0 12px 28px']].map(([lvl, css]) => `
          <div class="col" style="flex:1;gap:9px;align-items:center">
            <div style="width:100%;height:60px;border-radius:14px;background:#191C2A;border:1px solid #2E3245;box-shadow:${css} rgba(0,0,0,.55)"></div>
            <span style="font:500 14px/1 var(--f);color:${S.DIM}">level ${lvl}</span>
          </div>`).join('')}
      </div>
    </div>

    <div class="col" style="flex:1;gap:14px;background:${S.CARD};border:1px solid ${S.LINE};border-radius:22px;padding:28px">
      <div style="font:600 19px/1 var(--f)">Type scale</div>
      <div class="col">
        ${type('displayLarge 34', 'font:700 34px/1 var(--f);letter-spacing:-.6px', 'Your vault')}
        ${type('display 28', 'font:700 28px/1 var(--f);letter-spacing:-.4px', 'Security Center')}
        ${type('title 22', 'font:600 22px/1 var(--f);letter-spacing:-.3px', 'Choose a service')}
        ${type('heading 18', 'font:600 18px/1 var(--f)', 'Isolated session')}
        ${type('subheading 16', 'font:500 16px/1 var(--f)', 'WhatsApp Work')}
        ${type('body 16', 'font:400 16px/1 var(--f)', 'Each instance stays separate.')}
        ${type('label 14', 'font:500 14px/1 var(--f)', 'Instance name')}
        ${type('caption 12', `font:400 12px/1 var(--f);color:${S.MUTED}`, '4m ago · Work')}
        ${type('overline 11', `font:600 11px/1 var(--f);letter-spacing:.8px;text-transform:uppercase;color:${S.DIM}`, 'Recommended')}
        ${type('mono 13', `font:400 13px/1 Menlo,monospace;color:${S.MUTED}`, 'partition mv_9f2c…a71b')}
      </div>

      <div style="font:600 19px/1 var(--f);margin-top:12px">Spacing — 4pt grid</div>
      <div class="row" style="gap:12px;align-items:flex-end">
        ${[['xs', 4], ['sm', 8], ['md', 12], ['base', 16], ['lg', 20], ['xl', 24], ['xxl', 32], ['xxxl', 40], ['huge', 56]].map(([n, v]) => `
          <div class="col" style="gap:8px;align-items:center">
            <div style="width:${v}px;height:${v}px;border-radius:3px;background:${S.PRIMARY};opacity:.85"></div>
            <span style="font:500 12px/1 var(--f);color:${S.DIM}">${n}</span>
          </div>`).join('')}
      </div>

      <div style="font:600 19px/1 var(--f);margin-top:14px">Radius</div>
      <div class="row" style="gap:12px">
        ${[['xs', 4], ['sm', 8], ['md', 12], ['lg', 16], ['xl', 20], ['xxl', 28], ['pill', 999]].map(([n, v]) => `
          <div class="col" style="flex:1;gap:8px;align-items:center">
            <div style="width:100%;height:46px;border-radius:${v}px;background:#191C2A;border:1px solid #3D4257"></div>
            <span style="font:500 12px/1 var(--f);color:${S.DIM}">${n}</span>
          </div>`).join('')}
      </div>
    </div>
  </div>
</div>
${footer('Design system')}`);
}

/* ---------------- 09 architecture ---------------- */
{
  const box = (title, sub, items, tint) => `<div class="col" style="flex:1;background:${S.CARD};border:1px solid ${tint ? alpha(tint, 0.4) : S.LINE};
    border-radius:20px;padding:24px;gap:14px">
    <div class="row" style="gap:12px">
      <span style="width:38px;height:38px;border-radius:11px;background:${alpha(tint, 0.16)};border:1px solid ${alpha(tint, 0.36)};display:flex;align-items:center;justify-content:center">${icon(sub.ic, 20, tint)}</span>
      <div class="col"><span style="font:600 21px/1.2 var(--f)">${title}</span>
      <span style="font:400 15px/1.2 var(--f);color:${S.DIM};margin-top:4px">${sub.text}</span></div>
    </div>
    <div class="col" style="gap:8px">
      ${items.map((i) => `<div class="row" style="gap:9px"><span style="width:5px;height:5px;border-radius:3px;background:${tint};flex:none"></span>
        <span style="font:400 16px/1.4 var(--f);color:${S.MUTED}">${i}</span></div>`).join('')}
    </div>
  </div>`;
  const arrow = `<div class="col" style="align-items:center;justify-content:center;width:74px;gap:8px">
    <svg width="60" height="18" viewBox="0 0 60 18"><path d="M2 9h50M46 3l7 6-7 6" fill="none" stroke="${S.PRIMARY}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span style="font:500 13px/1 var(--f);color:${S.DIM}">HTTPS</span></div>`;
  add('09-architecture', `
<div class="wrap col" style="${PAD};gap:30px;padding-bottom:132px;justify-content:space-between">
  <div class="row" style="justify-content:space-between;align-items:flex-end">
    <div class="col" style="gap:16px">
      <span class="eyebrow">08 — Architecture</span>
      <h2 style="font-size:46px">Modular front to back</h2>
    </div>
    <div class="small" style="max-width:470px;text-align:right">Feature-sliced React Native app, a NestJS API split into 17 domain modules, and a worker tier for anything that must not block a request.</div>
  </div>

  <div class="row" style="gap:0;align-items:stretch">
    ${box('React Native app', { ic: 'smartphone', text: 'TypeScript · iOS + Android' }, [
      'Feature-sliced screens + design system',
      'TanStack Query with persisted cache',
      'Zustand for auth, lock, UI and outbox',
      'MMKV + Keychain/Keystore',
      'Instance runtime: partitioned WebViews',
    ], '#7070D9')}
    ${arrow}
    ${box('NestJS API', { ic: 'globe', text: '85 REST endpoints · WebSockets' }, [
      'Auth, MFA, sessions, devices',
      'Instances, spaces, services catalogue',
      'Sharing, sync, backups, subscriptions',
      'Activity + immutable audit log',
      'Idempotency keys on every mutation',
    ], '#0EA5E9')}
    ${arrow}
    ${box('Data &amp; workers', { ic: 'layers', text: 'PostgreSQL · Redis · queues' }, [
      'Prisma schema — 23 models, migrated',
      'Redis cache + rate limiting',
      'BullMQ jobs: retention, notifications',
      'Encrypted session blobs (E2E, opaque)',
      'Nightly backups + restore path',
    ], '#10B981')}
  </div>

  <div class="col" style="gap:16px;background:rgba(255,255,255,.025);border:1px solid ${S.LINE};border-radius:20px;padding:26px 28px">
    <div class="row" style="justify-content:space-between;align-items:baseline">
      <span style="font:600 20px/1 var(--f)">Lifecycle of one mutation</span>
      <span style="font:400 15px/1 var(--f);color:${S.DIM}">e.g. “rename this instance”, tapped while offline</span>
    </div>
    <div class="row" style="gap:0;align-items:stretch">
      ${[
        ['edit', 'Optimistic UI', 'TanStack Query cache updated instantly'],
        ['cloud-off', 'Outbox', 'Queued in MMKV, retried with backoff'],
        ['upload', 'PATCH /v1/instances/:id', 'Idempotency-Key prevents duplicates'],
        ['shield-check', 'Guards', 'JWT · device session · plan limits · throttle'],
        ['layers', 'Service + Prisma tx', 'Row updated, ActivityEvent + AuditLog written'],
        ['zap', 'Realtime fan-out', 'WebSocket push to the user’s other devices'],
      ].map(([ic, t, d], i, arr) => `
        <div class="row" style="flex:1;align-items:stretch">
          <div class="col" style="flex:1;gap:8px">
            <div class="row" style="gap:9px">${icon(ic, 17, i === arr.length - 1 ? S.ACCENT : S.PRIMARY)}
              <span style="font:600 16px/1.25 var(--f)">${t}</span></div>
            <span style="font:400 14px/1.45 var(--f);color:${S.DIM};padding-right:14px">${d}</span>
          </div>
          ${i < arr.length - 1 ? `<div style="width:1px;background:${S.LINE};margin:0 16px 0 2px"></div>` : ''}
        </div>`).join('')}
    </div>
  </div>

  <div class="row" style="gap:20px;align-items:stretch">
    ${[
      ['lock', 'Zero-knowledge sync', 'Session blobs are encrypted on the device. The server stores ciphertext it cannot read.'],
      ['shield-check', 'Defence in depth', 'Argon2 password hashing, rotating refresh tokens, TLS pinning, strict CORS and per-route throttling.'],
      ['cloud', 'Offline-first client', 'Every mutation goes through an outbox with retry and conflict resolution on reconnect.'],
      ['pulse', 'Observable', 'Structured logging, health probes and error tracking wired from day one.'],
    ].map(([ic, t, d]) => `<div class="col" style="flex:1;gap:11px;background:rgba(255,255,255,.025);border:1px solid ${S.LINE};border-radius:18px;padding:24px;justify-content:center">
      <div class="row" style="gap:11px">${icon(ic, 19, S.ACCENT)}<span style="font:600 18px/1 var(--f)">${t}</span></div>
      <span style="font:400 15px/1.5 var(--f);color:${S.DIM}">${d}</span></div>`).join('')}
  </div>
</div>
${footer('System design')}`);
}

/* ---------------- 10 scope ---------------- */
{
  const stat = (n, l, sub) => `<div class="col" style="flex:1;gap:8px;background:${S.CARD};border:1px solid ${S.LINE};border-radius:20px;padding:26px">
    <span style="font:700 44px/1 var(--f);letter-spacing:-1.6px;color:${S.INK}">${n}</span>
    <span style="font:600 17px/1 var(--f)">${l}</span>
    <span style="font:400 14px/1.4 var(--f);color:${S.DIM}">${sub}</span></div>`;
  add('10-scope', `
<div class="wrap col" style="${PAD};gap:30px;padding-bottom:132px;justify-content:space-between">
  <div class="row" style="justify-content:space-between;align-items:flex-end">
    <div class="col" style="gap:16px">
      <span class="eyebrow">09 — Scope delivered</span>
      <h2 style="font-size:46px">What shipped</h2>
    </div>
    <div class="small" style="max-width:450px;text-align:right">Product architecture, UX, design system, mobile app, API, database and security model — delivered as one coherent codebase.</div>
  </div>

  <div class="row" style="gap:20px">
    ${stat('21', 'Screens', 'Auth, onboarding, vault, runtime, security, billing')}
    ${stat('85', 'REST endpoints', 'Across 15 controllers and 17 domain modules')}
    ${stat('23', 'Prisma models', 'With migrations, seeds and a service catalogue')}
    ${stat('21k', 'Lines of TypeScript', 'Strict mode, no implicit any, lint-clean')}
  </div>

  <div class="row" style="gap:20px;align-items:stretch">
    <div class="col" style="flex:1;background:${S.CARD};border:1px solid ${S.LINE};border-radius:22px;padding:28px;gap:16px">
      <div style="font:600 20px/1 var(--f)">Mobile</div>
      ${['Design system: 16 primitives + 66 hand-drawn icons', 'React Navigation stack + tabs with a centre FAB', 'Instance runtime with LRU warm-container pool', 'Biometric gate, PIN, auto-lock policy engine', 'Offline outbox with retry and conflict handling', 'Deep links, push notifications, haptics', 'Reduce-motion and screen-reader support', 'Skeletons, empty, error and offline states for every list', 'Jest + Testing Library unit tests on the runtime and URL rules'].map((i) => `
        <div class="row" style="gap:11px;align-items:flex-start">${icon('check', 17, '#10B981')}
        <span style="font:400 17px/1.45 var(--f);color:${S.MUTED}">${i}</span></div>`).join('')}
    </div>
    <div class="col" style="flex:1;background:${S.CARD};border:1px solid ${S.LINE};border-radius:22px;padding:28px;gap:16px">
      <div style="font:600 20px/1 var(--f)">Backend &amp; platform</div>
      ${['JWT auth with rotating refresh tokens + MFA', 'Device and session management with revocation', 'Service catalogue with per-service capability metadata', 'Sharing with permissions, expiry and access logs', 'Encrypted backup, restore and cross-device sync', 'BullMQ workers for retention and notifications', 'Realtime gateway for cross-device instance updates', 'Idempotent mutations and structured error contracts', 'Docker Compose dev stack, deploy-ready Dockerfile'].map((i) => `
        <div class="row" style="gap:11px;align-items:flex-start">${icon('check', 17, '#10B981')}
        <span style="font:400 17px/1.45 var(--f);color:${S.MUTED}">${i}</span></div>`).join('')}
    </div>
    <div class="col" style="width:400px;background:linear-gradient(160deg, rgba(112,112,217,.18), rgba(112,112,217,.05));border:1px solid rgba(112,112,217,.34);border-radius:22px;padding:32px;gap:26px">
      <div style="font:600 20px/1 var(--f)">The hard part</div>
      <div style="font:400 17px/1.55 var(--f);color:${S.MUTED}">
        Multi-account tooling lives close to a line it must not cross. This build stays on the right side of it:
      </div>
      ${['No repackaging or cloning of third-party apps', 'No root, no sandbox bypass, no MFA bypass', 'No third-party passwords stored, ever', 'Platform limits stated in the UI, before the user commits'].map((i) => `
        <div class="row" style="gap:11px;align-items:flex-start">${icon('shield-check', 17, S.ACCENT)}
        <span style="font:400 16px/1.45 var(--f);color:${S.MUTED}">${i}</span></div>`).join('')}
    </div>
  </div>
</div>
${footer('Scope')}`);
}
