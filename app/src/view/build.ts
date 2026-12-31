import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { kinds, available, size, type Item } from "../layout";
import { merge } from "./merge";
import { gestures } from "./controls";
import { save } from "../storage";
import type { FarmState, Lookup } from "../types";
const glass = 0xffe177;
const box = new RoundedBoxGeometry(1, 1, 1, 0.1);
const materials = new Map<number, T.MeshStandardMaterial>();
// O vidro do lampião brilha à noite.
export const lampGlass = new T.MeshStandardMaterial({
  color: glass,
  emissive: 0xffb52e,
  emissiveIntensity: 0,
});
materials.set(glass, lampGlass);
// Janelas: vidro azulado de dia, aceso à noite.
export const windowGlass = new T.MeshStandardMaterial({
  color: 0x9fd0df,
  emissive: 0xffa632,
  emissiveIntensity: 0,
  roughness: 0.3,
});
function light(mat: T.Material, at: number[], size: number[]) {
  const mesh = new T.Mesh(box, mat);
  mesh.position.set(at[0], at[1], at[2]);
  mesh.scale.set(size[0], size[1], size[2]);
  return mesh;
}
// Luzes do celeiro e do silo, que vêm prontos do Blender.
export function wire([barn, silo]: T.Group[]) {
  for (const x of [-1.25, 1.25])
    barn.add(light(windowGlass, [x, 1.2, 1.44], [0.5, 0.63, 0.06]));
  barn.add(light(lampGlass, [0, 1.92, 1.53], [0.22, 0.2, 0.2]));
  silo.add(light(lampGlass, [0, 3.62, 0], [0.2, 0.2, 0.2]));
}
const shapes = new Map<number, T.Group>();
function furniture(k: number) {
  if (!shapes.has(k)) shapes.set(k, assemble(k));
  return shapes.get(k)!.clone();
}
function assemble(k: number) {
  const group = new T.Group(),
    parts: T.Mesh[] = [];
  function add(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    if (!materials.has(c))
      materials.set(c, new T.MeshStandardMaterial({ color: c }));
    const mesh = new T.Mesh(box, materials.get(c));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.z = r;
    mesh.castShadow = mesh.receiveShadow = true;
    if (c === glass) group.add(mesh);
    else parts.push(mesh);
  }
  const cream = 0xffeab4,
    wood = 0x98562e;
  if (k < 6) {
    add(
      [0xffaa34, 0xe14b38, 0xf68a75, 0x4abca5][k - 2],
      0,
      0.57,
      0,
      1.53,
      1.12,
      1.25,
    );
    add(0x663825, 0, 0.41, 0.63, 0.75, 0.82, 0.07);
    for (const side of [-1, 1]) {
      add(0x235877, 0.43 * side, 1.3, 0, 1.04, 0.22, 1.54, -side * 0.4);
      add(cream, 0.44 * side, 0.43, 0.65, 0.09, 0.86, 0.08);
    }
    add(cream, 0, 0.91, 0.65, 1, 0.1, 0.08);
    for (const side of [-1, 1])
      group.add(light(windowGlass, [side * 0.76, 0.6, 0], [0.06, 0.38, 0.46]));
    group.add(light(lampGlass, [0, 1.07, 0.7], [0.17, 0.17, 0.17]));
  } else if (k === 6 || k === 7) {
    for (const side of [-1, 1])
      add(
        wood,
        side * (k === 6 ? 0.82 : 0.55),
        0.42,
        -0.17 * (k - 6),
        0.15,
        0.84,
        0.15,
      );
    for (const y of [0.35, 0.7])
      add(cream, 0, y, -0.18 * (k - 6), k === 6 ? 1.8 : 1.5, 0.17, 0.12);
    if (k === 7) add(0xeb963b, 0, 0.4, 0, 1.52, 0.13, 0.73);
  } else if (k === 8) {
    add(0xcb633f, 0, 0.22, 0, 1.2, 0.44, 0.64);
    for (let i = -2; i <= 2; i++) {
      add(0x448341, i * 0.2, 0.54, 0, 0.1, 0.33, 0.1);
      add(i % 2 ? 0xffc324 : 0xff5980, i * 0.2, 0.69, 0, 0.22, 0.24, 0.24);
    }
  } else {
    add(wood, 0, 0.8, 0, 0.15, 1.6, 0.15);
    add(glass, 0, 1.53, 0, 0.41, 0.49, 0.41);
    add(0x244956, 0, 1.84, 0, 0.54, 0.16, 0.54);
  }
  group.add(merge(parts));
  return group;
}
export function construction(
  scene: T.Scene,
  s: FarmState,
  $: Lookup,
  base: T.Group[],
  changed: () => void,
) {
  wire(base);
  const nodes = [...base],
    select = $("piece") as HTMLSelectElement,
    ok = $("place") as HTMLButtonElement;
  const pad = new T.Mesh(
    new T.BoxGeometry(1, 0.06, 1),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.76 }),
  );
  scene.add(pad);
  pad.visible = false;
  let draft: Item | undefined,
    id = 0,
    preview: T.Group | undefined;
  const owned = (k: number) => k < 2 || k >= 6 || s.pens[k - 2];
  function position(node: T.Group, p: Item) {
    node.position.set(p.x, 0, p.z);
    node.rotation.y = (p.r * Math.PI) / 2;
    node.visible = owned(p.kind);
  }
  function sync() {
    while (nodes.length > s.layout.length) scene.remove(nodes.pop()!);
    s.layout.forEach((p, i) => {
      if (!nodes[i]) {
        nodes[i] = furniture(p.kind);
        scene.add(nodes[i]);
      }
      position(nodes[i], p);
    });
  }
  function show() {
    if (!draft) return;
    const p = draft;
    position(preview!, p);
    const [w, d] = size(p);
    pad.position.set(p.x, 0.09, p.z);
    pad.scale.set(w + 0.42, 1, d + 0.42);
    pad.visible = true;
    ok.disabled = !available(s.layout, id, p);
    pad.material.color.setHex(ok.disabled ? 0xff3939 : 0x33ffd1);
    $("valid").textContent = ok.disabled
      ? "🔴 Ocupado ou fora da área · escolha outro local"
      : "Toque no chão para posicionar • Grátis";
  }
  function choose() {
    sync();
    if (preview) scene.remove(preview);
    const value = Number(select.value);
    id = value < 0 ? s.layout.length : value;
    draft =
      value < 0 ? { kind: -value, x: -6, z: 7, r: 0 } : { ...s.layout[id] };
    if (value >= 0) {
      nodes[id].visible = false;
      preview = nodes[id].clone();
    } else preview = furniture(-value);
    scene.add(preview);
    $("remove").hidden = value < 6;
    show();
  }
  function close() {
    if (preview) scene.remove(preview);
    preview = undefined;
    draft = undefined;
    pad.visible = false;
    $("builder").hidden = true;
    sync();
    $("hint").textContent = gestures;
  }
  $("build").onclick = () => {
    if (draft) return close();
    $("builder").hidden = false;
    select.replaceChildren();
    for (let k = 6; k < kinds.length; k++)
      select.add(new Option("+ " + kinds[k], String(-k)));
    s.layout.forEach((p, i) => {
      if (owned(p.kind))
        select.add(
          new Option(
            "Mover " + kinds[p.kind] + (i >= 6 ? " #" + (i - 5) : ""),
            String(i),
          ),
        );
    });
    $("hint").textContent = "Escolha uma peça e toque no terreno";
    choose();
  };
  select.onchange = choose;
  $("turn").onclick = () => {
    if (draft) {
      draft.r = (draft.r + 1) % 4;
      show();
    }
  };
  $("cancel").onclick = close;
  function commit() {
    s.revision++;
    close();
    changed();
    $("saved").textContent = save(s)
      ? "✓ Salvo"
      : "Só nesta sessão";
  }
  $("place").onclick = () => {
    if (draft && available(s.layout, id, draft)) {
      s.layout[id] = draft;
      commit();
    }
  };
  $("remove").onclick = () => {
    if (id >= 6 && id < s.layout.length) {
      s.layout.splice(id, 1);
      scene.remove(nodes.splice(id, 1)[0]);
      commit();
    }
  };
  return {
    sync,
    active: () => !!draft,
    tap(x: number, z: number) {
      if (!draft) return false;
      draft.x = Math.round(x * 4) / 4;
      draft.z = Math.round(z * 4) / 4;
      show();
      return true;
    },
  };
}
