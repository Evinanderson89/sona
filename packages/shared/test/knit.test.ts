import test from "node:test";
import assert from "node:assert/strict";
import { knitWord, pitchStitch, toRows, toStitches, type VoiceSample } from "../src/index";

const say = (from: number, to: number, pitch: number | null, rms = 0.1): VoiceSample[] =>
  Array.from({ length: Math.round((to - from) / 0.05) }, (_, i) => ({ t: from + i * 0.05 + 0.001, pitch, rms }));

test("the speaker's own middle is the middle colour, whatever their voice", () => {
  for (const hz of [95, 210]) {
    assert.equal(pitchStitch(hz, hz), "d");
    assert.equal(pitchStitch(hz * 1.5, hz), "g");
    assert.equal(pitchStitch(hz / 1.5, hz), "a");
  }
});

test("two stitches a second; silence is a hole; a consonant is not", () => {
  const take = [...say(0, 1, 150), ...say(1, 2, null, 0), ...say(2, 2.5, null, 0.05), ...say(2.5, 3.06, 230)];
  assert.equal(toStitches(take, 150), "dd..dg");
  assert.equal(toStitches([]), "");
  assert.equal(toStitches(say(0, 2, null, 0)), "", "a silent take has no voice to knit");
});

test("a stitch never changes once it is on the needle", () => {
  const take = [...say(0, 1.3, 150), ...say(1.3, 3.01, 200)];
  const full = toStitches(take, 150);
  for (let n = 1; n < take.length; n += 7) assert.ok(full.startsWith(toStitches(take.slice(0, n), 150)));
});

test("rows turn, and the last one is finished in plain ink", () => {
  assert.deepEqual(toRows("abcdefg", 4), ["abcd", "kgfe"]);
});

test("words are knitted whole, widening the fabric when they must", () => {
  const rows = knitWord("5 days", 40, "k", "y");
  assert.equal(rows.length, 11);
  assert.ok(rows.every((r) => r.length === 40));
  assert.equal(knitWord("tomorrow", 40, "k", "y")[0].length, 51);
});
