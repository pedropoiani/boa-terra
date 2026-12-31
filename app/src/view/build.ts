import { house } from "./houses";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { available, kinds, nearest, size, snap, type Item } from "../layout";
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
export function wire([barn, silo]: T.Group[]) {
  barn.add(house(true, windowGlass));
  barn.add(light(lampGlass, [0, 1.75, 1.1], [.15,.15,.15]));
  silo.add(light(lampGlass, [0, 3.62, 0], [0.2, 0.2, 0.2]));
}
const shapes = new Map<number, T.Group>();
function furniture(k: number) {
  if (!shapes.has(k)) shapes.set(k, assemble(k));
  return shapes.get(k)!.clone();
}
function assemble(k: number) {
  if (k === 2) return house(false, windowGlass);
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
    const stable = k === 3, pig = k === 4;
    const h = stable ? 1.51 : pig ? 1.02 : 1.23;
    const paint = stable ? 0xa74428 : pig ? 0xe87565 : 0xcd843c;
    const roof = stable ? 0x205467 : pig ? 0xc84924 : 0x548054;
    const trim = pig ? 0xffcb97 : cream;
    add(paint,0,h/2,-.665,1.75,h,.09);
    add(0x97612e,0,.018,0,1.68,.036,1.32);
    add(wood,0,h,.01,1.8,.11,1.42);
    const rise = stable ? .83 : .58;
    for(let j=0;j<8;j++)
      add(paint,0,h+rise*(j+.5)/8,0,1.78*(1-j/8),rise/8+.01,1.32);
    for (const side of [-1,1]) {
      const x = side*.84;
      for(let i=0;i<6;i++) add(paint,x,(i+.5)*h/6,0,.09,h/6,1.32);
      add(wood,x,h/2,.62,.11,h,.12);
      add(trim,side*.535,h/2,.66,.093,h,.12);
      add(paint,side*.69,h/2,.58,.26,h,.09);
      for(const sign of [-1,1])
        add(trim,side*.69,.35,.68,.045,.56,.055,sign*.45);
      for(let row=0;row<3;row++) for(let j=0;j<6;j++){
        const t=(row+.5)/3;
        add(roof,side*.94*t,h+rise*(1-t)+.065,(j-2.5)*.258,
          Math.hypot(.94,rise)/3+.025,.12,.256,-side*Math.atan2(rise,.94));
      }
      add(trim,side*.47,h+rise*.5+.055,.735,Math.hypot(.94,rise),.092,.09,
        -side*Math.atan2(rise,.94));
      group.add(light(windowGlass,[side*.894,h*.61,0],[.035,.35,.44]));
      add(wood,side*.914,h*.61,0,.04,.4,.035);
      add(wood,side*.914,h*.61,0,.04,.034,.49);
      if (pig) add(trim,side*.448,h-.113,.66,.088,.32,.12,side*.78);
      if (!pig && !stable) {
        add(wood,side*.7,.31,.72,.35,.56,.055);
        add(0xffb758,side*.7,.31,.76,.06,.55,.04,side*.54);
      }
    }
    add(trim,0,h,.705,1.75,.093,.09);
    if(stable){
      add(0x53291c,0,h+.31,.67,.6,.42,.05);
      add(0xffb61e,0,h+.2,.715,.52,.21,.11);
      for(const side of [-1,1]) add(wood,side*.39,h+.31,.7,.16,.42,.06);
    } else group.add(light(windowGlass,[0,h+.22,.68],[.27,.24,.05]));
    group.add(light(lampGlass,[0,h-.12,-.22],[.12,.14,.12]));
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
    turn = $("turn") as HTMLButtonElement,
    ok = $("place") as HTMLButtonElement;
  const pad = new T.Mesh(
    new T.BoxGeometry(1, 0.06, 1),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.76 }),
  );
  scene.add(pad);
  pad.visible = false;
  let open = false,
    draft: Item | undefined,
    id = 0,
    // A peça saiu do lugar ou girou desde que foi escolhida.
    touched = false,
    // Peça sob o dedo e a distância entre o toque e o centro dela.
    held: { id: number; dx: number; dz: number } | undefined,
    lifted = false,
    preview: T.Group | undefined;
  const caster = new T.Raycaster();
  const owned = (k: number) => k < 2 || k >= 6 || s.pens[k - 2];
  const fresh = () => id >= s.layout.length;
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
      // A peça em edição aparece só na prévia, mesmo se a fazenda se redesenhar.
      if (draft && i === id) nodes[i].visible = false;
    });
  }
  function show() {
    const p = draft;
    pad.visible = !!p;
    $("cancel").textContent = p ? "Cancelar" : "Concluir";
    $("remove").hidden = !p || id < 6 || fresh();
    turn.disabled = !p;
    ok.disabled = !p || !available(s.layout, id, p);
    if (!p) {
      $("valid").textContent = "Arraste um prédio ou enfeite para mover";
      return;
    }
    position(preview!, p);
    preview!.position.y = lifted ? 0.3 : 0;
    const [w, d] = size(p);
    pad.position.set(p.x, 0.09, p.z);
    pad.scale.set(w + 0.42, 1, d + 0.42);
    pad.material.color.setHex(ok.disabled ? 0xff3939 : 0x33ffd1);
    $("valid").textContent = ok.disabled
      ? "🔴 Ocupado · escolha outro local"
      : kinds[p.kind] + " · arraste ou toque no chão";
  }
  function list() {
    select.replaceChildren(new Option("Escolha uma peça…", ""));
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
  }
  // Solta a peça em edição, sem gravar.
  function release() {
    if (preview) scene.remove(preview);
    preview = draft = held = undefined;
    lifted = touched = false;
    select.value = "";
    sync();
    show();
  }
  function commit() {
    s.revision++;
    release();
    list();
    changed();
    $("saved").textContent = save(s) ? "✓ Salvo" : "Só nesta sessão";
  }
  function place() {
    if (!draft || !available(s.layout, id, draft)) return;
    s.layout[id] = draft;
    commit();
  }
  // Escolher outra peça confirma a anterior, se ela foi movida para um lugar livre.
  function leave() {
    if (touched) place();
    if (draft) release();
  }
  function pick(index: number) {
    if (draft && index === id) return;
    leave();
    id = index;
    draft = { ...s.layout[id] };
    preview = nodes[id].clone();
    scene.add(preview);
    select.value = String(id);
    sync();
    show();
  }
  function create(kind: number) {
    leave();
    id = s.layout.length;
    const p = { kind, x: -6, z: 7, r: 0 };
    draft = nearest(s.layout, id, p) ?? p;
    preview = furniture(kind);
    scene.add(preview);
    select.value = String(-kind);
    show();
  }
  function move(x: number, z: number) {
    if (!draft) return;
    draft = snap(draft, x, z);
    touched = true;
    show();
  }
  // Perto de um lugar livre, a peça desliza até ele em vez de ficar bloqueada.
  function settleDraft() {
    if (draft) draft = nearest(s.layout, id, draft, 2) ?? draft;
    show();
  }
  function close() {
    open = false;
    release();
    $("builder").hidden = true;
    $("hint").textContent = gestures;
  }
  $("build").onclick = () => {
    if (open) return close();
    open = true;
    $("builder").hidden = false;
    $("hint").textContent = "Segure um prédio e arraste para mover";
    list();
    release();
  };
  select.onchange = () => {
    if (!select.value) return release();
    const value = Number(select.value);
    if (value < 0) create(-value);
    else pick(value);
  };
  turn.onclick = () => {
    if (!draft) return;
    draft.r = (draft.r + 1) % 4;
    draft = snap(draft, draft.x, draft.z);
    touched = true;
    settleDraft();
  };
  $("cancel").onclick = () => (draft ? release() : close());
  ok.onclick = place;
  $("remove").onclick = () => {
    if (!draft || id < 6 || fresh()) return;
    s.layout.splice(id, 1);
    scene.remove(nodes.splice(id, 1)[0]);
    draft = undefined;
    commit();
  };
  // Peça sob o dedo: primeiro o modelo, depois a base, que ajuda nas mais finas.
  function find(ray: T.Ray, { x, z }: T.Vector3) {
    const pieces = s.layout
      .map((p, i) => ({ i, p, node: nodes[i] }))
      .filter(({ i, p }) => owned(p.kind) && !(draft && i === id));
    if (draft) pieces.push({ i: id, p: draft, node: preview! });
    caster.ray.copy(ray);
    let found: number | undefined,
      far = Infinity;
    for (const { i, node } of pieces) {
      const [hit] = caster.intersectObject(node, true);
      if (hit && hit.distance < far) {
        far = hit.distance;
        found = i;
      }
    }
    return (
      found ??
      pieces.find(({ p }) => {
        const [w, d] = size(p);
        return (
          Math.abs(x - p.x) < w / 2 + 0.25 && Math.abs(z - p.z) < d / 2 + 0.25
        );
      })?.i
    );
  }
  return {
    sync,
    active: () => open,
    // Início do gesto. Devolve se há uma peça para arrastar sob o dedo.
    grab(ray: T.Ray, ground: T.Vector3) {
      held = undefined;
      const index = open ? find(ray, ground) : undefined;
      if (index === undefined) return false;
      const p = draft && index === id ? draft : s.layout[index];
      held = { id: index, dx: p.x - ground.x, dz: p.z - ground.z };
      return true;
    },
    drag(ground: T.Vector3) {
      if (!held) return;
      const grip = held;
      pick(grip.id);
      held = grip;
      lifted = true;
      move(ground.x + grip.dx, ground.z + grip.dz);
    },
    drop() {
      held = undefined;
      if (!lifted) return;
      lifted = false;
      settleDraft();
    },
    // Toque sem arrastar: escolhe a peça ou leva a escolhida até o ponto.
    tap(ground: T.Vector3) {
      if (!open) return false;
      if (held) pick(held.id);
      else if (draft) {
        move(ground.x, ground.z);
        settleDraft();
      }
      held = undefined;
      return true;
    },
  };
}
