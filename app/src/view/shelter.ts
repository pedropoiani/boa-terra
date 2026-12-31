import { Vector3 } from "three";
import { size, zones, type Item } from "../layout";

// Busca no chão em passos de 20 cm, só nas transições do dia.
function path(a: Vector3, b: Vector3, blocks: number[][], margin: number) {
  const step = .2, width = 161, middle = 80;
  const key = (p: Vector3) => Math.round(p.x / step) + middle +
    width * (Math.round(p.z / step) + middle);
  const point = (i: number) => new Vector3((i % width - middle) * step, 0,
    (Math.floor(i / width) - middle) * step);
  const from = key(a), to = key(b);
  const prev = new Int32Array(width * width).fill(-1);
  prev[from] = from;
  const queue = [from];
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    if (i === to) {
      const result = [b];
      for (let j = i; j !== from; j = prev[j]) {
        const parent = prev[j];
        if (parent !== from && j - parent !== parent - prev[parent])
          result.unshift(point(parent));
      }
      return result;
    }
    for (const j of [i+1, i-1, i+width, i-width]) {
      if (prev[j] !== -1 || ! (j % width) || j % width === width-1) continue;
      const p = point(j);
      if (j !== to && blocks.some(([x,z,w,d]) =>
        Math.abs(x-p.x) < w/2+margin && Math.abs(z-p.z) < d/2+margin)) continue;
      prev[j] = i;
      queue.push(j);
    }
  }
}

export function journey(index: number, start: Vector3, layout: Item[]) {
  const bird = index < 2;
  const home = layout[Math.max(2,index+1)];
  const angle = home.r * Math.PI/2;
  const local = (z: number, y=0, x=0) => new Vector3(
    home.x + Math.sin(angle)*z + Math.cos(angle)*x, y,
    home.z + Math.cos(angle)*z - Math.sin(angle)*x);
  const door = local(bird ? .88 : 1.32);
  const blocks = layout.map(p => [p.x,p.z,...size(p)]);
  blocks.push(zones.lake,zones.field,zones.oak,zones.orchard,zones.sapling);
  const way = path(start,door,blocks,bird ? .19 : .33) ??
    path(start,door,blocks,0) ?? [door];
  if (bird) way.push(local(.34,.42),local(-.16,.42,index ? .18 : -.18));
  else way.push(local(.05));
  return way;
}
