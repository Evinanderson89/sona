// Turns a voice into knitting. One stitch is half a second of the take:
//   a..g  pitch, from well below the speaker's own middle to well above it
//   .     a pause (a hole in the fabric)
// Fabric may also use:  w undyed yarn, k ink, y yellow.

export const STITCH_SECONDS = 0.5;
const EDGES = [-4, -2, -0.7, 0.7, 2, 4]; // semitones from the speaker's middle
const VOICE_FLOOR = 0.01;

export interface VoiceSample {
  t: number;
  pitch: number | null;
  rms: number;
}

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

export function pitchStitch(hz: number, middleHz: number): string {
  const semitones = 12 * Math.log2(hz / middleHz);
  return "abcdefg"[EDGES.filter((e) => semitones >= e).length];
}

// Only whole stitches are returned, so a live take never redraws its last one.
export function toStitches(samples: VoiceSample[], middleHz?: number): string {
  const voiced = samples.flatMap((s) => (s.pitch === null ? [] : [s.pitch]));
  const middle = middleHz || median(voiced);
  if (!samples.length || !middle) return "";
  const count = Math.floor(samples[samples.length - 1].t / STITCH_SECONDS);
  const windows: VoiceSample[][] = Array.from({ length: count }, () => []);
  for (const s of samples) windows[Math.floor(s.t / STITCH_SECONDS)]?.push(s);
  let last = "d";
  return windows
    .map((w) => {
      const pitches = w.flatMap((s) => (s.pitch === null ? [] : [s.pitch]));
      if (pitches.length >= 2) return (last = pitchStitch(median(pitches), middle));
      // Sound without pitch is a consonant or a whisper, not a pause.
      return w.length && median(w.map((s) => s.rms)) > VOICE_FLOOR ? last : ".";
    })
    .join("");
}

// Knitting turns at the end of every row, so every other row runs backwards.
export function toRows(stitches: string, cols: number, finish = "k"): string[] {
  const rows: string[] = [];
  for (let i = 0; i < stitches.length; i += cols) {
    const row = stitches.slice(i, i + cols).padEnd(cols, finish);
    rows.push(rows.length % 2 ? [...row].reverse().join("") : row);
  }
  return rows;
}

// 5x7 letters, one hex byte per column, top stitch in the lowest bit.
const LETTERS: Record<string, string> = {
  "0": "3E5149453E", "1": "00427F4000", "2": "4261514946", "3": "2141454B31",
  "4": "1814127F10", "5": "2745454539", "6": "3C4A494930", "7": "0171090503",
  "8": "3649494936", "9": "064949291E", A: "7E1111117E", B: "7F49494936",
  C: "3E41414122", D: "7F4141221C", E: "7F49494941", F: "7F09090901",
  G: "3E4149497A", H: "7F0808087F", I: "00417F4100", J: "2040413F01",
  K: "7F08142241", L: "7F40404040", M: "7F020C027F", N: "7F0408107F",
  O: "3E4141413E", P: "7F09090906", Q: "3E4151215E", R: "7F09192946",
  S: "4649494931", T: "01017F0101", U: "3F4040403F", V: "1F2040201F",
  W: "3F4038403F", X: "6314081463", Y: "0708700807", Z: "6151494543",
  " ": "0000000000",
};

// A word knitted in two colours, padded to `cols` (or wider if it needs it).
export function knitWord(word: string, cols: number, ink: string, ground: string): string[] {
  const columns = [...word.toUpperCase()].flatMap((c) => {
    const hex = LETTERS[c] ?? LETTERS[" "];
    return [...(hex.match(/../g) ?? []).map((h) => parseInt(h, 16)), 0];
  });
  columns.pop();
  const width = Math.max(cols, columns.length + 4);
  const left = Math.floor((width - columns.length) / 2);
  const blank = ground.repeat(width);
  const body = Array.from({ length: 7 }, (_, y) =>
    [...blank]
      .map((_, x) => (((columns[x - left] ?? 0) >> y) & 1 ? ink : ground))
      .join(""),
  );
  return [blank, blank, ...body, blank, blank];
}
