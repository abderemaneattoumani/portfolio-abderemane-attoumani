import { defineConfig } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import TEXTES from './src/i18n/en.js';
const EN = Object.fromEntries(Object.entries(TEXTES).map(([f, e]) => [f.replace(/\s+/g, ' '), e]));

const SITE = 'https://abderemaneattoumani.vercel.app';
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
/* Mêmes en-têtes en local qu'en ligne, sauf ceux qui imposent HTTPS (impossible sur localhost). */
const local = Object.fromEntries(vercel.headers[0].headers.filter((h) => h.key !== 'Strict-Transport-Security').map((h) => [h.key, h.value.replace('; upgrade-insecure-requests', '')]));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export function toEnglish(html) {
  const swap = (s, q) => { const k = s.replace(/\s+/g, ' ').trim(); return Object.hasOwn(EN, k) ? s.match(/^\s*/)[0] + (q ? esc(EN[k]) : EN[k].replace(/&/g, '&amp;').replace(/</g, '&lt;')) + s.match(/\s*$/)[0] : s; };
  return html
    .replace(/>([^<>]+)</g, (_, s) => `>${swap(s)}<`)
    .replace(/\b(alt|aria-label|title|content|placeholder)="([^"]*)"/g, (_, a, s) => `${a}="${swap(s, true)}"`)
    .replace('<html lang="fr">', '<html lang="en">')
    .replace(/(rel="canonical" href="|property="og:url" content=")(https:\/\/[^/"]+)\//g, '$1$2/en/')
    .replaceAll('href="/bts.html"', 'href="/en/bts.html"').replace('cv_abderemane_attoumani.pdf', 'cv_abderemane_attoumani_en.pdf').replace('class="me" href="/"', 'class="me" href="/en/"').replace('<p class="bar"><a href="/">', '<p class="bar"><a href="/en/">').replace('href="/#contact"', 'href="/en/#contact"')
    .replace(/<a id="lang"[^>]*>EN<\/a>/, (m) => `<a id="lang" href="${m.includes('bts.html') ? '/bts.html' : '/'}" hreflang="fr" lang="fr" aria-label="Version française">FR</a>`);
}
const english = { name: 'pages-anglaises', apply: 'build', closeBundle() {
  mkdirSync('dist/en', { recursive: true });
  for (const f of ['index.html', 'bts.html']) writeFileSync(`dist/en/${f}`, toEnglish(readFileSync(`dist/${f}`, 'utf8')));
  const year = new Date(Date.now() + 330 * 864e5).toISOString().slice(0, 19) + 'Z';
  mkdirSync('dist/.well-known', { recursive: true });
  writeFileSync('dist/.well-known/security.txt', `Contact: ${SITE}/#contact\nExpires: ${year}\nPreferred-Languages: fr, en\nCanonical: ${SITE}/.well-known/security.txt\n`);
} };

export default defineConfig({
  plugins: [english],
  preview: { headers: local },
  build: { sourcemap: false, assetsInlineLimit: 0, modulePreload: { polyfill: false }, chunkSizeWarningLimit: 700, rollupOptions: { input: { index: 'index.html', bts: 'bts.html', 404: '404.html' } } },
});
