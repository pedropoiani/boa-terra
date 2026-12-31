import { copies } from "./copies";
import { mobile } from "./mobile";
import { load, save } from "./storage";
import { createFarm } from "./farm";
import { createView } from "./view/scene";
import { interfaceFor } from "./ui";
const { state, notice } = load();
const byId = (id: string) => document.getElementById(id)!;
const render = createView(
  document.querySelector("canvas")!,
  state,
  byId,
  (target) => interact(target),
);
const interact = interfaceFor(state, createFarm(state), byId, () => {
  render();
  return save(state);
});
if (notice) byId("hint").textContent = notice;
mobile(byId);
copies(byId, state);
