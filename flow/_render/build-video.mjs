import { writeFileSync, mkdirSync } from 'node:fs';
import { SCENES } from './video.mjs';
const out = new URL('./out/', import.meta.url);
mkdirSync(out, { recursive: true });
let total = 0;
for (const s of SCENES) {
  writeFileSync(new URL(`${s.name}-bg.html`, out), s.html('bg'));
  writeFileSync(new URL(`${s.name}-tx.html`, out), s.html('tx'));
  total += s.hold;
}
writeFileSync(new URL('brand.html', out), SCENES[1].html('brand'));

const xfade = 0.45, n = SCENES.length;
writeFileSync(new URL('./timing.json', out),
  JSON.stringify({ xfade, scenes: SCENES.map(({ name, hold }) => ({ name, hold })) }, null, 2));
console.log(`${n} scenes × 2 layers, final ≈ ${(total - (n - 1) * xfade).toFixed(1)}s`);
