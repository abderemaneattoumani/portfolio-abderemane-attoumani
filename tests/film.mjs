// node tests/film.mjs <dossier> : images de l'approche et de la plongée, avec les animations Windows coupées
import { launch, inside } from './outils.mjs';
const out = process.argv[2], b = await launch(), o = { viewport: { width: 1280, height: 780 }, reducedMotion: 'reduce' };
await Promise.all([false, true].map(async (end) => {
  const c = await b.newContext(o); if (end) await inside(c); const p = await c.newPage(); await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500);
  if (end) { await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(900); }
  const n = end ? 'p' : 'a'; await p.screenshot({ path: `${out}/${n}0.jpg`, type: 'jpeg' });
  const t0 = Date.now(); await p.click(end ? '#again' : '#without');
  const log = []; for (let i = 1; i < 6; i++) { const at = (end ? 430 : 800) * i; await p.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await p.screenshot({ path: `${out}/${n}${i}.jpg`, type: 'jpeg' }); log.push(Date.now() - t0); }
  console.log(n, log.join(' '));
})); await b.close();
