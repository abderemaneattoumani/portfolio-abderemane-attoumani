// Fabrique public/img/horizon.jpg : la vue d'accueil sans texte (site lancé sur le port 4173)
import { launch, inside } from './outils.mjs';
const b = await launch(), c = await b.newContext({ viewport: { width: 1600, height: 1000 }, bypassCSP: true }); await inside(c);
const p = await c.newPage(); await p.goto('http://localhost:4173/'); await p.addStyleTag({ content: 'header,main,.trip{visibility:hidden!important}' });
await p.waitForTimeout(2500); await p.screenshot({ path: 'public/img/horizon.jpg', type: 'jpeg', quality: 86 }); await b.close();
