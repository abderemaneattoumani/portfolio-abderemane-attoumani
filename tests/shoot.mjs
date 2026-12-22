// node tests/shoot.mjs <dossier> <largeur> <hauteur> <j,j,...> [/en/]
import { launch, goTo, inside } from './outils.mjs';
const [,, out, w, h, js, path = '/', base = 'http://localhost:4173'] = process.argv;
const b = await launch(), c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: +w < 800, isMobile: +w < 800 }); await inside(c);
const p = await c.newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 500))); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(base + path); await p.waitForTimeout(1200);
for (const j of js.split(',')) { await goTo(p, +j); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/${w}_${j}.jpg`, type: 'jpeg', quality: 80 }); }
console.log('qualité', await p.getAttribute('#cosmos', 'data-q')); await b.close();
