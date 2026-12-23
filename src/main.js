import '@fontsource-variable/mona-sans/wdth.css';
import './style.css';
import Lenis from 'lenis';
import { createScene } from './scene.js';
import { createAudio } from './audio.js';
import { setLang, lang, t } from './i18n/index.js';
import { setupForm } from './form.js';
import { setupPile, setupTour } from './projets.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const root = document.documentElement;
const store = (k, v, s = 'localStorage') => { try { if (v === undefined) return window[s].getItem(k); window[s].setItem(k, v); } catch { return null; } };
/* « calm » : le visiteur a demandé moins d'animations dans les réglages de son appareil. */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.toggle('calm', calm);
const params = new URLSearchParams(location.search);

history.scrollRestoration = 'manual';
const audio = createAudio();
let scene = null;
try { if (!params.has('sans3d')) scene = createScene($('#cosmos'), { calm }); } catch (e) { console.info('3D indisponible, version simple affichée.'); }
if (!scene) root.classList.add('flat');

const lenis = new Lenis({ autoRaf: false, lerp: calm ? 0.25 : 0.085, wheelMultiplier: 0.9 });

const pile = setupPile($('#pile'), (y) => lenis.scrollTo(y, { duration: calm ? 0.6 : 1.1 }));
setupTour($('#tour'), $('#avant'), $('#apres'), $('#rang'));

/* ---------- Le voyage ---------- */
const sections = $$('[data-act]');
let tops = [], vh = innerHeight, slip = 0;
const certifs = $('.certifs'), summary = certifs.querySelector('summary');
function measure() {
  vh = innerHeight; pile.layout();
  tops = sections.map((s) => { const r = s.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, intro: s.id === 'projets' ? s.querySelector('.open').getBoundingClientRect().bottom - r.top : 0, ...(s.contains(certifs) && { extra: certifs.offsetHeight - summary.offsetHeight, pin: summary.getBoundingClientRect().bottom - r.top }) }; });
  scene?.resize();
}
function journey(y) {
  const m = y + vh * 0.5;
  // Au tout début, l'écran d'accueil commence à 0 et non à mi-hauteur.
  if (m < tops[0].h) return clamp(y / (tops[0].h - vh * 0.5));
  for (let i = tops.length - 1; i >= 0; i--) if (m >= tops[i].top) {
    let d = m - tops[i].top, { h, intro, extra = 0, pin } = tops[i];
    // La liste des certifications ne compte pas dans le voyage : la caméra attend pendant qu'on la lit.
    if (extra) { const stay = Math.min(extra + vh * 0.3, tops[i].h - pin - 1); d = d < pin ? d : pin + Math.max(0, d - pin - stay) * (h - extra - pin) / (h - pin - stay); h -= extra; }
    // Les projets : le cube garde son rythme, quelle que soit la longueur de la liste qui suit.
    return i + (intro ? (d < intro ? 0.2 * d / intro : 0.2 + 0.8 * clamp((d - intro) / (h - intro))) : clamp(d / h));
  }
  return 0;
}
const through = (i) => clamp((scrollY - tops[i].top) / Math.max(1, tops[i].h - vh));

const beats = $$('.beat'), fall = $('.fall'), hero = $('.hero-in');
function scrub(j) {
  const h = clamp(scrollY / (vh * 0.75));
  hero.style.opacity = 1 - h; hero.style.visibility = h >= 1 ? 'hidden' : '';
  const p = through(3), n = beats.length;
  beats.forEach((b, i) => {
    const a = p * n - i;
    const o = calm ? (a >= 0 && a < 1) || (i === n - 1 && a >= 1) || (i === 0 && a <= 0) : Math.min(i === 0 ? 1 : clamp(a / 0.22), i === n - 1 ? 1 : clamp((1 - a) / 0.2));
    b.style.opacity = Number(o);
  });
  // La phrase s'étire en tombant, comme la matière près de l'horizon.
  const f = through(4), s = clamp((f - 0.08) / 0.5);
  fall.style.opacity = clamp((f + 0.12) / 0.12) * (1 - clamp((s - 0.72) / 0.28));
  if (!calm) { fall.style.transform = `scale(${1 - s * 0.62}, ${1 + s ** 2.2 * 9})`; fall.style.fontStretch = `${125 - s * 50}%`; }
  if (j > 4.9 && j < 6.2) pile.scrub();
  root.classList.toggle('day', j > 4.82);
  root.style.setProperty('--trip', clamp(scrollY / (root.scrollHeight - vh)));
}

