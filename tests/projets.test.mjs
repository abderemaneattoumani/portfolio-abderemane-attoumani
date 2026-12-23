/* Les cartes qui se recouvrent et le carrousel des projets. */
import assert from 'node:assert/strict';
import { launch, inside, run } from './outils.mjs';
const base = process.argv[2] || 'http://localhost:4173', b = await launch();
const open = async (w, h, path = '/', opt = {}, plein = true) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800, isMobile: w < 800, ...opt }); await inside(c); const p = await c.newPage();
  // Sans « plein », on ajoute une carte vide : elle réserve la place d'un futur projet.
  if (!plein) await p.route(base + path, async (r) => { const q = await r.fetch(), h = await q.text(); await r.fulfill({ response: q, body: h.replace(/(<ul class="tour"[\s\S]*?)<\/ul>/, '$1<li class="carte vide" aria-hidden="true"></li></ul>') }); });
  p.err = []; p.on('pageerror', (e) => p.err.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.err.push(m.text())); await p.goto(base + path); await p.waitForTimeout(900); return p; };
const tour = async (p) => { await p.evaluate(() => document.querySelector('#tour').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); };
const rang = (p) => p.innerText('#rang');
const actif = (p) => p.evaluate(() => [...document.querySelectorAll('.carte')].findIndex((c) => !c.inert) + 1);
const SIZES = [[1920, 1080], [1366, 768], [1024, 768], [768, 1024], [844, 390], [390, 844], [360, 640], [320, 568]];
const T = {
  'carrousel : flèches, boucle dans les deux sens, une seule carte active': async () => { const p = await open(1366, 768); await tour(p);
    for (const n of [2, 3, 4, 5, 6, 7, 1]) { await p.click('#apres'); await p.waitForTimeout(650); assert.equal(await rang(p), `${n}/7`); assert.equal(await actif(p), n); }
    await p.click('#avant'); assert.equal(await rang(p), '7/7'); await p.click('#apres'); await p.click('#apres'); await p.click('#apres'); await p.waitForTimeout(800); assert.equal(await rang(p), '3/7');
    const x = await p.evaluate(() => { const r = document.querySelectorAll('.carte')[2].getBoundingClientRect(); return r.left + r.width / 2 - innerWidth / 2; }); assert.ok(Math.abs(x) < 10, `centre ${x}`); assert.deepEqual(p.err, []); await p.close(); },
  'carrousel : glisser à la souris, sans ouvrir de lien': async () => { const p = await open(1366, 768); await tour(p); let pop = 0; p.context().on('page', () => pop++);
    const l = await p.locator('.carte').first().locator('a').first().boundingBox(), x = l.x + 20, y = l.y + 8;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 180, y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(800); assert.equal(await rang(p), '2/7'); assert.equal(pop, 0);
    await p.mouse.move(x, y - 200); await p.mouse.down(); await p.mouse.move(x + 180, y - 200, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(800); assert.equal(await rang(p), '1/7');
    const r = await p.locator('.carte').first().boundingBox(); await p.mouse.click(r.x + r.width + 60, r.y + 200); await p.waitForTimeout(700); assert.equal(await rang(p), '2/7'); await p.close(); },
  'carrousel : clavier et défilement horizontal, la page ne bouge pas': async () => { const p = await open(1366, 768); await tour(p); await p.focus('#tour'); await p.waitForTimeout(400); const y = await p.evaluate(() => scrollY);
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600); assert.equal(await rang(p), '2/7'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(600); assert.equal(await rang(p), '1/7');
    const r = await p.locator('.carte').first().boundingBox(); await p.mouse.move(r.x + 100, r.y + 100); await p.mouse.wheel(120, 0); await p.waitForTimeout(700); assert.equal(await rang(p), '2/7'); assert.ok(Math.abs(await p.evaluate(() => scrollY) - y) < 3);
    await p.mouse.wheel(0, 300); await p.waitForTimeout(900); assert.ok(await p.evaluate(() => scrollY) > y + 100, 'la molette verticale doit défiler'); await p.close(); },
  'carrousel : glisser au doigt': async () => { const p = await open(390, 844); await tour(p); const r = await p.locator('.carte').first().boundingBox(), s = await p.context().newCDPSession(p), y = r.y + 120; let x = r.x + 280;
    await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let i = 0; i < 9; i++) { x -= 20; await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await p.waitForTimeout(16); }
    await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(800); assert.equal(await rang(p), '2/7'); await p.close(); },
  'carrousel : la carte vide ne mène nulle part': async () => { const p = await open(1366, 768, '/', {}, false); await tour(p); assert.ok(await p.isVisible('.pas')); assert.equal(await p.locator('.vide').count(), 1); for (let i = 0; i < 8; i++) { await p.click('#apres'); await p.waitForTimeout(700); } assert.equal(await actif(p), 7); assert.match(await p.innerText("#rang"), /7\/7/); for (let i = 0; i < 8; i++) { await p.click('#avant'); await p.waitForTimeout(700); } assert.equal(await actif(p), 1); const r = await p.locator('.carte').first().boundingBox();
    await p.mouse.move(r.x + 300, r.y + 100); await p.mouse.down(); await p.mouse.move(r.x + 560, r.y + 100, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(900);
    assert.equal(await actif(p), 1); const f = await p.locator('.carte').first().boundingBox(); assert.ok(Math.abs(f.x - r.x) < 2, 'la carte doit revenir au centre'); await p.close(); },
  'pile : chaque projet se fige puis passe sous le suivant': async () => { for (const [w, h] of [[1366, 768], [390, 844]]) { const p = await open(w, h);
    for (let i = 0; i < 4; i++) { await p.evaluate((i) => { const P = document.querySelector('#pile'), k = [...P.children], g = parseFloat(getComputedStyle(P).rowGap); scrollTo(0, P.getBoundingClientRect().top + scrollY + i * (k[0].offsetHeight + g) - parseFloat(k[i].style.top) + 4); }, i); await p.waitForTimeout(350);
      const d = await p.evaluate((i) => { const c = document.querySelectorAll('.work')[i], r = c.getBoundingClientRect(), e = document.elementFromPoint(innerWidth / 2, Math.max(r.top, 60) + 150); return { top: r.top - parseFloat(c.style.top), vu: c.contains(e) }; }, i); assert.ok(Math.abs(d.top) < 6 && d.vu, `${w} carte ${i + 1} ${JSON.stringify(d)}`); }
    await p.close(); } },
  'pile : le clavier amène la carte du lien choisi': async () => { const p = await open(1366, 768); await p.evaluate(() => document.querySelector('.work a').focus()); for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(1500); const ok = await p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return a === e; }); assert.ok(ok, `lien ${i + 2} caché`); } await p.close(); },
  'tailles : rien ne dépasse, tout le texte est lisible': async () => { await Promise.all(['/', '/en/'].map(async (path) => { for (const [w, h] of SIZES) { const p = await open(w, h, path);
    const d = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, trop: [...document.querySelectorAll('.work,.carte')].filter((c) => c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1).length, fond: [...document.querySelectorAll('.work')].every((c) => parseFloat(c.style.top) + c.offsetHeight <= innerHeight + 1), img: [...document.querySelectorAll('.carte')].map((c) => c.offsetWidth) }));
    assert.ok(d.sw <= w + 1 && d.iw === w && !d.trop && d.fond, `${path} ${w}x${h} ${JSON.stringify(d)}`); assert.deepEqual(p.err, []); await p.context().close(); } })); },
  'sans JavaScript : tous les projets restent accessibles': async () => { const p = await open(1366, 768, '/', { javaScriptEnabled: false }, false); assert.equal(await p.locator('.work a').count(), 8); assert.equal(await p.locator('.carte a').count(), 14); assert.ok(await p.isVisible('.carte >> nth=0')); assert.ok(await p.isHidden('.pas')); await p.close(); },
  'anglais : cartes et boutons traduits': async () => { const p = await open(1366, 768, '/en/'); assert.equal(await p.getAttribute('#apres', 'aria-label'), 'Next project'); assert.match(await p.innerText('.autres h2'), /My other projects/); await p.close(); },
};
const ko = await run(T, 4); await b.close(); process.exit(ko ? 1 : 0);
