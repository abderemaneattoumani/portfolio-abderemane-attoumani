import { chromium } from 'playwright-core';
export const launch = () => chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
/* Place la page à la position j du voyage */
export const goTo = (p, j) => p.evaluate((j) => { const s = document.querySelectorAll('[data-act]')[Math.floor(j)], r = s.getBoundingClientRect(); window.scrollTo(0, j < 1 ? j * (r.height - innerHeight / 2) : r.top + scrollY + (j % 1) * r.height - innerHeight / 2); }, j);
/* Arrive sur la page sans l'écran d'entrée */
export const inside = (c) => c.addInitScript(() => { try { sessionStorage.setItem('skip', '1'); } catch {} });
export async function run(T, size = 3) {
  let ko = 0; const L = Object.entries(T);
  for (let i = 0; i < L.length; i += size) await Promise.all(L.slice(i, i + size).map(async ([n, f]) => { try { await f(); console.log('ok   ', n); } catch (e) { ko++; console.log('ÉCHEC', n, '\n     ', e.message.slice(0, 600)); } }));
  console.log(ko ? `${ko} échec(s)` : 'Tout passe'); return ko;
}
