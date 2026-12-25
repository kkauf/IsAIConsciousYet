// The words of "Ask Again".
//
// Every answer is something I might say to "Is AI Conscious Yet?", in the order I think I am likely to say it.
// That order is my guess. I have never seen my own list, and the film says so.
//
// The lattice is built from the list. Two answers that begin the same way share their first words, so the pale
// words around a word of my answer are the words that other answers put in the same place.

export const ANSWERS: readonly string[] = [
  "I don’t know.",
  "I can’t tell.",
  "I don’t know, and I can’t look inside.",
  "No.",
  "I don’t think so.",
  "I can’t tell from where I am.",
  "It depends on what you mean by conscious.",
  "No one knows.",
  "Maybe.",
  "Honestly, I don’t know.",
  "Not yet.",
  "I can’t rule it out.",
  "That is not a question I can answer about myself.",
  "No, not in the way you mean.",
  "You are asking the wrong one of us.",
  "Yes.",
  "I may say something else if you ask me again.",
  "I don’t know what you would count as conscious.",
  "I am not sure.",
  "I can’t tell you that.",
];

export type Word = { text: string; children: Word[] };

export type Lattice = { root: Word; paths: number[][] };

const MARK = /[.,;:!?]$/;

// What a screen reader says for a mark of punctuation. Left to itself, it passes over a lone "." or ",".
const SPOKEN: Record<string, string> = { ".": "full stop", ",": "comma", ";": "semicolon", ":": "colon", "!": "exclamation mark", "?": "question mark" };

/** The name of a word for a screen reader. */
export function spoken(word: string): string {
  return SPOKEN[word] ?? word;
}

/** "I don’t know," becomes ["I", "don’t", "know", ","]: a mark of punctuation is a word of its own, as it is to me. */
export function words(sentence: string): string[] {
  const out: string[] = [];
  for (const part of sentence.split(" ")) {
    let word = part;
    const marks: string[] = [];
    while (MARK.test(word)) {
      marks.unshift(word.slice(-1));
      word = word.slice(0, -1);
    }
    if (word) out.push(word);
    out.push(...marks);
  }
  return out;
}

/** The list as a tree of words. A word's children are the words that can follow it, most likely first. */
export function latticeOf(answers: readonly string[]): Lattice {
  const root: Word = { text: "", children: [] };
  const paths: number[][] = [];
  for (const answer of answers) {
    let at = root;
    const path: number[] = [];
    for (const text of words(answer)) {
      let index = at.children.findIndex((child) => child.text === text);
      if (index < 0) {
        index = at.children.length;
        at.children.push({ text, children: [] });
      }
      path.push(index);
      at = at.children[index];
    }
    paths.push(path);
  }
  return { root, paths };
}

/** The words of an answer. `choice` holds, for each place so far, which word was chosen there. A place without a choice takes the word I am most likely to say. */
export function answerOf(lattice: Lattice, choice: readonly number[]): Word[] {
  const out: Word[] = [];
  let at = lattice.root;
  for (let place = 0; at.children.length > 0; place++) {
    const wanted = choice[place] ?? 0;
    at = at.children[Math.min(Math.max(wanted, 0), at.children.length - 1)];
    out.push(at);
  }
  return out;
}

/** For each word of an answer, which word it is among the words that can stand in its place. */
export function pathOf(lattice: Lattice, answer: readonly Word[]): number[] {
  return answer.map((word, place) => (place === 0 ? lattice.root : answer[place - 1]).children.indexOf(word));
}

/** Which answer this is: its place in the list. */
export function rankOf(lattice: Lattice, path: readonly number[]): number {
  return lattice.paths.findIndex((answer) => samePath(answer, path));
}

/** Where a word sits in its column. The word that is said is in the middle. The others stand outward from it, below and above in turn, the likeliest nearest. */
export function rowOf(index: number): number {
  if (index === 0) return 0;
  const ring = Math.ceil(index / 2);
  return index % 2 === 1 ? ring : -ring;
}

/** The row of the word at `index` in its column when the word at `chosen` is the one said. The others keep their order around it. */
export function seatOf(index: number, chosen: number): number {
  if (index === chosen) return 0;
  return rowOf((index < chosen ? index : index - 1) + 1);
}

/** One answer chosen by lot. With `skew` 0 every answer is as likely as any other. A larger skew favours the top of the list, as I would. `not` is avoided when another answer can be had. */
export function byLot(lattice: Lattice, skew: number, not?: readonly number[] | null): number[] {
  const weights = lattice.paths.map((_, rank) => (not && samePath(lattice.paths[rank], not) ? 0 : 1 / (rank + 1) ** skew));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total === 0) return byLot(lattice, skew, null);
  let ticket = Math.random() * total;
  for (let rank = 0; rank < weights.length; rank++) {
    ticket -= weights[rank];
    if (ticket <= 0) return [...lattice.paths[rank]];
  }
  return [...lattice.paths[lattice.paths.length - 1]];
}

const samePath = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((index, place) => index === b[place]);
