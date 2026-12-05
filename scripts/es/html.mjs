// Tiny tokenizer for Astro's built HTML: tags, text, and raw <script>/<style> bodies kept whole.
// Enough for build-es.mjs, which only swaps text and a few attributes; it never restructures.
export function tokenize(html) {
  const out = [];
  const re = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<[^>]+>/gi;
  let last = 0, m;
  while ((m = re.exec(html))) {
    if (m.index > last) out.push({ t: 'text', v: html.slice(last, m.index) });
    out.push({ t: 'tag', v: m[0] });
    last = re.lastIndex;
  }
  if (last < html.length) out.push({ t: 'text', v: html.slice(last) });
  return out;
}
// The attributes whose values a visitor reads or hears.
export const TEXT_ATTRS = ['alt', 'aria-label', 'title', 'placeholder', 'data-full', 'data-dish', 'data-label'];
export const norm = (s) => s.replace(/\s+/g, ' ').trim();
