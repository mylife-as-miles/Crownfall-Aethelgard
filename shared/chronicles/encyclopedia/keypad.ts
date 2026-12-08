// The on-screen keypad for searching where there is no keyboard: in a headset, by pinch.
// Desktop's projected reader and the Quest panel use the same keys and the same rule.

/** Letter keys, then the editing keys. */
export const ENCYCLOPEDIA_KEYPAD: readonly string[] = Object.freeze([...'abcdefghijklmnopqrstuvwxyz'.split(''), 'space', 'delete', 'clear']);

/** Longest query the keypad will build. */
export const ENCYCLOPEDIA_QUERY_LIMIT = 40;

/** The query after one key. Space never doubles and never leads; unknown keys change nothing. */
export function typeKey(query: string, key: string): string {
  if (key === 'delete') return query.slice(0, -1);
  if (key === 'clear') return '';
  if (key === 'space') return query.endsWith(' ') || !query ? query : `${query} `;
  return /^[a-z]$/u.test(key) && query.length < ENCYCLOPEDIA_QUERY_LIMIT ? query + key : query;
}
