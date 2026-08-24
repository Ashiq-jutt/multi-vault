import { icon, avatar, badge, tabBar, page, light, dark, alpha } from './lib.mjs';

const S = { xxs: 2, xs: 4, sm: 8, md: 12, base: 16, lg: 20, xl: 24, xxl: 32 };

/* ---------- shared demo data (mirrors backend/prisma/seed.ts) ---------- */

const SPACES = [
  { name: 'Personal', icon: 'user', color: '#5B5BD6', count: 4 },
  { name: 'Work', icon: 'briefcase', color: '#0EA5E9', count: 5 },
  { name: 'Clients', icon: 'users', color: '#10B981', count: 3 },
  { name: 'Social', icon: 'heart', color: '#EC4899', count: 2 },
  { name: 'Finance', icon: 'credit-card', color: '#F59E0B', count: 1 },
];

const INSTANCES = [
  { label: 'WhatsApp Work', service: 'WhatsApp', account: '+1 415 555-0142', icon: 'message-circle', color: '#10B981', last: '4m ago', fav: true, warm: true, limit: ['Limited', 'warning'] },
  { label: 'Studio', service: 'Instagram', account: '@studio.raman', icon: 'camera', color: '#EC4899', last: '22m ago', fav: true, warm: true },
  { label: 'Work mail', service: 'Gmail', account: 'priya@northwind.co', icon: 'mail', color: '#EF4444', last: '1h ago' },
  { label: 'Recruiting', service: 'LinkedIn', account: 'Priya Raman', icon: 'briefcase', color: '#0EA5E9', last: 'Yesterday' },
  { label: 'Northwind', service: 'X', account: '@northwind_co', icon: 'hash', color: '#6366F1', last: '2d ago', locked: true },
  { label: 'Acme portal', service: 'Custom web service', account: 'portal.acme.com', icon: 'globe', color: '#F59E0B', last: '3d ago' },
  { label: 'Personal mail', service: 'Gmail', account: 'priya.raman@gmail.com', icon: 'mail', color: '#8B5CF6', last: '4d ago' },
  { label: 'Side project', service: 'Custom web service', account: 'app.tinyforge.dev', icon: 'globe', color: '#14B8A6', last: '1w ago' },
];

/* ---------- component helpers ---------- */

const star = (t, on) => icon('star', 18, on ? t.accent : t.textTertiary, { fill: on });

function statusRow(t, ins) {
  const bits = [];
  if (ins.locked) bits.push(icon('lock', 12, t.textTertiary, { stroke: 1.8 }));
  if (ins.warm) bits.push(`<span style="width:6px;height:6px;border-radius:3px;background:${t.success};flex:none"></span>`);
  bits.push(`<span class="t-caption ter clip">${ins.last}</span>`);
  return `<div class="row" style="gap:4px;margin-top:4px;min-width:0">${bits.join('')}</div>`;
}

function gridCard(t, ins) {
  return `<div class="card col" style="min-height:148px">
    <div class="row" style="justify-content:space-between;align-items:flex-start">
      ${avatar(t, ins.icon, ins.color, 44)}${star(t, ins.fav)}
    </div>
    <div class="t-subheading clip" style="margin-top:12px">${ins.label}</div>
    <div class="t-caption sec clip" style="margin-top:2px">${ins.account}</div>
    <div class="row" style="margin-top:8px;justify-content:space-between;gap:6px">
      ${statusRow(t, ins)}${ins.limit ? badge(t, ins.limit[0], ins.limit[1]) : ''}
    </div>
  </div>`;
}

function listCard(t, ins) {
  return `<div class="card row" style="gap:0">
    ${avatar(t, ins.icon, ins.color, 40)}
    <div class="flex col" style="margin-left:12px">
      <div class="row" style="gap:6px">
        <div class="t-subheading clip flex">${ins.label}</div>
        ${ins.limit ? badge(t, ins.limit[0], ins.limit[1]) : ''}
      </div>
      <div class="t-caption sec clip">${ins.service}${ins.account ? ` · ${ins.account}` : ''}</div>
      ${statusRow(t, ins)}
    </div>
    ${star(t, ins.fav)}
  </div>`;
}

function spaceRail(t, activeIdx = -1) {
  const chip = (label, count, color, ic, on) => `<div class="chip" style="${on ? `background:${color};border-color:${color};color:${t.onPrimary}` : `color:${t.text}`}">
    ${icon(ic, 15, on ? t.onPrimary : color)}
    <span style="margin-left:6px">${label}</span>
    <span class="n" style="${on ? 'background:rgba(255,255,255,.22);color:#fff' : ''}">${count}</span>
  </div>`;
  const total = SPACES.reduce((n, s) => n + s.count, 0);
  return `<div class="row" style="gap:8px;padding:4px 0;overflow:hidden">
    ${chip('All', total, t.primary, 'layers', activeIdx === -1)}
    ${SPACES.map((s, i) => chip(s.name, s.count, s.color, s.icon, i === activeIdx)).join('')}
  </div>`;
}

