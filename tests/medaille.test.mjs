/* Certifications : la caméra ne bouge pas au clic, et la médaille remplace les neurones. */
import assert from 'node:assert/strict'; import { launch, inside } from './outils.mjs';
const out = process.argv[2], b = await launch(); let ko = 0;
const lire = (p) => p.evaluate(() => ({ ...document.querySelector('#cosmos').dataset }));
await Promise.all([[1366, 768], [390, 844]].map(async ([w, h]) => { try {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800 }); await inside(c); const p = await c.newPage(); p.setDefaultTimeout(8000); await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
  for (const block of ['center', 'start', 'end']) {
    await p.evaluate((k) => { document.querySelector('.certifs').scrollIntoView({ block: k }); if (k === 'start') scrollBy(0, -120); if (k === 'end') scrollBy(0, 100); }, block); await p.waitForTimeout(1500);
    const a = await lire(p); await p.evaluate(() => document.querySelector('.certifs summary').click()); await p.waitForTimeout(3300); const o = await lire(p);
    assert.ok(Math.abs(a.j - o.j) < 0.01, `${w} ${block} ouverture : ${a.j} puis ${o.j}`); assert.equal(o.sealed, '1.00');
    if (out) await p.screenshot({ path: `${out}/med-${w}-${block}.jpg`, type: 'jpeg', quality: 82 });
    await p.evaluate(() => document.querySelector('.certifs summary').click()); await p.waitForTimeout(3300); const f = await lire(p); assert.ok(Math.abs(o.j - f.j) < 0.01, `${w} ${block} fermeture : ${o.j} puis ${f.j}`); assert.equal(f.sealed, '0.00');
  } console.log('ok   ', w); } catch (e) { ko++; console.log('ÉCHEC', e.message.slice(0, 300)); } }));
await b.close(); process.exit(ko ? 1 : 0);
