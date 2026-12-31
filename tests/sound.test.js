import test from "node:test";
import assert from "node:assert/strict";
import { preferences, proximity } from "../app/src/sound.ts";
test("volume salvo, limites e recuperação de preferências inválidas", () => {
  const base = preferences(null);
  assert.equal("rain" in preferences('{"rain":true}'), false);
  assert.deepEqual(preferences("corrompido"), base);
  assert.deepEqual(
    preferences(
      '{"music":0,"nature":120,"animals":-4,"mute":true,"rain":true}',
    ),
    { ...base, music: 0, nature: 100, animals: 0, mute: true },
  );
});
test("zoom e rotação aproximam a fonte de som", () => {
  const pen = { x: 0, z: 6 };
  assert.ok(proximity(0, 1, pen) > proximity(Math.PI, 1, pen));
  assert.ok(proximity(0, 1, pen) > proximity(0, 0.6, pen));
  assert.equal(proximity(0, 2.4, pen), 1);
});
