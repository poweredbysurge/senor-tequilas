// node scripts/es/extract.mjs  -> prints the English strings on the Spanish pages that the
// dictionaries in src/data/es/ do not translate yet. Run after `astro build`.
import { readFileSync } from 'node:fs';
import { tokenize, TEXT_ATTRS, norm } from './html.mjs';
import { ES_ROUTES, dictFor } from '../../src/data/es/index.mjs';
const missing = {};
for (const route of Object.keys(ES_ROUTES)) {
  const html = readFileSync('dist' + (route === '/' ? '' : route) + '/index.html', 'utf8');
  const dict = dictFor(route);
  const miss = new Set();
  for (const tok of tokenize(html)) {
    if (tok.t === 'text') { const k = norm(tok.v.replace(/&nbsp;/g, ' ')); if (k && /[A-Za-z]{2}/.test(k) && !(k in dict)) miss.add(k); }
    else if (!/^<(script|style)/i.test(tok.v)) {
      for (const a of TEXT_ATTRS) {
        const m = tok.v.match(new RegExp('\\s' + a + '="([^"]*)"'));
        if (m) { const k = norm(m[1]); if (k && /[A-Za-z]{2}/.test(k) && !(k in dict)) miss.add(k); }
      }
    }
  }
  missing[route] = [...miss];
}
console.log(JSON.stringify(missing, null, 1));
