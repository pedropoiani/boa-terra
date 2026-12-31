import { Group, Scene } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { compact } from "./merge";
const files = import.meta.glob("../../models/*.glb", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
export function loadModels(scene: Scene) {
  const loading: Promise<unknown>[] = [];
  const loader = new GLTFLoader();
  const cache = new Map<string, Promise<Group>>();
  function place(name: string, x: number, z: number, scale = 1) {
    const node = new Group();
    node.position.set(x, 0, z);
    node.scale.setScalar(scale);
    scene.add(node);
    const model =
      cache.get(name) ??
      loader
        .loadAsync(files["../../models/" + name + ".glb"])
        .then((g) => compact(g.scene) as Group);
    cache.set(name, model);
    const placed = model
      .then((m) => {
        const model = m.clone();
        model.traverse((obj) => {
          if ("isMesh" in obj) obj.castShadow = obj.receiveShadow = true;
        });
        node.add(model);
      })
      .catch((error) => {
        console.error(name, error);
        document.getElementById("hint")!.textContent =
          "Falha ao carregar " + name + ". Recarregue a página.";
      });
    loading.push(placed);
    return node;
  }
  const base = [new Group(), place("silo", 1.5, -7)];
  scene.add(base[0]);
  return {
    base,
    ready: Promise.all(loading),
    animals: [
      place("galinha", -5.5, 2, 0.57),
      place("galinha", 3, -5.6, 0.57),
      place("vaca", -2.55, 5.2, 0.94),
      place("porco", 2.65, 5.35, 0.66),
      place("ovelha", 5.7, -1.8, 0.69),
    ],
  };
}

