import EN from './en.js';
const back = Object.fromEntries(Object.entries(EN).map(([f, e]) => [e, f]));
/* La clé garde ses espaces insécables ; la recherche, elle, les ignore. */
const aller = Object.fromEntries(Object.entries(EN).map(([f, e]) => [f.replace(/\s+/g, ' '), e]));
const ATTR = ['alt', 'aria-label', 'title', 'content', 'placeholder'];
const LINKS = { '/bts.html': '/en/bts.html', '/cv/cv_abderemane_attoumani.pdf': '/cv/cv_abderemane_attoumani_en.pdf' };
export let lang = document.documentElement.lang === 'en' ? 'en' : 'fr';
export const t = (fr) => (lang === 'en' ? EN[fr] ?? fr : fr);

/* Remplace les textes sur place : ni rechargement, ni coupure du son. Uniquement du texte, jamais de HTML. */
export function setLang(to) {
  if (to === lang) return;
  const map = to === 'en' ? aller : back; lang = to;
  const swap = (s) => { const k = s.replace(/\s+/g, ' ').trim(); return Object.hasOwn(map, k) ? s.match(/^\s*/)[0] + map[k] + s.match(/\s*$/)[0] : s; };
  const w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, p = n.parentNode.nodeName; if (p !== 'SCRIPT' && p !== 'STYLE') { const v = swap(n.data); if (v !== n.data) n.data = v; } }
  for (const a of ATTR) for (const e of document.querySelectorAll(`[${a}]`)) e.setAttribute(a, swap(e.getAttribute(a)));
  for (const [f, e] of Object.entries(LINKS)) for (const a of document.querySelectorAll(`a[href="${to === 'en' ? f : e}"]`)) a.setAttribute('href', to === 'en' ? e : f);
  document.documentElement.lang = to;
}