let j = 0, lastY = 0, lastDelta = 0, visible = true, noted = 0;
function frame(t) {
  if (!visible) return;
  requestAnimationFrame(frame);
  lenis.raf(t);
  slip *= Math.exp(-Math.abs(scrollY - lastY) / 260); lastDelta = Math.abs(scrollY - lastY);
  j = journey(scrollY) + slip;
  scrub(j);
  if (scene) {
    const v = lastDelta / 16; lastY = scrollY;
    scene.st.speed += (Math.min(v, 6) - scene.st.speed) * 0.06;
    scene.st.j = j; scene.render(t); if (t - noted > 1000) { noted = t; $('#cosmos').dataset.q = scene.quality.toFixed(2); $('#cosmos').dataset.j = j.toFixed(3); $('#cosmos').dataset.sealed = scene.sealed.toFixed(2); $('#cosmos').dataset.turned = scene.turned.toFixed(2); }
  }
  audio.follow(j);
}
addEventListener('pointermove', (e) => { if (scene && e.pointerType === 'mouse' && !calm) { scene.st.mx = e.clientX / innerWidth * 2 - 1; scene.st.my = 1 - e.clientY / innerHeight * 2; } });
/* Ouvrir ou fermer la liste ne doit pas bouger la caméra : on garde l'écart, et il s'efface en défilant. */
certifs.addEventListener('toggle', () => { if (scene) scene.st.seal = certifs.open ? 1 : 0; const was = journey(scrollY) + slip; measure(); slip = was - journey(scrollY); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 120); });
new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(measure, 120); }).observe($('main'));
document.addEventListener('visibilitychange', () => { audio.hush(document.hidden); const was = visible; visible = !document.hidden; if (visible && !was) requestAnimationFrame(frame); });

/* Du fond de l'espace jusqu'au trou noir */
function approach(ms = 3400) {
  root.classList.add('flying'); setTimeout(() => root.classList.remove('flying'), ms * 0.62);
  if (!scene) return;
  const t0 = performance.now(); if (!calm) scene.st.speed = 6;
  (function step(now) {
    const p = clamp((now - t0) / ms), e = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
    scene.st.intro = 1 - e; if (p < 1) requestAnimationFrame(step);
  })(t0);
}

/* ---------- Entrée ---------- */
const gate = $('#gate'), soundBtn = $('#sound'), volume = $('#volume');
const kept = Number(store('volume') ?? NaN); if (kept >= 0 && kept <= 100) volume.value = kept;
audio.volume = volume.value / 100;
volume.addEventListener('input', () => { audio.volume = volume.value / 100; store('volume', volume.value); });
function showSound() { volume.hidden = !audio.on; soundBtn.setAttribute('aria-pressed', audio.on); soundBtn.querySelector('span').textContent = t(audio.on ? 'Couper le son' : 'Activer le son'); }
function enter(withSound) {
  if (gate.classList.contains('gone')) return;
  if (withSound) audio.toggle(true);
  store('in', '1', 'sessionStorage');
  showSound(); gate.classList.add('gone'); root.classList.add('in'); $('#top').inert = false; $('main').inert = false;
  lenis.start(); approach(); setTimeout(() => { gate.hidden = true; }, 700);
}
$('#with').addEventListener('click', () => enter(true));
$('#without').addEventListener('click', () => enter(false));
soundBtn.addEventListener('click', () => { audio.toggle(); showSound(); });
measure();
/* Pas d'écran d'entrée si on vient d'une autre page du site ou d'un lien direct vers une section. */
const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
const goal = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
const skip = store('skip', undefined, 'sessionStorage') === '1'; store('skip', '0', 'sessionStorage');
if (goal || skip || (store('in', undefined, 'sessionStorage') === '1' && !reload)) {
  gate.hidden = true; gate.classList.add('gone'); root.classList.add('in'); if (scene) scene.st.intro = 0;
  if (goal) lenis.scrollTo(goal, { immediate: true, force: true });
} else { lenis.stop(); $('#top').inert = true; $('main').inert = true; $('#with').focus({ preventScroll: true }); }
const clean = () => history.replaceState(null, '', lang === 'en' ? '/en/' : '/');
if (location.hash) clean();

