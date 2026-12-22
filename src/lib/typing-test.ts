export const TEST_SECONDS = 60;
export const DEFAULT_TARGET_WPM = 60;
export const MIN_WPM = 10;
export const MAX_WPM = 300;
export const NAME_MAX = 24;

export interface WpmEntry {
  id: string;
  name: string;
  wpm: number;
  accuracy: number;
}

export interface WpmBoard {
  target: number;
  /** null when attempts can't be read (no database, or the table isn't created yet). */
  stats: { attempts: number; beaten: number; top: WpmEntry[] } | null;
}

const WORDS = (
  "the be of and a to in he have it that for they with as not on she at by this we you do but from or which one would all will there " +
  "say who make when can more if no man out other so what time up go about than into could state only new year some take come these know " +
  "see use get like then first any work now may such give over think most even find day also after way many must look before great back " +
  "through long where much should well people down own just because good each those feel seem how high too place little world very still " +
  "nation hand old life tell write become here show house both between need mean call develop under last right move thing general school " +
  "never same another begin while number part turn real leave might want point form off child few small since against ask late home " +
  "interest large person end open public follow during present without again hold govern around possible head consider word program " +
  "problem however lead system set order eye plan run keep face fact group play stand increase early course change help line"
).split(" ");

export function randomWords(count: number) {
  const words: string[] = [];
  while (words.length < count) {
    const next = WORDS[Math.floor(Math.random() * WORDS.length)];
    if (next !== words[words.length - 1]) words.push(next);
  }
  return words;
}

/** Standard WPM: five correctly typed characters count as one word. */
export const wpmFor = (correctChars: number, seconds: number) => (seconds > 0 ? Math.round((correctChars / 5) * (60 / seconds)) : 0);

/**
 * Scores the text as it stands now, so corrected mistakes don't count against you.
 * `chars` feeds WPM (whole correct words plus their space, and the unfinished word while it's still right);
 * `accuracy` is the share of characters that are right, with missed and extra letters counted as wrong.
 */
export function scoreOf(words: string[], done: string[], typed: string) {
  let chars = 0;
  let right = 0;
  let total = 0;
  const compare = (entry: string, word: string) => {
    for (let i = 0; i < entry.length; i += 1) if (entry[i] === word[i]) right += 1;
  };
  done.forEach((entry, i) => {
    compare(entry, words[i]);
    total += Math.max(entry.length, words[i].length) + 1;
    if (entry === words[i]) { chars += entry.length + 1; right += 1; }
  });
  const current = typed.toLowerCase();
  compare(current, words[done.length]);
  total += current.length;
  if (words[done.length].startsWith(current)) chars += current.length;
  return { chars, accuracy: total ? Math.round((right / total) * 100) : 0 };
}