function dashHeader(t, { view = 'grid', sort = 0, name = 'Priya', greet = 'Good morning' } = {}) {
  const seg = ['Custom', 'Recent', 'A–Z'];
  return `<div class="pad" style="padding-top:8px">
    <div class="row">
      <div class="flex col">
        <span class="t-caption sec">${greet}</span>
        <span class="t-display clip">${name}</span>
      </div>
      <div class="iconbtn">${icon('search', 20, t.text)}</div>
      <div class="iconbtn" style="margin-left:8px">${icon('zap', 20, t.primary)}</div>
    </div>
    <div style="margin-top:16px">${spaceRail(t)}</div>
    <div class="row" style="margin-top:16px">
      <div class="seg flex">${seg.map((l, i) => `<div class="${i === sort ? 'on' : ''}">${l}</div>`).join('')}</div>
      <div class="iconbtn" style="margin-left:8px">${icon(view === 'grid' ? 'list' : 'grid', 18, t.text)}</div>
    </div>
  </div>`;
}

function listRow(t, { title, subtitle, ic, right, chevron, iconColor }) {
  return `<div class="listrow">
    ${ic ? `<div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;flex:none">${icon(ic, 20, iconColor || t.textSecondary)}</div>` : ''}
    <div class="flex col">
      <span class="t-body clip">${title}</span>
      ${subtitle ? `<span class="t-caption sec" style="margin-top:1px">${subtitle}</span>` : ''}
    </div>
    ${right || ''}
    ${chevron ? icon('chevron-right', 18, t.textTertiary) : ''}
  </div>`;
}

const sw = (t, on) => `<div class="switch" style="background:${on ? t.primary : t.borderStrong}"><i style="left:${on ? 21.5 : 2.5}px"></i></div>`;

/* ---------- screens ---------- */

export const screens = [];
const add = (name, t, body, opts) => screens.push({ name, html: page(t, body, opts) });

/* 01 — Vault, grid, dark */
add('01-vault-grid-dark', dark, `
<div class="content">
  ${dashHeader(dark, { view: 'grid', sort: 1 })}
  <div style="display:flex;flex-wrap:wrap;padding:8px 12px 0">
    ${INSTANCES.slice(0, 6).map((i) => `<div style="width:50%;padding:4px">${gridCard(dark, i)}</div>`).join('')}
  </div>
</div>
${tabBar(dark, 'Vault')}`);

/* 02 — Vault, list, light */
add('02-vault-list-light', light, `
<div class="content">
  ${dashHeader(light, { view: 'list', sort: 2, greet: 'Good afternoon' })}
  <div style="padding:8px 16px 0;display:flex;flex-direction:column;gap:8px">
    ${INSTANCES.slice(0, 6).map((i) => listCard(light, i)).join('')}
  </div>
</div>
${tabBar(light, 'Vault')}`, { time: '14:08' });

/* 03 — Quick switch sheet over the dashboard */
{
  const t = dark;
  const qs = (ins) => `<div class="row" style="padding:10px 20px;gap:12px">
    ${avatar(t, ins.icon, ins.color, 36)}
    <div class="flex col">
      <span class="t-body clip">${ins.label}</span>
      <span class="t-caption sec clip">${ins.service} · ${ins.account}</span>
    </div>
    ${ins.warm ? `<span style="width:6px;height:6px;border-radius:3px;background:${t.success}"></span>` : ''}
  </div>`;
  add('03-quick-switch', t, `
<div class="content">
  ${dashHeader(t, { view: 'grid', sort: 1 })}
  <div style="display:flex;flex-wrap:wrap;padding:8px 12px 0">
    ${INSTANCES.slice(0, 4).map((i) => `<div style="width:50%;padding:4px">${gridCard(t, i)}</div>`).join('')}
  </div>
</div>
${tabBar(t, 'Vault')}
<div class="scrim"></div>
<div class="sheet" style="height:560px">
  <div class="grabber"></div>
  <div style="padding:0 20px 12px">
    <div class="t-title">Quick switch</div>
    <div class="t-bodySmall sec" style="margin-top:2px">Jump straight to any account</div>
    <div class="row" style="margin-top:16px;gap:8px;background:${t.surfaceSunken};border:1px solid ${t.border};border-radius:12px;padding:11px 12px">
      ${icon('search', 18, t.textTertiary)}<span class="t-body ter">Filter your instances</span>
    </div>
  </div>
  <div class="t-overline ter" style="padding:4px 20px 6px">Recent</div>
  ${INSTANCES.slice(0, 3).map(qs).join('')}
  <div class="t-overline ter" style="padding:12px 20px 6px">Favourites</div>
  ${INSTANCES.filter((i) => i.fav).map(qs).join('')}
</div>`);
}

/* 04 — Global search */
{
  const t = light;
  add('04-search', t, `
<div class="content pad" style="padding-top:8px">
  <div class="row" style="gap:12px">
    <div class="row flex" style="gap:8px;background:${t.surface};border:1px solid ${t.border};border-radius:12px;padding:11px 12px">
      ${icon('search', 18, t.textTertiary)}<span class="t-body">work</span><span style="width:1.5px;height:18px;background:${t.primary};margin-left:1px"></span>
    </div>
    <span class="t-label" style="color:${t.primary}">Cancel</span>
  </div>

  <div class="t-overline ter" style="margin:20px 0 8px">Instances</div>
  ${[INSTANCES[0], INSTANCES[2], INSTANCES[3]].map((ins) => `<div class="row" style="padding:8px 0;gap:12px">
      ${avatar(t, ins.icon, ins.color, 36)}
      <div class="flex col"><span class="t-body clip">${ins.label}</span>
      <span class="t-caption sec clip">${ins.service} · ${ins.account}</span></div>
      ${icon('chevron-right', 16, t.textTertiary)}
    </div>`).join('')}

  <div class="t-overline ter" style="margin:20px 0 8px">Spaces</div>
  <div class="row" style="padding:8px 0;gap:12px">
    ${avatar(t, 'briefcase', '#0EA5E9', 36)}
    <div class="flex col"><span class="t-body">Work</span><span class="t-caption sec">5 instances</span></div>
    ${icon('chevron-right', 16, t.textTertiary)}
  </div>

  <div class="t-overline ter" style="margin:20px 0 8px">Services</div>
  <div class="row" style="padding:8px 0;gap:12px">
    ${avatar(t, 'message-circle', '#25D366', 36)}
    <div class="flex col"><span class="t-body">WhatsApp</span>
      <span class="t-caption clip" style="color:${t.warning}">Limited isolation — one linked web session</span></div>
    ${icon('plus', 16, t.primary)}
  </div>
  <div class="row" style="padding:8px 0;gap:12px">
    ${avatar(t, 'globe', '#5B5BD6', 36)}
    <div class="flex col"><span class="t-body">Custom Website</span><span class="t-caption sec">Add any https:// address</span></div>
    ${icon('plus', 16, t.primary)}
  </div>

  <div class="t-caption ter" style="margin-top:24px">Searching names, account labels, spaces and the service catalogue.</div>
</div>`, { time: '9:41' });
}

/* 05 — Spaces */
{
  const t = dark;
  add('05-spaces', t, `
<div class="content pad" style="padding-top:8px">
  <div class="row">
    <div class="flex col">
      <span class="t-display">Spaces</span>
      <span class="t-bodySmall sec" style="margin-top:2px">Group your instances by context.</span>
    </div>
    <div class="btn btn-md" style="background:${t.primary};color:${t.onPrimary};padding:10px 16px">
      ${icon('plus', 16, t.onPrimary)}New</div>
  </div>
  <div style="margin-top:20px;display:flex;flex-direction:column;gap:8px">
    ${SPACES.map((s, i) => `<div class="card row">
      ${avatar(t, s.icon, s.color, 40)}
      <div class="flex col" style="margin-left:12px">
        <div class="row" style="gap:6px">
          <span class="t-subheading">${s.name}</span>
          ${i === 0 ? `${icon('star', 12, t.accent, { fill: true })}<span class="t-caption ter">Default</span>` : ''}
        </div>
        <span class="t-caption sec">${s.count} instance${s.count === 1 ? '' : 's'}</span>
      </div>
      <span class="t-label" style="color:${t.primary}">Edit</span>
    </div>`).join('')}
  </div>
</div>
${tabBar(t, 'Spaces')}`);
}

/* 06 — Create instance, step 1 (service catalogue + honest limitation) */
{
  const t = light;
  const SERVICES = [
    ['WhatsApp', 'message-circle', '#25D366', 'Limited', 'warning'],
    ['Instagram', 'camera', '#E1306C', 'Isolated', 'success'],
    ['Facebook', 'users', '#1877F2', 'Isolated', 'success'],
    ['Gmail', 'mail', '#EA4335', 'Isolated', 'success'],
    ['YouTube', 'play', '#FF0000', 'Isolated', 'success'],
    ['X', 'hash', '#0F1419', 'Isolated', 'success'],
    ['LinkedIn', 'briefcase', '#0A66C2', 'Isolated', 'success'],
    ['Telegram', 'send', '#26A5E4', 'Isolated', 'success'],
    ['Snapchat', 'camera', '#EAB308', 'Hand-off', 'neutral'],
  ];
  const dots = [0, 1, 2, 3, 4].map((i) => `<span style="height:6px;border-radius:3px;width:${i === 0 ? 18 : 6}px;background:${i <= 0 ? t.primary : t.border}"></span>`).join('');
  add('06-create-service', t, `
<div class="content col">
  <div class="row" style="padding:16px">
    ${icon('close', 22, t.text)}
    <div class="row flex" style="justify-content:center;gap:5px">${dots}</div>
    <span style="width:22px"></span>
  </div>
  <div class="flex" style="padding:0 16px;overflow:hidden">
    <div class="t-title">Choose a service</div>
    <div class="t-bodySmall sec" style="margin-top:4px">Each card says exactly how far MultiVault can isolate that service.</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:20px">
      ${SERVICES.map(([n, ic, c, b, tone], i) => `<div style="width:31%;display:flex;flex-direction:column;align-items:center;padding:12px;
        background:${t.surface};border-radius:16px;border:${i === 0 ? `2px solid ${c}` : `1px solid ${t.border}`}">
        ${avatar(t, ic, c, 38)}
        <span class="t-label clip" style="margin-top:8px">${n}</span>
        <span style="margin-top:6px">${badge(t, b, tone)}</span>
      </div>`).join('')}
    </div>
    <div class="row" style="align-items:flex-start;background:${t.warningMuted};border-radius:12px;padding:12px;margin-top:16px">
      ${icon('alert-triangle', 16, t.warning)}
      <div class="flex" style="margin-left:8px">
        <div class="t-label" style="color:${t.warning}">What to expect with WhatsApp</div>
        <div class="t-caption sec" style="margin-top:4px">WhatsApp binds one account per device install, and WhatsApp Web permits one linked session per browser storage area. MultiVault can hold separate WhatsApp Web workspaces, but it cannot run two copies of the WhatsApp app — repackaging it is prohibited by its terms.</div>
      </div>
    </div>
  </div>
  <div style="padding:16px;border-top:1px solid ${t.border};background:${t.background}">
    <div class="btn btn-lg" style="background:${t.primary};color:${t.onPrimary}">Continue</div>
  </div>
</div>`);
}

/* 07 — Create instance, review step */
{
  const t = light;
  const dots = [0, 1, 2, 3, 4].map((i) => `<span style="height:6px;border-radius:3px;width:${i === 4 ? 18 : 6}px;background:${i <= 4 ? t.primary : t.border}"></span>`).join('');
  const bullet = (ic, color, text) => `<div class="row" style="align-items:flex-start;margin-bottom:8px">
    ${icon(ic, 16, color)}<span class="t-caption sec" style="flex:1;margin-left:8px">${text}</span></div>`;
  add('07-create-review', t, `
<div class="content col">
  <div class="row" style="padding:16px">
    ${icon('arrow-left', 22, t.text)}
    <div class="row flex" style="justify-content:center;gap:5px">${dots}</div>
    <span style="width:22px"></span>
  </div>
  <div class="flex" style="padding:0 16px;overflow:hidden">
    <div class="t-title">Ready to create</div>
    <div class="card row" style="margin-top:20px">
      ${avatar(t, 'message-circle', '#10B981', 48)}
      <div class="flex col" style="margin-left:12px">
        <span class="t-heading clip">WhatsApp Work</span>
        <span class="t-caption sec clip">WhatsApp · +1 415 555-0142</span>
      </div>
    </div>
    <div class="t-overline ter" style="margin-top:24px">What this instance will do</div>
    <div class="card" style="margin-top:8px;padding-bottom:8px">
      ${bullet('check-circle', t.success, 'Keeps whatever session data this service allows to be isolated.')}
      ${bullet('fingerprint', t.success, 'Asks for biometrics before it opens.')}
      ${bullet('refresh', t.success, 'Wipes its local session every time you close it.')}
    </div>
    <div class="t-overline ter" style="margin-top:20px">What it will not do</div>
    <div class="card" style="margin-top:8px;padding-bottom:8px">
      ${bullet('info', t.textTertiary, 'MultiVault will never ask for your password to this service. You sign in yourself, on the service’s own page.')}
      ${bullet('info', t.textTertiary, 'Your session stays on this device. It is only backed up if you turn on encrypted sync, and even then MultiVault cannot read it.')}
      ${bullet('alert-triangle', t.warning, 'Instances beyond your linked account will hand off to the installed app.')}
    </div>
  </div>
  <div style="padding:16px;border-top:1px solid ${t.border};background:${t.background}">
    <div class="btn btn-lg" style="background:${t.primary};color:${t.onPrimary}">Create instance</div>
  </div>
</div>`);
}

/* 08 — Isolated instance runtime (WebView chrome + storage partition) */
{
  const t = dark;
  const bar = (ic, label, color) => `<div class="col" style="flex:1;align-items:center;gap:2px">
    ${icon(ic, 20, color)}<span class="t-caption" style="color:${color}">${label}</span></div>`;
  const sk = (w, h, r = 6, mt = 0) => `<div style="width:${w};height:${h}px;border-radius:${r}px;background:${t.skeleton || '#222534'};margin-top:${mt}px"></div>`;
  add('08-instance-runtime', t, `
<div class="content col" style="top:0">
  <div class="row" style="padding:65px 12px 8px;background:${t.surface};border-bottom:1px solid ${t.border}">
    ${icon('chevron-down', 22, t.text)}
    <div class="row flex" style="margin-left:8px">
      ${avatar(t, 'camera', '#EC4899', 26)}
      <div class="flex col" style="margin-left:8px">
        <span class="t-label clip">Studio</span>
        <span class="t-caption ter clip">@studio.raman</span>
      </div>
    </div>
    ${icon('refresh', 20, t.textSecondary)}
  </div>
  <div style="height:2px;background:${t.border}"><div style="width:62%;height:100%;background:${t.primary}"></div></div>

  <div class="flex col" style="background:${t.surfaceSunken};padding:20px 16px;position:relative;overflow:hidden">
    <div class="row" style="gap:12px">
      ${sk('44px', 44, 22)}
      <div class="flex col" style="gap:6px">${sk('55%', 12)}${sk('35%', 10)}</div>
    </div>
    ${sk('100%', 210, 12, 16)}
    <div class="row" style="gap:10px;margin-top:14px">${sk('33%', 10)}${sk('22%', 10)}</div>
    ${sk('86%', 10, 6, 10)}
    ${sk('64%', 10, 6, 8)}
    <div class="row" style="gap:8px;margin-top:16px">${sk('48%', 120, 12)}${sk('48%', 120, 12)}</div>

    <div style="position:absolute;left:16px;right:16px;bottom:16px;background:${t.overlay};border:1px solid ${t.border};
      border-radius:16px;padding:16px;box-shadow:0 12px 28px ${t.shadow}">
      <div class="row" style="gap:10px">
        ${icon('shield-check', 18, t.success)}
        <span class="t-subheading flex">Isolated session</span>
        ${badge(t, 'Warm', 'success')}
      </div>
      <div class="t-caption sec" style="margin-top:6px">Own cookies, localStorage, sessionStorage and cache. Nothing is shared with your other instances.</div>
      <div class="t-mono ter" style="margin-top:10px;background:${t.surfaceSunken};border:1px solid ${t.border};border-radius:8px;padding:7px 10px">partition mv_9f2c…a71b</div>
      <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
        ${badge(t, 'Clear on exit', 'info')} ${badge(t, 'Screenshot-protected', 'primary')} ${badge(t, 'HTTPS pinned', 'success')}
      </div>
    </div>
  </div>

  <div class="row" style="padding:8px 0 40px;background:${t.surface};border-top:1px solid ${t.border}">
    ${bar('chevron-left', 'Back', t.textTertiary)}
    ${bar('chevron-right', 'Forward', t.textTertiary)}
    ${bar('vault', 'Home', t.textSecondary)}
    ${bar('zap', 'Switch', t.primary)}
    ${bar('settings', 'Settings', t.textSecondary)}
  </div>
</div>`);
}

/* 09 — Security Center */
{
  const t = dark;
  add('09-security-center', t, `
<div class="content pad" style="padding-top:8px;overflow:hidden">
  <div class="row" style="gap:6px;color:${t.primary}">${icon('arrow-left', 16, t.primary)}<span class="t-button" style="font-size:14px">Back</span></div>
  <div class="t-display" style="margin-top:12px">Security Center</div>

  <div class="card col" style="margin-top:20px;align-items:center">
    <div style="width:116px;height:116px;border-radius:58px;border:6px solid ${t.success};background:${t.surface};
      display:flex;flex-direction:column;align-items:center;justify-content:center">
      <span class="t-displayLarge" style="color:${t.success}">92</span>
      <span class="t-caption ter">of 100</span>
    </div>
    <div class="t-heading" style="margin-top:12px">Strong</div>
    <div class="t-bodySmall sec" style="margin-top:4px">1 thing would make this stronger.</div>
  </div>

  <div class="t-overline ter" style="margin-top:16px;margin-bottom:8px">Recommended</div>
  <div class="card row" style="align-items:flex-start">
    ${icon('alert-circle', 18, t.warning)}
    <div class="flex col" style="margin-left:12px">
      <span class="t-subheading">Turn on encrypted backup</span>
      <span class="t-caption sec" style="margin-top:2px">Your instances only exist on this device right now.</span>
    </div>
  </div>

  <div class="t-overline ter" style="margin-top:16px;margin-bottom:8px">App lock</div>
  <div class="card" style="padding:0">
    ${listRow(t, { title: 'App PIN', subtitle: 'A PIN is set', ic: 'key', chevron: true })}
    <div class="divider"></div>
    ${listRow(t, { title: 'Unlock with Face ID', subtitle: 'Fastest way back into your vault', ic: 'fingerprint', right: sw(t, true) })}
    <div class="divider"></div>
    ${listRow(t, { title: 'Lock when backgrounded', ic: 'lock', right: sw(t, true) })}
    <div class="divider"></div>
    ${listRow(t, { title: 'Lock after restart', ic: 'refresh', right: sw(t, true) })}
  </div>

  <div class="t-overline ter" style="margin-top:16px;margin-bottom:8px">Auto-lock after</div>
  <div class="row" style="gap:8px">
    ${['Immediately', '1 min', '5 min', '15 min'].map((l, i) => `<div class="chip" style="${i === 1 ? `background:${t.primary};border-color:${t.primary};color:${t.onPrimary}` : `color:${t.text}`}">${l}</div>`).join('')}
  </div>
</div>`);
}

/* 10 — App lock gate */
{
  const t = dark;
  const dot = (on) => `<span style="width:14px;height:14px;border-radius:7px;background:${on ? t.primary : 'transparent'};border:1.5px solid ${on ? t.primary : t.borderStrong}"></span>`;
  const key = (n, sub) => `<div class="col" style="width:74px;height:74px;border-radius:37px;background:${t.surface};border:1px solid ${t.border};align-items:center;justify-content:center">
    <span class="t-title" style="font-size:26px">${n}</span>${sub ? `<span style="font:600 9px/11px var(--f);letter-spacing:1.4px;color:${t.textTertiary}">${sub}</span>` : ''}</div>`;
  add('10-app-lock', t, `
<div class="content col" style="align-items:center;padding:0 32px">
  <div style="height:56px"></div>
  <div style="width:64px;height:64px;border-radius:20px;background:${t.primaryMuted};border:1px solid ${alpha('#7070D9', 0.35)};display:flex;align-items:center;justify-content:center">
    ${icon('vault', 32, t.primary)}
  </div>
  <div class="t-title" style="margin-top:20px">MultiVault is locked</div>
  <div class="t-bodySmall sec" style="margin-top:8px;text-align:center">Enter your PIN, or unlock with Face ID.</div>

  <div class="row" style="gap:16px;margin-top:32px">${dot(1)}${dot(1)}${dot(1)}${dot(0)}${dot(0)}${dot(0)}</div>

  <div style="display:flex;flex-wrap:wrap;gap:20px;justify-content:center;margin-top:36px;width:100%">
    ${key(1, '')}${key(2, 'ABC')}${key(3, 'DEF')}
    ${key(4, 'GHI')}${key(5, 'JKL')}${key(6, 'MNO')}
    ${key(7, 'PQRS')}${key(8, 'TUV')}${key(9, 'WXYZ')}
    <div class="col" style="width:74px;height:74px;align-items:center;justify-content:center">${icon('fingerprint', 30, t.primary)}</div>
    ${key(0, '')}
    <div class="col" style="width:74px;height:74px;align-items:center;justify-content:center">${icon('chevron-left', 26, t.textSecondary)}</div>
  </div>

  <div class="row" style="gap:6px;margin-top:24px">
    ${icon('shield', 13, t.textTertiary)}<span class="t-caption ter">2 attempts left before a 30s cooldown</span>
  </div>
</div>`);
}

/* 11 — Activity */
{
  const t = light;
  const EVENTS = [
    ['shield-check', t.success, 'Signed in', 'iPhone 15 Pro · Berlin, DE', '2 min ago'],
    ['plus', t.primary, 'Instance created', '“WhatsApp Work” in Work', '1 h ago'],
    ['fingerprint', t.success, 'Biometric unlock enabled', 'Face ID now required for “Northwind”', '3 h ago'],
    ['alert-triangle', t.warning, 'New device signed in', 'MacBook Pro · session revoked by you', 'Yesterday'],
    ['refresh', t.textSecondary, 'Session cleared on exit', '“Acme portal” wiped its local storage', 'Yesterday'],
    ['trash', t.danger, 'Instance deleted', '“Old client” and its device data removed', '2 d ago'],
  ];
  add('11-activity', t, `
<div class="content pad" style="padding-top:8px;overflow:hidden">
  <div class="t-display">Activity</div>
  <div class="t-bodySmall sec" style="margin-top:2px">Everything that happened to your MultiVault account.</div>

  <div class="card row" style="margin-top:16px">
    ${[['128', 'Events', t.text], ['3', 'Warnings', t.warning], ['0', 'Critical', t.success]].map(([v, l, c]) => `
      <div class="col flex" style="align-items:center"><span class="t-title" style="color:${c}">${v}</span><span class="t-caption ter">${l}</span></div>`).join('')}
  </div>
  <div class="t-caption ter" style="margin-top:8px">Retained for 90 days, then deleted automatically.</div>

  <div class="row" style="gap:8px;margin-top:16px;overflow:hidden">
    ${['All', 'Security', 'Instances', 'Devices', 'Billing'].map((l, i) => `<div class="chip" style="${i === 0 ? `background:${t.primary};border-color:${t.primary};color:${t.onPrimary}` : `color:${t.text}`}">${l}</div>`).join('')}
  </div>

  <div class="t-overline ter" style="margin-top:20px;margin-bottom:8px">Today</div>
  <div class="card" style="padding:4px 0">
    ${EVENTS.map(([ic, c, title, sub, when], i) => `
      ${i ? '<div class="divider"></div>' : ''}
      <div class="row" style="padding:12px 16px;align-items:flex-start;gap:12px">
        <div style="width:32px;height:32px;border-radius:8px;background:${alpha(c.startsWith('#') ? c : '#5B5BD6', 0.12)};display:flex;align-items:center;justify-content:center;flex:none">${icon(ic, 16, c)}</div>
        <div class="flex col">
          <span class="t-body clip">${title}</span>
          <span class="t-caption sec">${sub}</span>
          <span class="t-caption ter" style="margin-top:2px">${when}</span>
        </div>
      </div>`).join('')}
  </div>
</div>
${tabBar(t, 'Activity')}`, { time: '9:41' });
}

/* 12 — Devices & sessions */
{
  const t = dark;
  const DEVICES = [
    ['iPhone 15 Pro', 'smartphone', 'iOS 18.2 · MultiVault 1.0.0', 'Active now · Berlin, DE · 84.…12', true],
    ['Pixel 8', 'smartphone', 'Android 15 · MultiVault 1.0.0', 'Last active 4 h ago · Berlin, DE', false],
    ['MacBook Pro', 'monitor', 'macOS 15.2 · Web session', 'Last active yesterday · Munich, DE', false],
  ];
  add('12-devices', t, `
<div class="content pad" style="padding-top:8px;overflow:hidden">
  <div class="row" style="gap:6px;color:${t.primary}">${icon('arrow-left', 16, t.primary)}<span class="t-button" style="font-size:14px">Back</span></div>
  <div class="t-display" style="margin-top:12px">Devices</div>
  <div class="t-bodySmall sec" style="margin-top:2px">Every device signed in to your MultiVault account.</div>

  <div class="card row" style="margin-top:16px;align-items:flex-start">
    ${icon('info', 16, t.info)}
    <span class="t-caption sec" style="flex:1;margin-left:8px">This list covers MultiVault only. To see devices signed in to Instagram, Google or any other service, use that service’s own security settings — MultiVault has no visibility into them and will not invent a list.</span>
  </div>

  <div style="margin-top:16px;display:flex;flex-direction:column;gap:8px">
    ${DEVICES.map(([name, ic, meta, when, cur]) => `<div class="card col">
      <div class="row" style="gap:12px">
        ${avatar(t, ic, cur ? t.success : t.textSecondary, 40)}
        <div class="flex col">
          <div class="row" style="gap:6px">
            <span class="t-subheading clip flex">${name}</span>${cur ? badge(t, 'This device', 'success') : ''}
          </div>
          <span class="t-caption sec clip">${meta}</span>
          <span class="t-caption ter clip" style="margin-top:2px">${when}</span>
        </div>
      </div>
      ${cur ? '' : `<div class="btn btn-md" style="margin-top:12px;background:${t.surfaceRaised};border:1px solid ${t.border};color:${t.text};font-size:14px">Sign out this device</div>`}
    </div>`).join('')}
  </div>

  <div class="btn btn-md" style="margin-top:16px;background:${t.danger};color:#fff">Sign out all 2 other devices</div>
</div>`);
}

/* 13 — Subscription */
{
  const t = light;
  const bar = (used, limit, pct, color) => `<div style="height:6px;border-radius:3px;background:${t.surfaceSunken};overflow:hidden;margin-top:6px">
    <div style="width:${pct}%;height:100%;border-radius:3px;background:${color}"></div></div>`;
  add('13-subscription', t, `
<div class="content pad" style="padding-top:8px;overflow:hidden">
  <div class="row" style="gap:6px;color:${t.primary}">${icon('arrow-left', 16, t.primary)}<span class="t-button" style="font-size:14px">Back</span></div>
  <div class="t-display" style="margin-top:12px">Subscription</div>

  <div class="card" style="margin-top:20px">
    <div class="row">
      <div class="flex col">
        <span class="t-overline ter">Current plan</span>
        <span class="t-title" style="margin-top:2px">PRO</span>
      </div>
      ${badge(t, 'Active', 'success')}
    </div>
    <div class="t-bodySmall sec" style="margin-top:8px">For anyone juggling more than a couple of accounts.</div>
    <div class="t-caption ter" style="margin-top:12px">Renews 18 September 2026 · €4.99 / month</div>
  </div>

  <div class="t-overline ter" style="margin-top:20px;margin-bottom:8px">Usage</div>
  <div class="card">
    ${[['Instances', '15 of Unlimited', 30, t.primary], ['Spaces', '5 of Unlimited', 20, t.info], ['Devices', '3 of 10', 30, t.success]].map(([l, v, p, c], i) => `
      <div style="${i ? 'margin-top:14px' : ''}">
        <div class="row"><span class="t-bodySmall flex">${l}</span><span class="t-caption sec">${v}</span></div>
        ${bar(0, 0, p, c)}
      </div>`).join('')}
  </div>

  <div class="t-overline ter" style="margin-top:20px;margin-bottom:8px">Included in Pro</div>
  <div class="card">
    ${['Unlimited instances and spaces', 'Custom web services', 'Cross-device sync', 'Encrypted backup and restore', 'End-to-end encrypted session sync'].map((f, i) => `
      <div class="row" style="gap:10px;${i ? 'margin-top:10px' : ''}">${icon('check-circle', 16, t.success)}<span class="t-bodySmall">${f}</span></div>`).join('')}
  </div>

  <div class="card row" style="margin-top:12px;align-items:flex-start">
    ${icon('info', 16, t.textTertiary)}
    <span class="t-caption sec" style="flex:1;margin-left:8px">Billing is handled by the App Store. Cancel any time from your Apple ID settings — your instances stay on this device.</span>
  </div>
</div>`);
}

/* 14 — Settings */
{
  const t = dark;
  add('14-settings', t, `
<div class="content pad" style="padding-top:8px;overflow:hidden">
  <div class="t-display">Settings</div>

  <div class="card row" style="margin-top:16px">
    ${avatar(t, 'user', t.primary, 52)}
    <div class="flex col" style="margin-left:16px">
      <span class="t-heading clip">Priya Raman</span>
      <span class="t-caption sec clip">priya.raman@gmail.com</span>
      <span style="margin-top:6px">${badge(t, 'PRO plan', 'primary')}</span>
    </div>
  </div>

  <div class="card row" style="margin-top:8px">
    <div style="width:52px;height:52px;border-radius:12px;background:${t.successMuted};display:flex;align-items:center;justify-content:center">
      <span class="t-heading" style="color:${t.success}">92</span>
    </div>
    <div class="flex col" style="margin-left:16px">
      <span class="t-subheading">Security Center</span>
      <span class="t-caption sec">Turn on encrypted backup to protect against losing this device.</span>
    </div>
    ${icon('chevron-right', 18, t.textTertiary)}
  </div>

  <div class="t-overline ter" style="margin-top:20px;margin-bottom:8px">Account</div>
  <div class="card" style="padding:0">
    ${listRow(t, { title: 'Devices', ic: 'smartphone', chevron: true })}<div class="divider"></div>
    ${listRow(t, { title: 'Notifications', ic: 'bell', right: badge(t, '3', 'danger'), chevron: true })}<div class="divider"></div>
    ${listRow(t, { title: 'Subscription', subtitle: 'PRO · 15 instances', ic: 'credit-card', chevron: true })}
  </div>

  <div class="t-overline ter" style="margin-top:20px;margin-bottom:8px">Data</div>
  <div class="card" style="padding:0">
    ${listRow(t, { title: 'Sync', subtitle: 'Keep names, icons and spaces in step across devices', ic: 'cloud', chevron: true })}<div class="divider"></div>
    ${listRow(t, { title: 'Backup and restore', ic: 'archive', chevron: true })}<div class="divider"></div>
    ${listRow(t, { title: 'Shared instances', ic: 'share', chevron: true })}
  </div>

  <div class="t-overline ter" style="margin-top:20px;margin-bottom:8px">App</div>
  <div class="card" style="padding:0">
    ${listRow(t, { title: 'Appearance', subtitle: 'Dark · Reduce motion off', ic: 'eye', chevron: true })}<div class="divider"></div>
    ${listRow(t, { title: 'Privacy', ic: 'shield', chevron: true })}
  </div>
</div>
${tabBar(t, 'Settings')}`);
}

/* 15 — Onboarding (iOS copy — states the real platform limit) */
{
  const t = dark;
  add('15-onboarding', t, `
<div class="content col" style="align-items:center;padding:0 32px;text-align:center">
  <div style="height:44px"></div>
  <div style="width:200px;height:200px;border-radius:64px;background:${t.primaryMuted};border:1px solid ${alpha('#7070D9', 0.3)};
    display:flex;align-items:center;justify-content:center">${icon('shield-check', 96, t.primary)}</div>

  <div class="t-displayLarge" style="margin-top:40px;font-size:30px;line-height:36px">Separate by design</div>
  <div class="t-body sec" style="margin-top:12px;max-width:310px">
    Each instance gets its own cookies, storage and login session. Signing in to one never signs you in to another.
  </div>

  <div class="row" style="gap:8px;margin-top:32px">
    ${[0, 1, 2].map((i) => `<span style="height:6px;border-radius:3px;width:${i === 1 ? 22 : 6}px;background:${i === 1 ? t.primary : t.border}"></span>`).join('')}
  </div>

  <div class="card row" style="margin-top:36px;align-items:flex-start;text-align:left">
    ${icon('info', 16, t.info)}
    <span class="t-caption sec" style="flex:1;margin-left:8px">iOS does not allow any app to run a second copy of another app. MultiVault gives you isolated web workspaces instead, and always tells you which services are fully supported.</span>
  </div>

  <div style="flex:1"></div>
  <div class="btn btn-lg" style="width:100%;background:${t.primary};color:${t.onPrimary}">Continue</div>
  <div class="t-label sec" style="padding:16px 0 24px">Skip</div>
</div>`);
}

/* 16 — Honest deletion disclosure */
{
  const t = light;
  const li = (ic, c, text) => `<div class="row" style="align-items:flex-start;gap:8px;margin-top:8px">
    ${icon(ic, 15, c)}<span class="t-caption sec" style="flex:1">${text}</span></div>`;
  add('16-delete-disclosure', t, `
<div class="content">
  ${dashHeader(t, { view: 'grid', sort: 1, greet: 'Good afternoon' })}
  <div style="display:flex;flex-wrap:wrap;padding:8px 12px 0">
    ${INSTANCES.slice(0, 4).map((i) => `<div style="width:50%;padding:4px">${gridCard(t, i)}</div>`).join('')}
  </div>
</div>
${tabBar(t, 'Vault')}
<div class="scrim"></div>
<div style="position:absolute;left:24px;right:24px;top:170px;background:${t.overlay};border-radius:20px;padding:24px;z-index:26;box-shadow:0 20px 48px ${t.shadow}">
  <div style="width:44px;height:44px;border-radius:12px;background:${t.dangerMuted};display:flex;align-items:center;justify-content:center">
    ${icon('trash', 22, t.danger)}
  </div>
  <div class="t-heading" style="margin-top:16px">Delete “Acme portal”?</div>
  <div class="t-bodySmall sec" style="margin-top:6px">This removes the instance and its local session data from this device.</div>
  ${li('check', t.success, 'Cookies, storage and cache for this instance are erased on this device')}
  ${li('check', t.success, 'Its configuration is removed from your MultiVault account')}
  ${li('alert-circle', t.warning, 'Your account with the service itself is not affected or closed')}
  <div class="btn btn-md" style="margin-top:20px;background:${t.danger};color:#fff">Delete</div>
  <div class="btn btn-md" style="margin-top:8px;color:${t.textSecondary}">Cancel</div>
</div>`, { time: '14:08' });
}
