import { FORMSPREE_ID, MAIL } from './config.js';
import { t } from './i18n/index.js';

const address = () => MAIL.join('@');
const compose = (subject = '', body = '') => { location.href = `mailto:${address()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; };
const LIMIT = { name: 80, email: 120, motif: 20, objet: 100, message: 3000 };
const RULES = {
  name: (v) => (v.length >= 2 ? '' : 'Indiquez votre nom.'),
  email: (v) => (/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(v) ? '' : 'Indiquez une adresse e-mail valide, par exemple nom@exemple.fr.'),
  motif: (v) => (v ? '' : 'Choisissez un motif.'),
  objet: (v) => (v.length >= 3 ? '' : 'Indiquez un objet.'),
  message: (v) => (v.length >= 10 ? '' : 'Écrivez au moins 10 caractères.'),
};

export function setupForm(form, mailBtn) {
  const state = form.querySelector('#state'), send = form.querySelector('[type=submit]'), born = Date.now();
  let busy = false, last = 0;
  const say = (fr, kind = '') => { state.textContent = fr ? t(fr) : ''; state.dataset.kind = kind; };
  const check = (name) => {
    const el = form.elements[name], msg = RULES[name](el.value.trim());
    el.setAttribute('aria-invalid', Boolean(msg)); el.parentElement.querySelector('.err').textContent = msg && t(msg); return !msg;
  };
  mailBtn.addEventListener('click', () => compose());
  for (const name in RULES) form.elements[name].addEventListener('input', () => { if (form.elements[name].getAttribute('aria-invalid') === 'true') check(name); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const bad = Object.keys(RULES).filter((n) => !check(n));
    if (bad.length) { say(''); form.elements[bad[0]].focus(); return; }
    // Retire les caractères de contrôle et borne les longueurs avant l'envoi.
    const clean = (n) => form.elements[n].value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, n === 'message' ? '' : ' ').trim().slice(0, LIMIT[n]);
    const data = { name: clean('name'), email: clean('email'), motif: clean('motif'), objet: clean('objet'), message: clean('message') };
    const subject = `[Portfolio, ${data.motif}] ${data.objet}`; // toujours en français : pratique pour trier les mails
    // Un robot remplit le champ caché ou valide en moins de trois secondes : on ne lui dit rien.
    if (form.elements._gotcha.value || Date.now() - born < 3000) { say('Message envoyé. Merci, je vous réponds dès que possible.', 'ok'); return; }
    if (Date.now() - last < 30000) { say('Trop de messages en peu de temps. Réessayez dans une minute.', 'ko'); return; }
    if (!/^[a-z0-9]{6,12}$/i.test(FORMSPREE_ID)) { say("Votre messagerie s'ouvre avec le message prêt à envoyer.", 'ok'); compose(subject, `${data.message}\n\n${data.name}\n${data.email}`); return; }
    busy = true; send.disabled = true; say('Envoi en cours…');
    try {
      const r = await fetch(`https://formspree.io/f/${FORMSPREE_ID}`, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, _subject: subject }), credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin', signal: AbortSignal.timeout(15000) });
      if (r.ok) { last = Date.now(); form.reset(); say('Message envoyé. Merci, je vous réponds dès que possible.', 'ok'); }
      else say(r.status === 429 ? 'Trop de messages en peu de temps. Réessayez dans une minute.' : "Le message n'est pas parti. Vérifiez votre connexion et réessayez, ou écrivez-moi par e-mail.", 'ko');
    } catch { say("Le message n'est pas parti. Vérifiez votre connexion et réessayez, ou écrivez-moi par e-mail.", 'ko'); }
    busy = false; send.disabled = false;
  });
}
