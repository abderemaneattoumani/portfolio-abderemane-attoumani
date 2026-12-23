/* Les projets : une pile de cartes qui se recouvrent au défilement, puis un carrousel. */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- La pile : chaque carte se fige en haut, la suivante passe dessus ---------- */
export function setupPile(pile, scrollTo) {
  const cards = [...pile.children]; let H = 0, gap = 0, tops = [], start = 0;
  pile.classList.add('on');
  const natural = (i) => start + i * (H + gap);
  function layout() {
    const vh = innerHeight; pile.style.removeProperty('--h');
    H = Math.max(...cards.map((c) => c.offsetHeight)); pile.style.setProperty('--h', `${H}px`);
    gap = parseFloat(getComputedStyle(pile).rowGap) || 0; start = pile.getBoundingClientRect().top + scrollY;
    // Une carte plus haute que l'écran ne se fige qu'une fois lue jusqu'en bas.
    const small = innerWidth <= 600, head = small ? 58 : 84, foot = small ? 74 : 24, step = small ? 7 : 12, room = vh - head - foot - H - step * (cards.length - 1);
    tops = cards.map((c, i) => { const t = head + (room > 0 ? room / 2 : room) + i * step; c.style.top = `${t}px`; return t; });
  }
  function scrub() {
    let deep = 0;
    for (let i = cards.length - 1; i >= 0; i--) {
      cards[i].style.transform = deep ? `scale(${1 - deep * 0.035})` : '';
      cards[i].style.setProperty('--sous', Math.min(1, deep));
      deep += clamp(1 - (natural(i) - tops[i] - scrollY) / (H + gap));
    }
  }
  // Au clavier, on fait venir la carte qui contient le lien choisi.
  pile.addEventListener('focusin', (e) => {
    const i = cards.findIndex((c) => c.contains(e.target)); if (i < 0 || !e.target.matches(':focus-visible')) return;
    scrollTo(Math.max(0, natural(i) - tops[i]));
  });
  return { layout, scrub };
}

/* ---------- Le carrousel : glisser, flèches, clavier ou défilement horizontal ---------- */
export function setupTour(tour, prev, next, rank) {
  const cards = [...tour.querySelectorAll('.carte')], n = cards.length;
  // Les cartes vides attendent les prochains projets : on ne peut pas s'y arrêter.
  const reels = cards.filter((c) => !c.classList.contains('vide')).length, borne = (v) => reels < n ? clamp(v, 0, reels - 1) : v;
  let pos = 0, to = 0, raf = 0, last = 0, drag = null, wheel = 0, wheelAt = 0, now = -1;
  tour.classList.add('on'); prev.parentElement.hidden = reels < 2;
  const mod = (x) => ((x % n) + n) % n;
  const width = () => cards[0].offsetWidth * 0.62;
  function draw() {
    cards.forEach((c, i) => {
      let d = mod(i - pos); if (d > n / 2) d -= n;
      const a = Math.abs(d), x = a < 1 ? a * 0.62 : 0.62 + (a - 1) * 0.4, s = a < 1 ? 1 - a * 0.18 : 0.82 - (a - 1) * 0.14;
      c.style.transform = `translateX(${Math.sign(d) * x * 100}%) scale(${s})`;
      c.style.opacity = clamp((2.45 - a) / 0.4); c.style.zIndex = Math.round(100 - a * 10); c.style.setProperty('--loin', clamp(a) * 0.6 + clamp(a - 1) * 0.2);
    });
    const k = mod(Math.round(to)); if (k === now) return; now = k;
    cards.forEach((c, i) => { c.inert = i !== k; });
    rank.textContent = `${k + 1}/${reels}`;
  }
  function step(t) {
    const dt = Math.min(50, t - last); last = t;
    pos += (to - pos) * (1 - Math.exp(-dt / 110));
    if (Math.abs(to - pos) < 0.001) { pos = to = mod(to); raf = 0; draw(); return; }
    draw(); raf = requestAnimationFrame(step);
  }
  const go = (v) => { to = borne(v); draw(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const turn = (d) => go(Math.round(to) + d);
  prev.addEventListener('click', () => turn(-1)); next.addEventListener('click', () => turn(1));
  tour.parentElement.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); turn(d); } });

  tour.addEventListener('dragstart', (e) => e.preventDefault());
  tour.addEventListener('pointerdown', (e) => { if (e.button || drag) return; drag = { id: e.pointerId, x: e.clientX, from: pos, moved: false, vx: 0, px: e.clientX, pt: e.timeStamp }; });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) { if (Math.abs(dx) < 6) return; drag.moved = true; tour.classList.add('tire'); cancelAnimationFrame(raf); raf = 0; }
    drag.vx = (e.clientX - drag.px) / Math.max(1, e.timeStamp - drag.pt); drag.px = e.clientX; drag.pt = e.timeStamp;
    const v = drag.from - dx / width(); pos = borne(v) + (v - borne(v)) * 0.25; to = borne(Math.round(pos)); draw();
  });
  const drop = (e) => {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    const { moved, from, vx } = drag; drag = null; tour.classList.remove('tire');
    if (!moved) return;
    const base = Math.round(from), d = pos - from; // un petit geste suffit à changer de carte
    go(borne(pos) !== pos ? borne(pos) : Math.abs(d) > 0.5 ? Math.round(pos) : Math.abs(d) > 0.14 || Math.abs(vx) > 0.35 ? base + Math.sign(d) : base);
    tour.dataset.tire = '1'; setTimeout(() => { delete tour.dataset.tire; }, 60);
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('blur', drop);
  tour.addEventListener('click', (e) => {
    if (tour.dataset.tire) { e.preventDefault(); e.stopPropagation(); return; }
    const r = cards[now].getBoundingClientRect(); if (e.clientX > r.right) turn(1); else if (e.clientX < r.left) turn(-1);
  }, true);
  tour.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.timeStamp - wheelAt < 420) return;
    wheel += e.deltaX; if (Math.abs(wheel) > 40) { turn(Math.sign(wheel)); wheel = 0; wheelAt = e.timeStamp; }
  }, { passive: false });
  draw();
}
