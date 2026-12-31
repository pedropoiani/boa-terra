import { load, save } from "./storage.js";
import { createFarm } from "./farm.js";
import { createView } from "./view/scene.js";
import { interfaceFor } from "./ui.js";
const state = load();
const byId = (id) => document.getElementById(id);
const render = createView(document.querySelector("canvas"), state, byId, (i) =>
  interact(i),
);
const interact = interfaceFor(state, createFarm(state), byId, () => {
  render();
  return save(state);
});
byId("closePanel").onclick = () => byId("panel").close();
