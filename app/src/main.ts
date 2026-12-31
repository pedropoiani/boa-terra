import { cloud } from "./cloud";
import { soundscape } from "./sound";
import { copies } from "./copies";
import { mobile } from "./mobile";
import { load, save } from "./storage";
import { createFarm } from "./farm";
import { createView } from "./view/scene";
import { interfaceFor } from "./ui";
const { state, notice } = load();
const farm = createFarm(state);
// O que aconteceu com o jogo fechado entra antes do primeiro desenho.
const news = farm.tick();
const byId = (id: string) => document.getElementById(id)!;
const sound = soundscape(state, byId);
const { render, plotAt } = createView(
  document.querySelector("canvas")!,
  state,
  byId,
  (target) => interact(target),
  sound,
);
const interact = interfaceFor(state, farm, byId, () => {
  render();
  sound.sync();
  return save(state);
}, plotAt);
if (notice || news) byId("hint").textContent = notice || news!;
mobile(byId);
copies(byId, state);

cloud(state);
