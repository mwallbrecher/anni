// Who may open a hosted session's link, and how long it is kept. The owner sets both in the editor (lock button);
// the agent, which holds the owner token, can set them too – but only when the user asks: a session holds the
// user's real files, so it starts in request mode and is deleted a week after its last activity.

export const MODES = ['public', 'request', 'locked'];
export const DEFAULT_KEEP_DAYS = 7;
export const MAX_KEEP_DAYS = 30;
export const KEEP_CHOICES = [1, 3, 7, 14, 30]; // what the editor offers; the agent may pick any whole number in range

/** Checks access settings from an agent or the editor; returns only the ones given. */
export function cleanSettings({ access, keepDays } = {}) {
  const out = {};
  if (access !== undefined) {
    if (!MODES.includes(access)) throw new Error(`access must be one of ${MODES.join(', ')}`);
    out.access = access;
  }
  if (keepDays !== undefined) {
    if (!Number.isInteger(keepDays) || keepDays < 1 || keepDays > MAX_KEEP_DAYS) throw new Error(`keep_days must be a whole number from 1 to ${MAX_KEEP_DAYS}`);
    out.keepDays = keepDays;
  }
  return out;
}

const MODE_TEXT = {
  public: 'public – anyone with the link watches live (only the owner edits)',
  request: 'request – others with the link ask for access and the owner allows them',
  locked: 'locked – owner only, nobody can ask',
};
const when = (at) => `${new Date(at).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

/** One line for tool results: mode and lifetime. */
export const accessLine = (a) =>
  a ? `Access: ${MODE_TEXT[a.mode] || a.mode}. Kept ${days(a.keepDays)} after the last activity${a.expiresAt ? ` (now until ${when(a.expiresAt)})` : ''}.` : null;

/** The access part of the session state the agent reads. */
export function accessText(a) {
  if (!a) return '';
  const lines = [accessLine(a)];
  for (const g of a.requests || []) lines.push(`  Asks for access: "${g.name}"${g.note ? ` – “${g.note}”` : ''} (id ${g.id.slice(0, 12)})`);
  if (a.allowed?.length) lines.push(`  Allowed to watch: ${a.allowed.map((g) => `"${g.name}"`).join(', ')}`);
  return lines.join('\n');
}

export const ACCESS_DESCRIPTION =
  'Who may open the plain session link (the user’s owner link always works): "request" (default – others ask, the owner allows them), ' +
  '"public" (anyone with the link watches live; only the owner edits, others can edit a copy), "locked" (owner only). The session holds the ' +
  'user’s files: set "public" only when the user asks to share it openly, never on your own.';

export const KEEP_DESCRIPTION =
  `Days the session is kept after its last activity (opening, saving, changing settings) before everything in it is deleted: 1–${MAX_KEEP_DAYS}, ` +
  `default ${DEFAULT_KEEP_DAYS}. Change it only when the user asks for the session to last longer (or shorter).`;

export const SET_ACCESS_DESCRIPTION =
  'Changes who may open an anni session’s link and how long it is kept – what the owner can also do from the lock button in the editor. ' +
  'Use it only when the user asks ("make it public", "share it with the team", "keep it for a month", "let Lena in"). ' +
  '`allow` / `decline` answer access requests by the name shown in get_animation_state (or the id when two share a name); declining someone ' +
  'who was allowed removes their access. Open tabs update at once. Pass only what should change.';
