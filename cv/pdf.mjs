// node cv/pdf.mjs : fabrique public/cv/cv_abderemane_attoumani_en.pdf
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
await p.goto(pathToFileURL('cv/cv_en.html').href); await p.pdf({ path: 'public/cv/cv_abderemane_attoumani_en.pdf', preferCSSPageSize: true, tagged: true }); await b.close();
