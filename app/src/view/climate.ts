import * as T from "three";
import type { Sky } from "../weather";
import { softTexture } from "./merge";

export interface Mood {
  cloud: number;
  mist: number;
  rain: number;
  // Água acumulada no chão: demora a encher e a secar.
  wet: number;
  // Clarão de relâmpago, de 0 a 1.
  flash: number;
  bolt?: number;
}
const DROPS = 620,
  SPLASHES = 130;

// Chuva, respingos, poças, nuvens e neblina. As gotas andam na placa de vídeo:
// são duas chamadas de desenho, seja qual for a quantidade.
export function climate(scene: T.Scene) {
  const mood: Mood = { cloud: 0, mist: 0, rain: 0, wet: 0, flash: 0 };
  const calm =
    typeof matchMedia === "function"
      ? matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };
  const uniforms = {
    time: { value: 0 },
    amount: { value: 0 },
    pixel: { value: 0.004 },
  };

  // Quatro cantos por gota, cada um com a mesma semente aleatória.
  function quads(n: number) {
    const corner = new Float32Array(n * 12),
      seed = new Float32Array(n * 16),
      index: number[] = [];
    for (let i = 0; i < n; i++) {
      const s = [Math.random(), Math.random(), Math.random(), i / n];
      for (let k = 0; k < 4; k++) {
        corner.set([k % 2 ? 1 : -1, k > 1 ? 1 : -1, 0], (i * 4 + k) * 3);
        seed.set(s, (i * 4 + k) * 4);
      }
      const a = i * 4;
      index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(corner, 3));
    g.setAttribute("seed", new T.BufferAttribute(seed, 4));
    g.setIndex(index);
    return g;
  }
  function shower(n: number, vertexShader: string, fragmentShader: string) {
    const mesh = new T.Mesh(
      quads(n),
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader:
          "uniform float time, amount, pixel; attribute vec4 seed; varying vec2 v;" +
          vertexShader,
        fragmentShader: "varying vec2 v;" + fragmentShader,
      }),
    );
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
  const hidden = "if(seed.w>=amount){gl_Position=vec4(2.,2.,2.,1.);return;}";
  const drops = shower(
    DROPS,
    `void main(){
      v=position.xy; ${hidden}
      float y=mod(seed.y*10.-time*(12.+seed.x*4.),10.);
      vec3 p=vec3(seed.x*30.-15.+y*.14, y, seed.z*30.-15.);
      p+=vec3(.14,1.,0.)*(position.y*.5+.5)*.62;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_Position.x+=position.x*pixel;
    }`,
    `void main(){ gl_FragColor=vec4(.86,.95,1.,.5*(1.-.45*v.y)); }`,
  );
  const splashes = shower(
    SPLASHES,
    `varying float age;
    float hash(float n){ return fract(sin(n)*43758.5453); }
    void main(){
      v=position.xy; ${hidden}
      float turn=time*1.8+seed.y*7.;
      age=fract(turn);
      float n=floor(turn)+seed.x*91.;
      vec2 at=vec2(hash(n),hash(n+37.7))*20.-10.;
      // Sobre os canteiros, os respingos ficam na altura da terra.
      float y=max(abs(at.x),abs(at.y))<4. ? .4 : .07;
      vec2 r=position.xy*(.08+age*.24);
      gl_Position=projectionMatrix*viewMatrix*vec4(at.x+r.x,y,at.y+r.y,1.);
    }`,
    `varying float age;
    void main(){
      float d=length(v);
      float ring=smoothstep(.55,.75,d)*(1.-smoothstep(.8,1.,d));
      gl_FragColor=vec4(.9,.97,1.,ring*(1.-age)*.75);
    }`,
  );

  // Poças no caminho de terra.
  const water = new T.MeshStandardMaterial({
    color: 0x83b9c9,
    roughness: 0.15,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const places = [
    [0.4, 5.3, 0.75],
    [-0.5, 6.9, 0.6],
    [0.35, 8.4, 0.85],
    [-0.35, 10.1, 0.7],
    [-0.1, 4.75, 0.4],
  ];
  const puddles = new T.InstancedMesh(
    new T.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2),
    water,
    places.length,
  );
  places.forEach(([x, z, w], i) =>
    puddles.setMatrixAt(
      i,
      new T.Matrix4().makeScale(w * 1.3, 1, w * 0.8).setPosition(x, 0.035, z),
    ),
  );
  puddles.receiveShadow = true;
  puddles.frustumCulled = false;
  scene.add(puddles);

  // Sombras de nuvens e bancos de neblina, desenhados por cima de tudo.
  function banks(color: number, n: number, size: number, y: number) {
    const material = new T.MeshBasicMaterial({
      map: softTexture(),
      color,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new T.InstancedMesh(
      new T.PlaneGeometry().rotateX(-Math.PI / 2),
      material,
      n,
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    const at = new T.Matrix4();
    return (t: number, opacity: number, speed: number) => {
      mesh.visible = opacity > 0.01;
      if (!mesh.visible) return;
      material.opacity = opacity;
      for (let i = 0; i < n; i++) {
        const x = ((i * 9.7 + t * speed) % 40) - 20,
          z = ((i * 7.3) % 22) - 11;
        // Nasce e some fora da tela, sem aparecer de repente.
        const w = size * (0.8 + (i % 3) * 0.25);
        at.makeScale(w * 1.35, 1, w).setPosition(x, y, z);
        mesh.setMatrixAt(i, at);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
  }
  const shade = banks(0x16324a, 5, 9, 1),
    fog = banks(0xf4fbff, 7, 12, 1.5);

  function target(sky: Sky, phase: number, t: number) {
    // A chuva aperta e afrouxa ao longo do dia.
    const gust = 0.5 + 0.5 * Math.sin(t * 0.13) * Math.cos(t * 0.047);
    return {
      cloud: { sun: 0, cloud: 0.55, mist: 0.3, rain: 0.8, storm: 1 }[sky],
      mist: sky === "mist" ? 1 - T.MathUtils.smoothstep(phase, 0.2, 0.55) : 0,
      rain:
        sky === "rain" ? 0.4 + 0.35 * gust : sky === "storm" ? 0.8 + 0.2 * gust : 0,
    };
  }
  let ready = false;
  return {
    mood,
    // Troca de dia: acontece com a tela escura, sem transição.
    reset() {
      ready = false;
    },
    // density reduz as gotas em aparelhos lentos.
    step(dt: number, t: number, phase: number, sky: Sky, density: number) {
      const to = target(sky, phase, t);
      const k = ready ? 1 - Math.exp(-dt * 0.8) : 1;
      for (const key of ["cloud", "mist", "rain"] as const)
        mood[key] += (to[key] - mood[key]) * k;
      const soaked = Math.min(1, mood.rain * 1.6);
      mood.wet += (soaked - mood.wet) * (ready ? 1 - Math.exp(-dt * 0.15) : 1);
      ready = true;

      // Um clarão único e suave por vez, em intervalos irregulares. Nunca
      // pisca, e não aparece para quem pediu menos movimento.
      const slot = Math.floor(t / 11),
        since = t - slot * 11 - ((slot * 7919) % 70) / 10;
      mood.bolt = sky === "storm" && since >= 0.55 && since < 1.05 ? slot : -1;
      mood.flash =
        sky === "storm" && !calm.matches && since > 0
          ? Math.min(1, since / 0.08) * Math.exp(-since * 4)
          : 0;

      uniforms.time.value = t % 3600;
      uniforms.amount.value = mood.rain * density;
      drops.visible = splashes.visible = mood.rain > 0.02;
      water.opacity = mood.wet * 0.75;
      puddles.visible = mood.wet > 0.02;
      shade(t, mood.cloud * (1 - mood.rain * 0.5) * 0.3, 0.8);
      fog(t, mood.mist * 0.42, 0.35);
      return mood;
    },
    resize(width: number) {
      uniforms.pixel.value = 1.5 / Math.max(1, width);
    },
  };
}
