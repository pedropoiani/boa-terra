import type { FarmState, Lookup } from "./types";
import { daytime } from "./economy";
import { lakeShape } from "./layout";

const key = "boaTerra.audio.v1";
const labels = {
  music: "Música",
  nature: "Ambiente",
  animals: "Animais",
  effects: "Ações",
};
type Bus = keyof typeof labels;
const channels = Object.keys(labels) as Bus[];
const species = ["galinha", "vaca", "porco", "ovelha"];
export function preferences(raw: string | null) {
  const p = {
    music: 35,
    nature: 55,
    animals: 60,
    effects: 70,
    mute: false,
  };
  try {
    const saved = JSON.parse(raw || "{}");
    for (const k of channels)
      if (Number.isFinite(saved[k]))
        p[k] = Math.min(100, Math.max(0, Math.round(saved[k])));
    p.mute = saved.mute === true;
  } catch {}
  return p;
}
export function proximity(
  angle: number,
  zoom: number,
  source: { x: number; z: number },
) {
  const depth = source.x * Math.sin(angle) + source.z * Math.cos(angle);
  return Math.min(1, Math.max(0.12, zoom * (0.58 + depth * 0.045)));
}
export function soundscape(s: FarmState, $: Lookup) {
  let raw = null;
  try {
    raw = localStorage.getItem(key);
  } catch {}
  const p = preferences(raw);
  let ctx: AudioContext | undefined,
    angle = 0.53,
    zoom = 1;
  const buses = new Map<Bus, GainNode>();
  const buffers = new Map<string, Promise<AudioBuffer>>();
  const loops = new Map<string, GainNode>();
  const status = $("audioStatus");
  const mute = $("mute");
  let level = 0, strike = -1, loading = false;
  function thunder() {
    if (!ctx || p.mute || !p.nature || document.hidden || ctx.state !== "running") return;
    const c = ctx, rate = c.sampleRate;
    const buffer = c.createBuffer(1, rate * 3, rate);
    const samples = buffer.getChannelData(0);
    let rumble = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      rumble += (Math.random() * 2 - 1 - rumble) * (950 / rate);
      samples[i] = Math.tanh(4 * rumble) * Math.min(1, t * 45) *
        Math.exp(-1.55 * t) * (0.68 + 0.18 * Math.cos(17*t) + 0.13 * Math.cos(9*t));
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.connect(buses.get("nature")!);
    src.start();
  }
  function startRain() {
    if (!ctx || !level || loading || loops.has("chuva") || p.mute || !p.nature) return;
    loading = true;
    void play("chuva", "nature", level, true).finally(() => { loading = false; });
  }
  function volume(node: GainNode, value: number) {
    node.gain.setTargetAtTime(value, node.context.currentTime, 0.035);
  }
  function apply() {
    mute.textContent = p.mute ? "Ativar som" : "Silenciar tudo";
    mute.setAttribute("aria-pressed", String(p.mute));
    for (const [k, b] of buses) volume(b, p.mute ? 0 : p[k] / 100);
    if (loops.has("chuva")) volume(loops.get("chuva")!, level);
    if (ctx && !p.mute) {
      if (p.music) void play("musica", "music", 0.66, true);
      if (p.nature) {
        void play("campo", "nature", 0.54, true);
        void play("lago", "nature", water(), true);
        startRain();
      }
    }
  }
  function change() {
    apply();
    try {
      localStorage.setItem(key, JSON.stringify(p));
    } catch {
      status.textContent = "Volume válido só nesta sessão.";
    }
  }
  mute.onclick = () => {
    p.mute = !p.mute;
    change();
  };
  for (const k of channels) {
    const label = document.createElement("label"),
      input = document.createElement("input"),
      out = document.createElement("output");
    input.type = "range";
    input.id = "volume-" + k;
    input.value = String(p[k]);
    input.setAttribute("aria-label", labels[k]);
    out.value = p[k] + "%";
    input.oninput = () => {
      p[k] = input.valueAsNumber;
      out.value = p[k] + "%";
      change();
    };
    label.append(labels[k], input, out);
    $("mix").append(label);
  }
  function water() {
    return 0.44 * proximity(angle, zoom, lakeShape(s.lake));
  }
  async function play(
    name: string,
    bus: Bus,
    gain: number,
    loop = false,
    rate = 1,
  ) {
    if (
      !ctx ||
      !p[bus] ||
      p.mute ||
      document.hidden ||
      (loop && loops.has(name))
    )
      return;
    const c = ctx;
    try {
      if (!buffers.has(name))
        buffers.set(
          name,
          fetch("./audio/" + name + ".mp3")
            .then((r) => {
              if (!r.ok) throw Error();
              return r.arrayBuffer();
            })
            .then((b) => c.decodeAudioData(b)),
        );
      const buffer = await buffers.get(name)!;
      if (loop && loops.has(name)) return;
      if (!loop && (document.hidden || p.mute)) return;
      const src = c.createBufferSource(),
        node = c.createGain();
      src.buffer = buffer;
      src.loop = loop;
      src.playbackRate.value = rate;
      node.gain.value = name === "chuva" ? level : gain;
      src.connect(node).connect(buses.get(bus)!);
      src.start();
      if (loop) loops.set(name, node);
    } catch {
      buffers.delete(name);
      status.textContent = "Um som não carregou. Confira sua conexão.";
    }
  }
  function animal() {
    const active = species.map((_, i) => i).filter((i) => s.pens[i]);
    const i = active[Math.floor(Math.random() * active.length)];
    const pen = s.layout.find((v) => v.kind === i + 2);
    if (pen)
      void play(
        species[i],
        "animals",
        proximity(angle, zoom, pen),
        false,
        0.94 + Math.random() * 0.12,
      );
  }
  function start() {
    if (document.hidden) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        for (const k of channels) {
          const node = ctx.createGain();
          node.gain.value = p.mute ? 0 : p[k] / 100;
          node.connect(ctx.destination);
          buses.set(k, node);
        }
        apply();
        // À noite os animais dormem em silêncio.
        setInterval(() => {
          if (daytime(s) < 0.85) animal();
        }, 18000);
      }
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
    } catch {
      status.textContent = "Áudio indisponível neste navegador.";
    }
  }
  for (const ev of ["pointerdown", "click", "keydown"])
    document.addEventListener(ev, start, { capture: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void ctx?.suspend().catch(() => {});
    else if (ctx) {
      start();
      apply();
    }
  });
  apply();
  function snapshot() {
    return {
      day: s.day,
      money: s.money,
      clovers: s.clovers,
      plants: s.fields.filter(Boolean).length,
      apples: s.apples,
      fed: s.fed,
      water: s.water,
      fished: s.fished,
      fishFed: s.fishFed,
      lake: s.lake,
      land: s.land,
      pens: s.pens.join(),
    };
  }
  let last = snapshot();
  return {
    camera(a: number, z: number) {
      if (angle === a && zoom === z) return;
      angle = a;
      zoom = z;
      const lake = loops.get("lago");
      if (lake) volume(lake, water());
    },
    build() {
      void play("madeira", "effects", 0.8);
    },
    weather(amount: number, bolt: number) {
      const next = amount > 0.02 ? amount * 0.65 : 0;
      if (next !== level) {
        level = next;
        const loop = loops.get("chuva");
        if (loop) volume(loop, level);
        else if (level > 0) startRain();
      }
      if (bolt >= 0 && bolt !== strike) {
        strike = bolt;
        if (level) thunder();
      }
    },
    sync() {
      const old = last;
      last = snapshot();
      if (last.day !== old.day) return apply();
      if (last.plants !== old.plants || last.apples < old.apples)
        void play(
          "colheita",
          "effects",
          0.9,
          false,
          last.plants > old.plants ? 1.25 : 1,
        );
      else if (last.fed !== old.fed || last.pens !== old.pens) animal();
      else if (last.lake !== old.lake || last.land !== old.land)
        void play("madeira", "effects", 0.8);
      else if (last.money !== old.money || last.clovers !== old.clovers)
        void play("moedas", "effects", 0.7);
      if (
        last.water !== old.water ||
        last.fished !== old.fished ||
        last.fishFed !== old.fishFed
      ) {
        const lake = loops.get("lago");
        if (lake) {
          volume(lake, 1);
          setTimeout(() => volume(lake, water()), 1500);
        }
      }
    },
  };
}
