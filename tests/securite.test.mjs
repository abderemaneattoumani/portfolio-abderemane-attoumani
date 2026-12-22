// Attaques simulées contre le site construit, en local uniquement.
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { launch, inside, run } from './outils.mjs';
const srv = await preview({ preview: { port: 4198 }, logLevel: 'error' }), base = srv.resolvedUrls.local[0].replace(/\/$/, ''), b = await launch();
const files = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? files(`${d}/${f}`) : [`${d}/${f}`]));
const all = files('dist'), text = all.filter((f) => /\.(html|js|css|txt|xml|svg)$/.test(f)).map((f) => [f, readFileSync(f, 'utf8')]);
const open = async (path) => { const c = await b.newContext(); await inside(c); const p = await c.newPage(); p.csp = []; p.pop = 0; p.on('dialog', (d) => { p.pop++; d.dismiss(); }); p.on('console', (m) => /Content Security|Trusted/i.test(m.text()) && p.csp.push(m.text())); await p.goto(base + path); await p.waitForTimeout(500); return p; };
const T = {
  'en-têtes de protection présents sur toutes les pages': async () => {
    for (const u of ['/', '/en/', '/bts.html', '/404.html']) { const h = (await fetch(base + u)).headers; const csp = h.get('content-security-policy');
      for (const s of ["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "require-trusted-types-for 'script'"]) assert.ok(csp.includes(s), s);
      assert.ok(!/unsafe|\*/.test(csp)); assert.equal(h.get('x-content-type-options'), 'nosniff'); assert.equal(h.get('x-frame-options'), 'DENY'); }
    const v = JSON.parse(readFileSync('vercel.json')).headers[0].headers; assert.ok(v.some((h) => h.key === 'Strict-Transport-Security'));
  },
  'la page fonctionne sans enfreindre sa propre politique': async () => { for (const u of ['/', '/en/', '/bts.html', '/404.html']) { const p = await open(u); await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(600); assert.deepEqual(p.csp, []); await p.context().close(); } },
  "injection par l'adresse : sans effet": async () => {
    const X = encodeURIComponent('<img src=x onerror=alert(1)>');
    for (const u of [`/?lang=${X}`, `/#${X}`, "/?q='-alert(1)-'", '/#javascript:alert(1)', `/en/?sans3d=${X}`, '/?__proto__[x]=1']) { const p = await open(u); assert.equal(p.pop, 0); assert.equal(await p.locator('img[src=x]').count(), 0); assert.equal(await p.evaluate(() => ({}).x), undefined); await p.context().close(); }
  },
  'script injecté dans la page : bloqué par le navigateur': async () => {
    const p = await open('/'); const r = await p.evaluate(async () => {
      let sink = 'passé'; try { document.body.innerHTML += '<b>x</b>'; } catch { sink = 'bloqué'; }
      // Hors de l'appel du débogueur, qui a le droit de contourner la règle.
      const ev = await new Promise((ok) => setTimeout(() => { try { (0, eval)('1'); ok('passé'); } catch { ok('bloqué'); } }, 300));
      const s = document.createElement('div'); try { s.setAttribute('onclick', 'window.pwn=1'); } catch {} document.body.append(s); s.click();
      let out = 'passé'; try { await fetch('https://example.com/vol'); } catch { out = 'bloqué'; }
      return [sink, ev, window.pwn ?? 'bloqué', out]; });
    assert.deepEqual(r, ['bloqué', 'bloqué', 'bloqué', 'bloqué']); await p.context().close();
  },
  'piégeage dans une autre page (clickjacking) : refusé': async () => {
    const evil = createServer((_, r) => { r.setHeader('content-type', 'text/html'); r.end(`<iframe src="${base}/"></iframe>`); }).listen(4197); const c = await b.newContext(), p = await c.newPage(); await p.goto('http://localhost:4197'); await p.waitForTimeout(700);
    const f = p.frames()[1]; assert.ok(!f || !(await f.$('#gate').catch(() => null))); evil.close(); await c.close();
  },
  'formulaire : code malveillant envoyé comme simple texte, robots ignorés': async () => {
    const p = await open('/'), sent = []; await p.context().route('https://formspree.io/**', (r) => { sent.push(r.request().postData()); r.fulfill({ status: 200, body: '{}' }); });
    const nav = []; p.on('request', (r) => r.url().startsWith('mailto') && nav.push(r.url()));
    await p.waitForTimeout(3000); await p.fill('#f-name', '<script>alert(1)</script>'); await p.fill('#f-mail', 'a@b.fr\nBcc: x@y.z'.replace('\n', '')); await p.fill('#f-msg', '"><img src=x onerror=alert(1)> bonjour'); await p.selectOption('#f-why', 'Autre'); await p.fill('#f-sub', '<b onclick=alert(1)>x</b>'); await p.click('#form [type=submit]');
    assert.ok(await p.innerText('#e-mail'), 'adresse piégée acceptée'); await p.fill('#f-mail', 'a@b.fr'); await p.evaluate(() => { document.querySelector('#f-gotcha').value = 'robot'; }); await p.click('#form [type=submit]'); await p.waitForTimeout(400);
    assert.equal(sent.length, 0); assert.equal(p.pop, 0); assert.equal(await p.locator('img[src=x]').count(), 0); await p.fill('#f-msg', 'x'.repeat(9000)); assert.ok((await p.inputValue('#f-msg')).length >= 3000); await p.context().close();
  },
  'fichiers privés inaccessibles': async () => {
    const raw = (path) => new Promise((ok) => request({ host: 'localhost', port: 4198, path }, (r) => { let d = ''; r.on('data', (x) => (d += x)); r.on('end', () => ok(d)); }).end());
    for (const u of ['/../package.json', '/%2e%2e/package.json', '/..%2fvercel.json', '/.env', '/.git/config', '/src/config.js', '/package.json']) { const d = await raw(u); assert.ok(!/"dependencies"|playwright-core|FORMSPREE_ID|\[core\]|"headers"/.test(d), u); }
  },
  'aucun secret, adresse e-mail, code source ni script extérieur publié': async () => {
    assert.ok(!all.some((f) => /\.map$|\.env|config\.js$/.test(f)));
    for (const [f, s] of text) { assert.ok(!/(sk-[a-z0-9]{20}|ghp_|AKIA[0-9A-Z]{16}|-----BEGIN|gsk_|vercel_[a-z0-9]{20})/i.test(s), f); assert.ok(!/attoumani\.abderemane@/.test(s), `adresse lisible dans ${f}`); if (f.endsWith('.html')) { assert.ok(!/<script(?![^>]*src="\/)[^>]*>/.test(s), f); assert.ok(!/ on\w+=|style="/.test(s), f); } }
  },
};
const ko = await run(T, 4); await b.close(); await srv.close(); process.exit(ko ? 1 : 0);
