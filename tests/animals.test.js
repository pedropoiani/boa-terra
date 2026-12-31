import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Group, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { animalMotion } from "../app/src/view/animals.ts";

for (const [i, name] of [
  "galinha",
  "galinha",
  "vaca",
  "porco",
  "ovelha",
].entries()) {
  test(name + " " + i + " mantém apoio e anda para frente", async () => {
    const bytes = await readFile("app/models/" + name + ".glb");
    const model = await new GLTFLoader().parseAsync(
      Uint8Array.from(bytes).buffer,
      "",
    );
    const animal = new Group();
    animal.add(model.scene);
    const scale = [0.57, 0.57, 0.94, 0.66, 0.69][i];
    animal.scale.setScalar(scale);
    const move = animalMotion(animal, i);
    const legs = ["LF", "RF", "LB", "RB"]
      .map((id) => animal.getObjectByName("leg" + id))
      .filter(Boolean);
    const last = legs.map(() => new Vector3());
    const pos = new Vector3();
    let distance = 0,
      lowest = Infinity;
    // 80 s: cabe um descanso longo sem parecer um animal travado.
    for (let frame = 0; frame < 2400; frame++) {
      pos.copy(animal.position);
      move(1 / 30);
      const { x, y, z } = animal.position;
      if (frame) {
        const dx = x - pos.x,
          dz = z - pos.z;
        assert.ok(
          Math.abs(
            dx * Math.cos(animal.rotation.y) - dz * Math.sin(animal.rotation.y),
          ) < 1e-6,
        );
        assert.ok(
          dx * Math.sin(animal.rotation.y) + dz * Math.cos(animal.rotation.y) >
            -1e-6,
        );
        distance += Math.hypot(dx, dz);
      }
      let planted = 0;
      legs.forEach((leg, j) => {
        const foot = leg.localToWorld(new Vector3(0, -0.545, 0.05));
        assert.ok(foot.y >= 0);
        if (foot.y < 0.0051 * scale) {
          planted++;
          if (frame && last[j].y < 0.0051 * scale)
            assert.ok(last[j].distanceTo(foot) < 0.001);
        }
        last[j].copy(foot);
      });
      assert.ok(planted >= 1);
      if (i < 2)
        lowest = Math.min(
          lowest,
          animal
            .getObjectByName("head")
            .localToWorld(new Vector3(0, -0.01, 0.82)).y / scale,
        );
    }
    for (let k = 0; k < 600; k++) move(1 / 30, true);
    pos.copy(animal.position);
    for (let k = 0; k < 300; k++) move(1 / 30, true);
    assert.ok(
      Math.hypot(pos.x - animal.position.x, pos.z - animal.position.z) < 1e-9,
    );
    assert.ok(distance > 1);
    // Deitado ou na chuva, as patas não afundam nem escorregam.
    const steady = (asleep, rain) => {
      move(1 / 30, asleep, rain);
      let planted = 0;
      legs.forEach((leg, j) => {
        const foot = leg.localToWorld(new Vector3(0, -0.545, 0.05));
        assert.ok(foot.y >= 0);
        if (foot.y < 0.0051 * scale) {
          planted++;
          if (last[j].y < 0.0051 * scale)
            assert.ok(last[j].distanceTo(foot) < 0.001);
        }
        last[j].copy(foot);
      });
      assert.ok(planted >= 1);
    };
    legs.forEach((leg, j) =>
      last[j].copy(leg.localToWorld(new Vector3(0, -0.545, 0.05))),
    );
    assert.ok(animal.position.y < -0.15 * scale, "deita para dormir");
    for (let k = 0; k < 1800; k++) steady(false, true);
    for (let k = 0; k < 300; k++) steady(true, true);
    if (i < 2) assert.ok(lowest > 0.17 && lowest < 0.23);
  });
}
