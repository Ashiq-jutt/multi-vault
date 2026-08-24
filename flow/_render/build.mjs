import { writeFileSync, mkdirSync } from 'node:fs';
import { screens } from './screens.mjs';
import { slides } from './slides-content.mjs';
const out = new URL('./out/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const s of screens) writeFileSync(new URL(`${s.name}.html`, out), s.html);
for (const s of slides) writeFileSync(new URL(`slide-${s.name}.html`, out), s.html);
console.log(`generated ${screens.length} screens, ${slides.length} slides`);
