// The file name of a spoken line, from who says it and the words. Used by the game and by tools/voices.mjs.
export function voiceKey(who, text) {
  const s = `${who}|${text.replace(/\s+/g, ' ').trim()}`; let a = 0x811c9dc5, b = 0x1000193;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 13); }
  return `${who.toLowerCase().replace(/[^a-z]+/g, '-')}-${(a >>> 0).toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0').slice(0, 4)}`;
}
