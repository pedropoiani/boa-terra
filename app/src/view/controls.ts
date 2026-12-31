import type { Lookup, Target } from "../types";
import * as T from "three";
export const gestures =
  typeof matchMedia === "function" && matchMedia("(pointer: fine)").matches
    ? "Arraste para girar · Role para aproximar"
    : "Arraste para girar · Pinça para zoom";
export function controls(
  canvas: HTMLCanvasElement,
  camera: T.Camera,
  $: Lookup,
  onTap: (target: Target) => void,
  spot: (ray: T.Ray, ground: T.Vector3) => Target | undefined,
  draw: () => void,
  build: { active: () => boolean; tap: (x: number, z: number) => boolean },
) {
  $("hint").textContent = gestures;
  let angle = 0.53,
    tilt = 0.78,
    zoom = 1;
  function tap(e: PointerEvent) {
    const r = canvas.getBoundingClientRect(),
      ray = new T.Raycaster(),
      v = new T.Vector3();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - r.left)) / r.width - 1,
        1 - (2 * (e.clientY - r.top)) / r.height,
      ),
      camera,
    );
    ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), build.active() ? 0 : -0.24),
      v,
    );
    if (build.tap(v.x, v.z)) return;
    const target = spot(ray.ray, v);
    if (target !== undefined) return onTap(target);
    if (Math.max(Math.abs(v.x), Math.abs(v.z)) >= 4) return;
    const i = Math.floor((v.x + 4) / 2) + 4 * Math.floor((v.z + 4) / 2);
    onTap(i);
  }
  function scale(k: number) {
    zoom = T.MathUtils.clamp(zoom * k, build.active() ? 0.9 : 0.55, 2.4);
    draw();
  }
  $("plus").onclick = () => scale(1.2);
  $("minus").onclick = () => scale(1 / 1.2);
  $("home").onclick = () => {
    angle = 0.53;
    tilt = 0.78;
    zoom = 1;
    draw();
  };
  const fingers = new Map<number, PointerEvent>(),
    distance = () => {
      let [a, b] = [...fingers.values()];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
    };
  let start: PointerEvent, moved: boolean;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
    start = e;
    moved = fingers.size > 1;
  };
  canvas.onpointermove = (e) => {
    let prev = fingers.get(e.pointerId);
    if (!prev) return;
    let d = fingers.size === 2 ? distance() : 1;
    fingers.set(e.pointerId, e);
    if (fingers.size === 2) {
      scale(distance() / d);
      return;
    }
    if (
      !moved &&
      Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 7
    )
      return;
    moved = true;
    angle -= (e.clientX - prev.clientX) * 0.009;
    tilt = T.MathUtils.clamp(
      tilt + (e.clientY - prev.clientY) * 0.006,
      0.48,
      1.42,
    );
    draw();
  };
  canvas.onpointerup = (e) => {
    if (
      fingers.delete(e.pointerId) &&
      !moved &&
      Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 7
    )
      tap(e);
  };
  canvas.onpointercancel = (e) => {
    fingers.delete(e.pointerId);
    moved = true;
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(Math.exp(-e.deltaY * 0.001));
  };
  return () => ({ angle, tilt, zoom });
}
