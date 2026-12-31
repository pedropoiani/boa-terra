import { Group, MathUtils, Vector3 } from "three";

const smooth = (x: number) => MathUtils.smoothstep(x, 0, 1);
const wave = (x: number) => Math.sin(Math.PI * x) ** 2;

// Local coordinates in the small grazing areas reserved in layout.ts.
const routes = [
  [
    [-0.41, -0.09],
    [0.35, 0.08],
    [0.04, -0.12],
    [-0.29, 0.11],
  ],
  [
    [-0.34, 0.06],
    [0.26, -0.12],
    [0.37, 0.08],
    [-0.18, -0.06],
  ],
  [
    [-0.19, -0.12],
    [0.16, 0.08],
    [0.18, -0.14],
    [-0.12, 0.09],
  ],
  [
    [0.19, -0.1],
    [-0.18, 0.08],
    [0.05, -0.13],
  ],
  [
    [-0.11, -0.24],
    [0.14, 0.22],
    [-0.17, 0.13],
    [0.1, -0.18],
  ],
];
const centers = [
  [-5.6, 2],
  [3.5, -5.6],
  [-2.4, 5],
  [2.4, 5],
  [5.8, -1.25],
];

export function animalMotion(node: Group, index: number) {
  const bird = index < 2;
  const route = routes[index],
    [cx, cz] = centers[index];
  const scale = node.scale.x;
  const cadence = [0.235, 0.26, 0.43, 0.32, 0.37][index];
  let point = 0,
    age = 0,
    time = index * 2,
    visit = index;
  let action: "rest" | "turn" | "walk" = "rest";
  let duration = [1.45, 2.7, 3.6, 2.1, 4.2][index],
    beats = 1;
  let yaw = index % 2 ? -0.45 : 0.58,
    turn = 0;
  const start = new Vector3(cx + route[0][0], 0, cz + route[0][1]);
  const end = start.clone();
  function advance() {
    age -= duration;
    start.copy(end);
    yaw += turn;
    turn = 0;
    if (action === "walk") {
      action = "rest";
      visit++;
      duration = (bird ? 1.65 : 3.1) + Math.random() * 1.8;
      return;
    }
    const [x, z] = route[point];
    if (action === "rest") {
      action = "turn";
      point = (point + 1) % route.length;
      const [nx, nz] = route[point];
      const delta = Math.atan2(nx - x, nz - z) - yaw;
      turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      beats = Math.max(2, Math.ceil(Math.abs(turn) / (bird ? 0.53 : 0.32)));
    } else {
      action = "walk";
      end.set(cx + x, 0, cz + z);
      beats = Math.max(2, Math.ceil(start.distanceTo(end) / (scale * 0.27)));
    }
    if (!bird) beats += 0.5;
    duration = beats * cadence;
  }

  function bind() {
    const head = node.getObjectByName("head")!;
    const neck = head.position.clone();
    const tail = node.getObjectByName("tail")!;
    const wings = ["wingL", "wingR"].map((name) => node.getObjectByName(name));
    const legs = (bird ? ["LF", "RF"] : ["LB", "LF", "RB", "RF"]).map(
      (id, i) => {
        const joint = node.getObjectByName("leg" + id)!;
        return {
          joint,
          hip: joint.position.clone(),
          offset: (i * 2) / (bird ? 2 : 4),
        };
      },
    );
    const foot = new Vector3();
    return function pose() {
      const resting = action === "rest";
      const beat = resting ? 0 : age / cadence;
      const progress = (b: number) => smooth(b / beats);
      const p = progress(beat);
      const angle = yaw + turn * p;
      node.position.lerpVectors(start, end, p);
      node.rotation.y = angle;
      const weight = resting ? 0 : Math.sin((Math.PI * beat) / beats);
      const step = wave(beat) * weight;
      const idle = Math.sin(time * 2.7);
      const u = age / duration;
      const peck = !resting
        ? 0
        : bird
          ? visit % 3 === 2
            ? 0
            : wave(MathUtils.clamp((age - 0.32) / 0.5, 0, 1)) +
              (visit % 3 === 1
                ? wave(MathUtils.clamp((age - 0.88) / 0.48, 0, 1))
                : 0)
          : smooth(u * 4) *
            smooth((1 - u) * 4) *
            (0.94 + 0.06 * Math.sin(time * 9));
      const bob = 0.009 * idle + 0.024 * step - 0.045 * peck;
      node.position.y = bob * scale;

      // Sample the body at mid-stance. A planted foot stays fixed in world
      // space through both translation and rotation, including the last step.
      for (const { joint, hip, offset } of legs) {
        const cycle = Math.floor((beat - offset) / 2) * 2 + offset;
        const swing =
          cycle < 0
            ? 1
            : cycle + 0.75 > beats
              ? 0
              : MathUtils.clamp((beat - cycle) / (bird ? 0.95 : 0.75), 0, 1);
        const contact = (startBeat: number) =>
          startBeat < 0
            ? 0
            : startBeat + 2.75 > beats
              ? 1
              : progress(startBeat + (bird ? 1.47 : 1.375));
        const sample = (b: number) => {
          const k = contact(b);
          const a = yaw + turn * k;
          foot
            .set(hip.x, 0, hip.z + 0.05)
            .applyAxisAngle(up, a)
            .multiplyScalar(scale);
          foot.x += MathUtils.lerp(start.x, end.x, k) - node.position.x;
          foot.z += MathUtils.lerp(start.z, end.z, k) - node.position.z;
          return foot.applyAxisAngle(up, -angle).divideScalar(scale);
        };

        joint.position
          .copy(sample(cycle - 2))
          .lerp(sample(cycle), smooth(swing));

        joint.position.y = hip.y - bob + (bird ? 0.105 : 0.068) * wave(swing);
        joint.rotation.y =
          turn *
          (MathUtils.lerp(contact(cycle - 2), contact(cycle), smooth(swing)) -
            p);
        joint.position.x -= 0.05 * Math.sin(joint.rotation.y);
        joint.position.z -= 0.05 * Math.cos(joint.rotation.y);
        // Keep the shin connected to the hip while the sole is stationary.
        const shin = joint.children[0];
        foot
          .copy(hip)
          .sub(joint.position)
          .applyAxisAngle(up, -joint.rotation.y);
        foot.y += 0.44;
        shin.position.copy(foot).multiplyScalar(0.5);
        shin.position.y -= 0.44;
        shin.scale.y = foot.length() + 0.08;
        shin.quaternion.setFromUnitVectors(up, foot.normalize());
      }

      const look = resting ? wave(u) * Math.sin(5 * u + visit) : 0;
      head.position.copy(neck);
      head.position.y -= peck * (bird ? 0.108 : 0.15);
      head.position.z +=
        0.34 * peck +
        (bird ? 0.075 * Math.sin(beat * Math.PI * 2) * weight : 0);
      head.rotation.x = 0.018 * idle + 0.06 * step + peck * (bird ? 1.22 : 1.1);
      head.rotation.y =
        0.45 * look * (1 - peck) + 0.28 * Math.sign(turn) * weight;
      head.rotation.z = 0.11 * look * (1 - peck);
      tail.rotation.x = -0.21 * peck + 0.07 * idle;
      tail.rotation.y =
        (bird ? 0.09 : 0.36) * Math.sin(time * 4) * wave(time * 0.32);
      wings.forEach((wing, i) => {
        if (wing)
          wing.rotation.z = (i ? 1 : -1) * (0.08 + 0.03 * idle + 0.07 * step);
      });
    };
  }

  let pose: ReturnType<typeof bind> | undefined;
  // Dormindo, termina o passeio atual e fica parado até amanhecer.
  return (dt: number, asleep = false) => {
    if (!node.visible || !node.children.length) return;
    pose ??= bind();
    time += dt;
    if (asleep && action === "rest")
      age = Math.max(age, Math.min(age + dt, duration * (bird ? 0.97 : 0.5)));
    else age += dt;
    while (age >= duration) advance();
    pose();
  };
}
const up = new Vector3(0, 1, 0);