/* ---------- Liens internes : l'adresse reste propre ---------- */
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const el = document.getElementById(a.hash.slice(1)); if (!el) return;
  e.preventDefault(); lenis.scrollTo(el, { duration: calm ? 1 : 2.6 });
  el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true });
}));
$('.me').addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); clean(); lenis.scrollTo(0, { duration: calm ? 1 : 2.6 });
});

/* ---------- Langue ---------- */
const langBtn = $('#lang');
function showLang() {
  const en = lang === 'en';
  langBtn.textContent = en ? 'FR' : 'EN'; langBtn.lang = langBtn.hreflang = en ? 'fr' : 'en';
  langBtn.setAttribute('href', en ? '/' : '/en/'); langBtn.setAttribute('aria-label', en ? 'Version française' : 'English version');
  $('.me').setAttribute('href', en ? '/en/' : '/');
}
langBtn.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); setLang(lang === 'en' ? 'fr' : 'en'); showLang(); clean();
});
showLang(); showSound();

/* ---------- Le cube et le réseau se manipulent ---------- */
if (scene) {
  const TEXT = '.work,.autres,a,button,input,textarea,select,label,h2,h3,p,li,dt,dd,img,figure,header,form';
  let grip = null, px = 0, py = 0;
  // Zones où la forme est visible et libre : le réseau des stages, le cube, puis les neurones.
  const right = (e) => innerWidth < 760 || e.clientX > innerWidth * 0.36;
  const reach = (e) => (j > 2.02 && j < 2.98 && right(e)) || (j > 4.97 && j < 5.32) || (j > 6.04 && j < 6.96 && right(e));
  const free = (e) => reach(e) && e.target instanceof Element && !e.target.closest(TEXT);
  const send = (e) => { scene.move((e.clientX - px) / innerWidth, (e.clientY - py) / innerWidth, e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); px = e.clientX; py = e.clientY; };
  const drop = () => { if (grip === null) return; grip = null; scene.hold(false); root.classList.remove('held'); };
  addEventListener('pointerdown', (e) => { if (e.button || grip !== null || !free(e)) return; grip = e.pointerId; px = e.clientX; py = e.clientY; scene.hold(true); root.classList.add('held'); });
  addEventListener('pointermove', (e) => {
    if (grip !== null) { if (e.pointerId === grip) send(e); return; }
    if (e.pointerType !== 'mouse') return;
    root.classList.toggle('grab', free(e));
    if (reach(e)) send(e); else { px = e.clientX; py = e.clientY; }
  });
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('blur', drop);
}

setupForm($('#form'), $('#mail'));

/* ---------- L'ordinateur : on entre dans l'écran, on ressort à l'accueil ---------- */
const laptop = $('#again'), portal = $('#portal');
laptop.addEventListener('click', async () => {
  if (laptop.classList.contains('go')) return;
  lenis.stop(); laptop.classList.add('go'); audio.rewind();
  await new Promise((ok) => setTimeout(ok, 380)); // l'ordinateur se met de face
  const r = $('.screen').getBoundingClientRect(), px = (n) => `${n}px`;
  portal.hidden = false;
  const zoom = portal.animate([
    { left: px(r.left), top: px(r.top), width: px(r.width), height: px(r.height), borderRadius: '10px' },
    { left: '0px', top: '0px', width: px(innerWidth), height: px(innerHeight), borderRadius: '0px' },
  ], { duration: 720, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'forwards' });
  await zoom.finished.catch(() => {});
  if (scene) scene.st.intro = 0;
  lenis.start(); lenis.scrollTo(0, { immediate: true, force: true }); clean(); laptop.classList.remove('go');
  await new Promise((ok) => setTimeout(ok, 260)); // le temps que la vraie scène soit nette derrière
  await portal.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease', fill: 'forwards' }).finished.catch(() => {});
  portal.hidden = true; portal.getAnimations().forEach((a) => a.cancel());
  $('#accueil').focus({ preventScroll: true });
});

requestAnimationFrame(frame);
