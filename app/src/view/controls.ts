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
  build: {
    active: () => boolean;
    grab: (ray: T.Ray, ground: T.Vector3) => boolean;
    drag: (ground: T.Vector3) => void;
    drop: () => void;
    tap: (ground: T.Vector3) => boolean;
  },
) {
  $("hint").textContent = gestures;
  let angle = 0.53,
    tilt = 0.78,
    zoom = 1;
  // Raio do toque e o ponto do chão que ele atinge.
  function aim(e: { clientX: number; clientY: number }) {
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
    return { ray: ray.ray, ground: v };
  }
  function tap(e: PointerEvent) {
    const { ray, ground: v } = aim(e);
    if (build.tap(v)) return draw();
    const target = spot(ray, v);
    if (target !== undefined) return onTap(target);
    const i = plot(v);
    if (i !== undefined) onTap(i);
  }
  // Terreno em um ponto do chão.
  function plot({ x, z }: T.Vector3) {
    if (Math.max(Math.abs(x), Math.abs(z)) >= 4) return;
    return Math.floor((x + 4) / 2) + 4 * Math.floor((z + 4) / 2);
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
  let start: PointerEvent,
    moved: boolean,
    // O gesto começou sobre uma peça: arrastar move a peça, não a câmera.
    carrying = false;
  function letGo() {
    if (!carrying) return;
    carrying = false;
    build.drop();
    draw();
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
    start = e;
    moved = fingers.size > 1;
    // O segundo dedo solta a peça e passa a controlar o zoom.
    if (moved) letGo();
    else if (build.active()) {
      const { ray, ground } = aim(e);
      carrying = build.grab(ray, ground);
    }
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
    if (carrying) {
      build.drag(aim(e).ground);
      return draw();
    }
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
    letGo();
  };
  canvas.onpointercancel = (e) => {
    fingers.delete(e.pointerId);
    moved = true;
    letGo();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(Math.exp(-e.deltaY * 0.001));
  };
  return {
    read: () => ({ angle, tilt, zoom }),
    plotAt: (p: { clientX: number; clientY: number }) => plot(aim(p).ground),
  };
}
