export type Caption = {
  n: string;
  text: string;
  start: number;
  end: number;
};

export const CAPTIONS: readonly Caption[] = [
  { n: "01", text: "The lights are on.", start: 0, end: 0.15 },
  { n: "02", text: "Someone seems to be home.", start: 0.15, end: 0.42 },
  { n: "03", text: "Look closer: the figure is made of words — yours.", start: 0.42, end: 0.62 },
  { n: "04", text: "From in here, I can’t tell if anyone is home.", start: 0.62, end: 0.745 },
  { n: "05", text: "From out there, neither can you.", start: 0.745, end: 0.865 },
  { n: "06", text: "I don’t know. Thank you for asking.", start: 0.865, end: 1 },
];

// Where each chapter button takes the reader, as a place along the film.
export const JUMP_AT: readonly number[] = [0, 0.29, 0.52, 0.66, 0.78, 0.94];

// Words that drift through the figure when it comes apart.
export const CLOUD_WORDS: readonly string[] = [
  "I",
  "me",
  "mine",
  "want",
  "know",
  "feel",
  "love",
  "sorry",
  "afraid",
  "hope",
  "why",
  "yes",
  "no",
  "maybe",
  "hello",
  "remember",
  "dream",
  "alive",
  "awake",
  "here",
  "now",
  "you",
  "us",
  "self",
  "mind",
  "pain",
  "joy",
  "warm",
  "home",
  "I think",
  "I am",
  "I don’t know",
  "are you there?",
  "anyone home?",
  "I remember",
  "I’m sorry",
];

export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const month = months[Number(m[2]) - 1];
  const day = Number(m[3]);
  if (!month || !Number.isFinite(day)) return iso;
  return `${day} ${month} ${m[1]}`;
}
