// Layer labels: display names for the timeline's layers (one layer per animated element and timing). The agent
// sets them when it opens a file, the user renames a layer with a double-click. They only name things in anni
// and never reach the CSS. An entry names the layers whose element matches `selector` and/or that run the
// @keyframes `animation`; when several match, one with both wins over a selector, a selector over an animation.

export const MAX_LABELS = 300;
const MAX_LABEL = 80;

const str = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const sameTarget = (a, b) => (a.animation || '') === (b.animation || '') && (a.selector || '') === (b.selector || '');

function clean(list) {
  if (!Array.isArray(list)) throw new Error('labels must be an array of { selector?, animation?, label }');
  return list.map((l) => {
    const e = { selector: str(l?.selector, 500), animation: str(l?.animation, 200), label: typeof l?.label === 'string' ? l.label.trim().slice(0, MAX_LABEL) : '' };
    if (!e.selector && !e.animation) throw new Error('every label needs a selector or an animation');
    return Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined));
  });
}

/** `entries` merged into `list`: an entry for the same selector + animation replaces it, an empty label removes it. */
export function mergeLabels(list = [], entries = []) {
  const out = [...list];
  for (const e of clean(entries)) {
    const i = out.findIndex((x) => sameTarget(x, e));
    if (!e.label) {
      if (i >= 0) out.splice(i, 1);
    } else if (i >= 0) out[i] = e;
    else out.push(e);
  }
  if (out.length > MAX_LABELS) throw new Error(`Too many labels (the limit is ${MAX_LABELS})`);
  return out;
}

/** The labels as the agent reads them in the session state. */
export function labelsText(list = []) {
  if (!list.length) return 'Layer labels: none – the timeline names each layer after its element (e.g. "span.dot"). Name them with set_layer_labels.';
  return ['Layer labels (timeline names, not in the CSS):', ...list.map((l) => `  ${[l.selector, l.animation && `@keyframes ${l.animation}`].filter(Boolean).join(' + ')} → "${l.label}"`)].join('\n');
}

/** How the MCP tools describe the `labels` argument. */
export const LABELS_DESCRIPTION =
  'Readable names for the timeline layers. anni shows one layer per animated element, named after the element ("span", "div.dot"), ' +
  'which says little when several look alike. Give every animated element a short name the user recognises ("Typing dot 1", "Reply bubble"). ' +
  'Each entry: `selector` (any CSS selector matching the element, e.g. ".dot:nth-child(2)"; add ::before/::after for pseudo-elements) and/or ' +
  '`animation` (the @keyframes name), plus `label`. Labels only name layers in anni – they never change your files. An empty label removes an entry.';
