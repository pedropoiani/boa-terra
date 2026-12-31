import { soundscape } from "./sound";
import { copies } from "./copies";
import { mobile } from "./mobile";
import { load, save } from "./storage";
import { createFarm } from "./farm";
import { createView } from "./view/scene";
import { interfaceFor } from "./ui";
const { state, notice } = load();
const byId = (id: string) => document.getElementById(id)!;
const sound = soundscape(state, byId);
const render = createView(
  document.querySelector("canvas")!,
  state,
  byId,
  (target) => interact(target),
  sound,
);
const interact = interfaceFor(state, createFarm(state), byId, () => {
  render();
  sound.sync();
  return save(state);
});
if (notice) byId("hint").textContent = notice;
mobile(byId);
copies(byId, state);
