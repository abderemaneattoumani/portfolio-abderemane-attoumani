// Navigation, langues, formulaire, animations, responsive. Lancer « npm run build » avant.
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import EN, { SAME } from '../src/i18n/en.js';
import { launch, goTo, inside, run } from './outils.mjs';
const srv = await preview({ preview: { port: 4199 }, logLevel: 'error' }), base = srv.resolvedUrls.local[0].replace(/\/$/, ''), b = await launch();
const scene = async (path, f, o = {}, skip = true) => {
  const c = await b.newContext({ viewport: { width: 1374, height: 900 }, ...o }); if (skip) await inside(c);
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(base + path); await p.waitForTimeout(400); await f(p, c); assert.deepEqual(errs, []); await c.close();
};
const intro = (p) => p.evaluate(() => getComputedStyle(document.querySelector('.hero-in h1')).opacity);
const T = {
  'entrée : on part de loin et on approche, même animations Windows coupées': () => scene('/', async (p) => {
    const shot = async () => (await p.screenshot({ clip: { x: 780, y: 330, width: 260, height: 60 } })).length;
    await p.waitForTimeout(500); assert.ok(await p.isVisible('#gate')); const far = await shot();
    await p.click('#without'); await p.waitForTimeout(900); assert.equal(await intro(p), '0'); await p.waitForTimeout(3600);
    assert.equal(await intro(p), '1'); assert.notEqual(await shot(), far); assert.ok(await p.isHidden('#gate'));
  }, { reducedMotion: 'reduce' }, false),
  'son : activer puis couper': () => scene('/', async (p) => { await p.click('#with'); assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'true'); await p.waitForTimeout(3000); await p.click('#sound'); assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false'); }, {}, false),
  "ordinateur : retour à l'accueil en moins de 3 s, sans écran d'entrée": () => scene('/', async (p) => {
    await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(700); await p.click('#again'); await p.waitForTimeout(2700);
    assert.ok(await p.evaluate(() => scrollY) < 5); assert.ok(await p.isHidden('#portal')); assert.ok(await p.isHidden('#gate'));
  }, { reducedMotion: 'reduce' }),
  "nom : ramène en haut, adresse propre, pas d'écran d'entrée": () => scene('/#stages', async (p) => {
    await p.waitForTimeout(500); assert.ok(await p.evaluate(() => scrollY) > 1000); await p.click('.me'); await p.waitForTimeout(3200);
    assert.ok(await p.evaluate(() => scrollY) < 5); assert.equal(p.url(), base + '/'); assert.ok(await p.isHidden('#gate'));
    await p.goto(base + '/bts.html'); await p.click('.bar a'); await p.waitForTimeout(500); assert.ok(await p.isHidden('#gate'));
  }),
  'menu : chaque lien mène à sa section': () => scene('/', async (p) => { for (const id of ['stages', 'projets', 'contact']) { await p.click(`header a[href="#${id}"]`); await p.waitForTimeout(3100); const y = await p.evaluate((i) => document.getElementById(i).getBoundingClientRect().top, id); assert.ok(Math.abs(y) < 60, `${id} ${y}`); assert.equal(p.url(), base + '/'); } }),
  'liens externes : nouvel onglet, page actuelle conservée': () => scene('/', async (p, c) => {
    await c.route(/github\.com|linkedin\.com/, (r) => r.fulfill({ body: 'ok' })); await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(600);
    for (const s of ['footer a[href*="github"]', '.ways a[href*="linkedin"]']) { const [n] = await Promise.all([c.waitForEvent('page'), p.click(s)]); assert.match(n.url(), /github|linkedin/); assert.equal(p.url(), base + '/'); await n.close(); }
    const bad = await p.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].filter((a) => a.target !== '_blank' || !/noopener/.test(a.rel)).length); assert.equal(bad, 0);
  }),
  'langue : bascule sur place, aller et retour identiques': () => scene('/', async (p) => {
    const text = () => p.evaluate(() => document.body.innerText + document.title); const fr = await text(); await p.click('#lang');
    assert.equal(p.url(), base + '/en/'); assert.equal(await p.getAttribute('html', 'lang'), 'en'); assert.match(await text(), /The rest is still to explore/);
    await p.click('#lang'); assert.equal(await text(), fr); assert.equal(p.url(), base + '/');
  }),
  'langue : aucun texte français oublié': async () => {
    const known = new Set([...SAME, ...Object.values(EN)]), left = [];
    for (const f of ['index', 'bts']) { const h = readFileSync(`dist/en/${f}.html`, 'utf8').replace(/&amp;/g, '&'); for (const m of h.matchAll(/>([^<>]+)</g)) { const s = m[1].replace(/\s+/g, ' ').trim(); if (s && !known.has(s)) left.push(s); } for (const m of h.matchAll(/(?:alt|aria-label|title)="([^"]+)"/g)) if (!known.has(m[1]) && m[1] !== 'Version française') left.push(m[1]); }
    assert.deepEqual(left, []); assert.equal(new Set(Object.values(EN)).size, Object.keys(EN).length, 'traductions en double');
    await scene('/en/bts.html', async (p) => { assert.match(await p.innerText('h2'), /Exam E5/); await p.click('#lang'); assert.match(await p.innerText('h2'), /Épreuve E5/); });
  },
  'formulaire : erreurs claires, puis envoi à Formspree avec un objet classé': () => scene('/', async (p, c) => {
    const sent = []; let status = 200; await c.route('https://formspree.io/**', (r) => { sent.push([r.request().url(), JSON.parse(r.request().postData())]); r.fulfill({ status, headers: { 'access-control-allow-origin': '*' }, body: '{}' }); });
    await p.waitForTimeout(2800); await p.click('#form [type=submit]');
    assert.deepEqual(await p.locator('.err').allInnerTexts(), ['Indiquez votre nom.', 'Indiquez une adresse e-mail valide, par exemple nom@exemple.fr.', 'Choisissez un motif.', 'Indiquez un objet.', 'Écrivez au moins 10 caractères.']);
    await p.fill('#f-name', 'Test'); await p.fill('#f-mail', 'test@example.com'); await p.selectOption('#f-why', 'Alternance'); await p.fill('#f-sub', 'Poste à Paris'); await p.fill('#f-msg', 'Bonjour, ceci est un test.');
    await p.click('#form [type=submit]'); await p.waitForTimeout(300);
    assert.equal(sent[0][0], 'https://formspree.io/f/xeakpaka'); assert.equal(sent[0][1]._subject, '[Portfolio, Alternance] Poste à Paris'); assert.match(await p.innerText('#state'), /Message envoyé/); assert.equal(await p.inputValue('#f-sub'), '');
  }),
  "formulaire : si l'envoi échoue, on le dit et on garde le message": async () => {
    const c = await b.newContext(); await inside(c); const p = await c.newPage(); await c.route('https://formspree.io/**', (r) => r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
    await p.goto(base + '/en/'); await p.waitForTimeout(3100); await p.fill('#f-name', 'Test'); await p.fill('#f-mail', 'test@example.com'); await p.selectOption('#f-why', { label: 'Question' }); await p.fill('#f-sub', 'Hello'); await p.fill('#f-msg', 'Hello, this is a test.');
    await p.click('#form [type=submit]'); await p.waitForTimeout(300); assert.match(await p.innerText('#state'), /wasn't sent/); assert.equal(await p.inputValue('#f-msg'), 'Hello, this is a test.'); await c.close();
  },
  'cube et réseau : on les attrape, ils tournent, le texte reste sélectionnable': () => scene('/', async (p) => {
    const turned = async () => { await p.waitForTimeout(1200); return Number(await p.getAttribute('#cosmos', 'data-turned')); };
    for (const at of [2.4, 2.75, 5.1, 6.5]) {
      await goTo(p, at); await p.waitForTimeout(900); const t0 = await turned(); await p.mouse.move(1000, 450); assert.ok(await p.evaluate(() => document.documentElement.classList.contains('grab')), `non saisissable en ${at}`);
      await p.mouse.down(); assert.ok(await p.evaluate(() => document.documentElement.classList.contains('held'))); await p.mouse.move(1250, 520, { steps: 8 }); await p.mouse.up();
      assert.ok(await p.evaluate(() => !document.documentElement.classList.contains('held'))); assert.ok(await turned() > t0 + 0.4, `n'a pas tourné en ${at}`);
    }
    const dt = await p.locator('#savoir dt').nth(2).boundingBox(); await p.mouse.move(dt.x + 5, dt.y + 8); await p.mouse.down(); assert.ok(await p.evaluate(() => !document.documentElement.classList.contains('held'))); await p.mouse.up();
  }, { reducedMotion: 'reduce' }),
  "son : l'ordinateur relance la musique au début, sans silence ni saturation": async () => {
    const c = await b.newContext({ viewport: { width: 1374, height: 900 } });
    await c.addInitScript(() => { const link = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode) { const n = this.context.createAnalyser(); n.fftSize = 8192; link.call(this, n); window.ear = () => { const x = new Float32Array(8192); n.getFloatTimeDomainData(x); return [Math.sqrt(x.reduce((s, v) => s + v * v, 0) / 8192), Math.max(...x.map(Math.abs))]; }; } return link.call(this, d, ...a); }; });
    const p = await c.newPage(); await p.goto(base); await p.waitForTimeout(400); await p.click('#with'); await p.waitForTimeout(5000);
    await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(700); const before = await p.evaluate(() => ear()); await p.click('#again');
    const L = []; for (let i = 0; i < 10; i++) { await p.waitForTimeout(400); L.push(await p.evaluate(() => ear())); }
    console.log('      niveau avant', before[0].toFixed(3), 'puis', L.map((x) => x[0].toFixed(3)).join(' '));
    assert.ok(L.every(([r, m]) => r > 0.002 && m < 1), 'silence ou saturation'); assert.ok(Math.max(...L.slice(1, 5).map((x) => x[0])) > before[0], 'transition inaudible'); assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'true'); await c.close();
  },
  'volume : visible avec le son, règle vraiment le niveau, est retenu': async () => {
    const c = await b.newContext(); await c.addInitScript(() => { const link = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode) { const n = this.context.createAnalyser(); n.fftSize = 16384; link.call(this, n); window.ear = () => { const x = new Float32Array(16384); n.getFloatTimeDomainData(x); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / 16384); }; } return link.call(this, d, ...a); }; });
    const p = await c.newPage(); await p.goto(base); await p.waitForTimeout(400); assert.ok(await p.isHidden('#volume')); await p.click('#with'); await p.waitForTimeout(6000); assert.ok(await p.isVisible('#volume'));
    const hear = async (v) => { await p.fill('#volume', String(v)); await p.waitForTimeout(900); return p.evaluate(() => ear()); };
    const [mid, max, low, none] = [await hear(60), await hear(100), await hear(20), await hear(0)]; console.log('      60 %', mid.toFixed(3), '100 %', max.toFixed(3), '20 %', low.toFixed(3), '0 %', none.toFixed(4));
    assert.ok(max > mid && mid > low && none < 0.001); await hear(35); await p.reload(); assert.equal(await p.inputValue('#volume'), '35');
    await p.evaluate(() => localStorage.setItem('volume', '"><img src=x>')); await p.reload(); assert.equal(await p.inputValue('#volume'), '60'); await c.close();
  },
  'en-tête : rien ne se chevauche, son activé, de 320 à 1920 px': async () => {
    for (const path of ['/', '/en/']) await scene(path, async (p) => {
      await p.click('#with'); await p.waitForTimeout(800);
      for (const [w, h] of [[320, 568], [375, 667], [414, 896], [600, 960], [601, 960], [667, 375], [768, 1024], [820, 1180], [932, 430], [1024, 768], [1280, 720], [1920, 1080]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(60);
        const r = await p.evaluate(() => { const B = [...document.querySelectorAll('.me,nav a,#lang,#volume,#sound')].map((e) => [e.id || e.textContent, e.getBoundingClientRect()]), o = []; B.forEach(([n, x], i) => { if (x.left < 0 || x.right > innerWidth) o.push(n + ' sort'); B.slice(i + 1).forEach(([m, y]) => { if (x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom) o.push(`${n}/${m}`); }); }); return o; });
        assert.deepEqual(r, [], `${path} ${w}px`); }
    }, {}, false);
  },
  'CV : la bonne langue, un vrai PDF': () => scene('/', async (p) => {
    for (const [l, f] of [['fr', 'cv_abderemane_attoumani.pdf'], ['en', 'cv_abderemane_attoumani_en.pdf']]) { const h = await p.getAttribute('.ways a[download]', 'href'); assert.equal(h, '/cv/' + f); assert.equal(Buffer.from(await (await fetch(base + h)).arrayBuffer()).subarray(0, 4).toString(), '%PDF'); if (l === 'fr') await p.click('#lang'); }
    assert.match(readFileSync('dist/en/index.html', 'utf8'), /attoumani_en\.pdf/);
  }),
  'responsive : aucun débordement, de 320 à 2560 px, dans les deux langues': async () => {
    for (const path of ['/', '/en/', '/bts.html', '/404.html']) await scene(path, async (p) => {
      for (const [w, h] of [[320, 568], [360, 740], [430, 932], [768, 1024], [844, 390], [1024, 768], [1374, 900], [2560, 1300]]) {
        await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150);
        const r = await p.evaluate(() => { const o = [...document.querySelectorAll('header a,header button,h1,h2,h3,p,input,select,textarea,li,dd')].filter((e) => !e.closest('.trap,.scroll,#gate,.fall,.carte[inert]') && !e.matches('.fall') && e.offsetWidth && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)); return [document.documentElement.scrollWidth - innerWidth, o.map((e) => e.textContent.slice(0, 30))]; });
        assert.ok(r[0] <= 0 && !r[1].length, `${path} ${w}px : ${JSON.stringify(r)}`);
      }
    });
  },
  'sans JavaScript et sans 3D : tout reste lisible': async () => {
    await scene('/', async (p) => { assert.ok(await p.isVisible('h1')); assert.ok(await p.isHidden('#gate')); assert.ok(await p.isVisible('#projets h2')); }, { javaScriptEnabled: false }, false);
    await scene('/?sans3d', async (p) => assert.ok(await p.evaluate(() => document.documentElement.classList.contains('flat'))));
  },
};
const ko = await run(T, 4); await b.close(); await srv.close(); process.exit(ko ? 1 : 0);
