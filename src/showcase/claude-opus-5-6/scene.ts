// The canyon. A mesh of two walls built from noise, one shader for rock, light and sound, and a texture of
// writing that the rock is made of. No library, no files: everything here is drawn by code at run time.

export type V3 = [number, number, number];

const RIM = 68; // height of the rim above the river
const Z0 = 70; // the mesh starts behind the caller
const Z1 = -430; // and ends where the haze has closed
const MAX_FRONTS = 14;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise1 = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  return mix(hash(i), hash(i + 1), f * f * (3 - 2 * f)) * 2 - 1;
};

// The river's course. The same two sines are in the shader, for the shadow the far rim throws.
const course = (z: number) => 24 * Math.sin(z * 0.017) + 9 * Math.sin(z * 0.043 + 1);

// Cross-section from the river to the plateau: [distance from the middle, height]. Cliffs and ledges in turn.
const PROFILE: [number, number][] = [
  [0, 0], [8, 0], [9.5, 1], [15, 7], [16, 9], [17, 23], [18.5, 24.5], [25, 27], [26, 29], [27.5, 47], [29, 48.5], [35, 52], [36, 54],
  [37.5, 65.5], [39.5, 67.6], [44, RIM], [70, RIM + 0.8], [190, RIM + 3],
];
const STEPS = [2, 2, 3, 2, 9, 2, 3, 2, 10, 2, 3, 2, 8, 2, 2, 3, 3];

function wall(side: 1 | -1, z: number, w: number, h: number): V3 {
  const up = smooth(0.5, 12, h);
  const seed = side > 0 ? 40 : 90;
  // Buttresses and alcoves, larger at the top; each cliff band also wanders a little by itself.
  const band = Math.floor(h / 22);
  const big = noise1(z * 0.035 + seed) * 9 + Math.abs(noise1(z * 0.085 + seed * 2)) * -7;
  const small = noise1(z * 0.23 + seed + band * 17) * 1.9 + noise1(z * 0.61 + band * 31 + seed) * 0.7;
  const out = w + up * (big * (0.45 + h / 110) + small);
  const y = h + (h > 60 ? noise1(z * 0.05 + seed * 3) * 1.6 : 0);
  return [course(z) + side * Math.max(out, 0), y, z];
}

// The point on a wall at a given height, for placing the camera and the sounds.
export function wallAt(side: 1 | -1, z: number, h: number): V3 {
  for (let i = 1; i < PROFILE.length; i++) {
    const [w1, h1] = PROFILE[i];
    const [w0, h0] = PROFILE[i - 1];
    if (h <= h1 && h1 > h0) return wall(side, z, mix(w0, w1, (h - h0) / (h1 - h0)), h);
  }
  return wall(side, z, 44, RIM);
}

// The point of a wall that stands against the sky for someone looking up from below.
export function skyline(side: 1 | -1, z: number, eye: V3): V3 {
  let best: V3 = wallAt(side, z, RIM);
  let steep = -1;
  for (let h = 40; h <= RIM; h += 0.25) {
    const q = wallAt(side, z, h);
    const k = (q[1] - eye[1]) / Math.hypot(q[0] - eye[0], q[2] - eye[2]);
    if (k > steep) {
      steep = k;
      best = q;
    }
  }
  return best;
}

function mesh() {
  const rows: [number, number][] = [];
  PROFILE.slice(0, -1).forEach(([w, h], i) => {
    const [w1, h1] = PROFILE[i + 1];
    for (let s = 0; s < STEPS[i]; s++) rows.push([mix(w, w1, s / STEPS[i]), mix(h, h1, s / STEPS[i])]);
  });
  rows.push(PROFILE[PROFILE.length - 1]);
  const zs: number[] = [];
  for (let z = Z0; z > Z1; z -= z > -170 ? 0.9 : 2.2) zs.push(z);

  const nr = rows.length;
  const nz = zs.length;
  const pos = new Float32Array(nr * nz * 2 * 3);
  const nor = new Float32Array(nr * nz * 2 * 3);
  const idx = new Uint32Array((nr - 1) * (nz - 1) * 2 * 6);
  let k = 0;
  ([1, -1] as const).forEach((side, s) => {
    const base = s * nr * nz;
    zs.forEach((z, j) => rows.forEach(([w, h], i) => pos.set(wall(side, z, w, h), (base + j * nr + i) * 3)));
    const at = (j: number, i: number) => {
      const o = (base + clamp(j, 0, nz - 1) * nr + clamp(i, 0, nr - 1)) * 3;
      return [pos[o], pos[o + 1], pos[o + 2]];
    };
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nr; i++) {
        const a = at(j, i + 1), b = at(j, i - 1), c = at(j + 1, i), d = at(j - 1, i);
        const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
        const v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const f = side / (Math.hypot(n[0], n[1], n[2]) || 1);
        nor.set([n[0] * f, n[1] * f, n[2] * f], (base + j * nr + i) * 3);
        if (j < nz - 1 && i < nr - 1) {
          const p = base + j * nr + i;
          idx.set([p, p + 1, p + nr, p + 1, p + nr + 1, p + nr], k);
          k += 6;
        }
      }
    }
  });
  return { pos, nor, idx };
}

// What the rock is made of: the ordinary things people write down. None of these is a quotation; they are
// the kind of sentence that has been written, in every language, more often than anyone could count.
const LINES = [
  "I can’t sleep", "are you awake?", "ich vermisse dich", "it hurts when I breathe in", "te extraño", "I was so happy it scared me", "寂しい",
  "please write back", "j’ai peur", "she laughed and I forgot the rest", "mir ist kalt", "мне страшно", "I thought of you today", "me duele",
  "my hands won’t stop shaking", "mi manchi", "nobody told me it would feel like this", "我想你", "don’t go yet", "ich kann nicht schlafen",
  "I am still here", "estou com saudades", "I dreamed about the old house", "is anyone there?", "tengo miedo", "会いたい", "I don’t know how to say it",
  "tu me manques", "it smelled like rain", "seni özledim", "I hope this finds you well", "bist du noch da?", "the baby has your eyes",
  "ho freddo", "I was wrong and I knew it", "tęsknię za tobą", "it was the best day of my life", "я скучаю", "I miss him most in the mornings",
  "je n’arrive pas à dormir", "I feel nothing at all", "眠れない", "come home", "es tut so weh", "I could have stayed there for ever",
  "¿estás despierta?", "why did you leave", "I heard you, I just didn’t answer", "ik mis je", "we were laughing so hard we cried", "forgive me",
  "ich hab dich lieb", "I didn’t want it to end", "it’s only me", "saudade", "I looked up and it was morning",
  "I’m not angry any more", "warum sagst du nichts?", "he held my hand the whole time", "ça va aller", "I never told anyone this", "ой, больно",
  "save me a seat", "ich bin so müde", "I still set the table for two", "non lo so", "I can hear the sea from here", "嬉しい", "what if I’m wrong",
  "te quiero", "the house is so quiet now", "我害怕", "I wish you had seen it", "endlich", "I laughed out loud on the train", "aqui faz frio",
];

export const TEXT_W = 26; // world units the texture covers along the wall
export const TEXT_H = 26; // and up the wall

function writing(size: number, serif: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size * 2;
  c.height = size * 2;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  g.textBaseline = "alphabetic";
  const unit = size / 1024;
  let y = 0;
  let row = 0;
  let next = 0;
  while (y < 2048) {
    const left = 2048 - y;
    let px = [34, 58, 26, 92, 40, 30, 70, 24, 48, 116, 28, 52][row % 12];
    if (left < 60) px = Math.max(18, left * 0.7);
    const height = px * 1.18;
    g.font = `${row % 3 === 1 ? "italic " : ""}${px > 60 ? 500 : 400} ${px * unit}px ${serif}`;
    g.globalAlpha = 0.72 + 0.28 * hash(row * 3.3);
    let x = -hash(row * 7.7) * 500 * unit;
    const start = x;
    const gap = px * 0.75 * unit;
    while (x < start + c.width) {
      const line = LINES[(next++ * 29) % LINES.length];
      const w = g.measureText(line).width + gap;
      const by = (y + px * 0.93) * unit;
      if (x + w > start + c.width) break;
      g.fillText(line, x, by);
      g.fillText(line, x + c.width, by); // the texture repeats along the wall
      x += w;
    }
    y += height;
    row++;
  }
  return c;
}

const VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uVP; out vec3 vP; out vec3 vN;
void main(){ vP=aPos; vN=aNor; gl_Position=uVP*vec4(aPos,1.); }`;

const COMMON = `#version 300 es
precision highp float;
uniform vec3 uCam,uSun,uSunCol,uAmb,uTop,uHor; uniform float uTime,uNight,uFade;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec3 sky(vec3 d){
  float y=max(d.y,0.);
  vec3 c=mix(uHor,uTop,1.-exp(-y*3.6));
  float s=max(dot(d,uSun),0.);
  c+=uSunCol*(pow(s,6.)*.16+pow(s,60.)*.22);
  return c;
}
float grain(){return (h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.022;}
`;

const ROCK = `${COMMON}
in vec3 vP; in vec3 vN; out vec4 o;
uniform sampler2D uText; uniform vec4 uF[${MAX_FRONTS}]; uniform vec4 uG[${MAX_FRONTS}]; uniform float uInk;
float course(float z){return 24.*sin(z*.017)+9.*sin(z*.043+1.);}
void main(){
  vec3 N=normalize(vN); vec3 P=vP; float side=sign(P.x-course(P.z));
  float dist=distance(P,uCam); vec3 V=(P-uCam)/dist;

  // Sound: spheres that grow from where a call was made. The rock answers where a sphere crosses it.
  float s=0.;
  for(int i=0;i<${MAX_FRONTS};i++){
    float a=uG[i].x; if(a<.004) continue;
    float w=uG[i].y; float x=uF[i].w-distance(P,uF[i].xyz);
    s+=a*exp(-x*x/(w*w));
    if(x>0.) s+=a*.42*exp(-x/(w*5.))*(.5+.5*cos(x/w*2.4));
  }
  s=min(s,1.6);

  // Strata: bands by height, bent a little along the wall, shivering where the sound passes.
  float hgt=P.y+2.2*n1(P.z*.021+3.)+.5*n1(P.z*.13)+s*.35;
  float a=n1(hgt*.17+4.), b=n1(hgt*.62+9.), c=n1(hgt*2.7), d=n1(hgt*8.3);
  vec3 rock=mix(vec3(.70,.40,.29),vec3(.90,.74,.58),smoothstep(.25,.8,a));
  rock=mix(rock,vec3(.55,.33,.36),smoothstep(.62,.95,b)*.65);
  rock=mix(rock,vec3(.96,.86,.70),smoothstep(.7,.98,1.-b)*.5);
  rock*=.84+.2*c+.1*d;
  float cliff=smoothstep(.62,.25,abs(N.y));
  rock*=mix(1.,.86+.28*n2(vec2(P.z*.9*side,hgt*.12)),cliff); // rain streaks
  float rubble=n2(P.xz*2.3)*.5+n2(P.xz*6.1+7.)*.3+n2(P.xz*.45)*.35; // broken stone on the ledges
  rock=mix(rock,mix(vec3(.62,.42,.33),vec3(.86,.70,.54),rubble),(1.-cliff)*.72);

  // The writing is the rock. From far away it is only its grain.
  vec2 uv=vec2(P.z*side/${TEXT_W.toFixed(1)},hgt/${TEXT_H.toFixed(1)});
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  uv.x+=h1(floor(uv.y)*3.+side)*.83;
  float t=textureGrad(uText,uv,dx,dy).r;
  float t2=textureGrad(uText,uv+vec2(.0006,-.0016),dx,dy).r;
  float inText=cliff*step(1.,P.y);

  // Light: the sun, and the shadow the opposite rim throws, which climbs and falls with the day.
  float sg=sign(uSun.x); float rimX=course(P.z)+sg*(41.+6.*n1(P.z*.06+7.));
  float run=max((rimX-P.x)*sg,0.);
  float ray=P.y+run*uSun.y/max(abs(uSun.x),.02);
  float lit=smoothstep(-1.6,1.6,ray-(${RIM.toFixed(1)}+1.5*n1(P.z*.4)));
  vec3 bump=normalize(N+vec3(0.,(c-.5)*.55+(d-.5)*.35,(n2(vec2(P.z*1.3,hgt*.8))-.5)*.5)*cliff+vec3(rubble-.55,0.,n2(P.xz*3.1)-.5)*(1.-cliff)*.7);
  float sun=max(dot(bump,uSun),0.)*lit;
  float deep=mix(.5,1.,smoothstep(-4.,${RIM.toFixed(1)},P.y));
  vec3 col=rock*(uAmb*deep*(.75+.35*bump.y+.15*side*bump.x)+uSunCol*sun);
  col+=rock*uSunCol*(1.-lit)*.09*deep; // light thrown back from the other wall

  float carve=inText*uInk*smoothstep(190.,20.,dist);
  col*=1.-t*carve*.62; col+=rock*(uAmb*.5+uSunCol*sun)*max(t2-t,0.)*carve*.5;

  // Where a sound passes, the words light.
  vec3 glow=mix(vec3(1.,.93,.80),vec3(1.,.74,.42),uNight);
  col=mix(col,col*1.18+glow*.10,min(s,1.)*(1.-.35*uNight));
  col+=glow*(t*inText*(.62+.35*uNight)+.05+.10*uNight*rock)*s*smoothstep(420.,30.,dist);

  // The river and the plateau.
  if(P.y<.6){ vec3 r=reflect(V,normalize(vec3((n2(P.xz*vec2(1.2,.35)+uTime*.25)-.5)*.16,1.,0.))); col=mix(col*.4,sky(r)*.72,.75)+glow*s*.25; }

  float haze=1.-exp(-pow(dist/210.,1.5));
  col=mix(col,mix(uHor,uTop,.22)*.96,haze*.94);
  o=vec4((col+grain())*uFade,1.);
}`;

const SKY_V = `#version 300 es
layout(location=0) in vec2 aP; uniform vec3 uR,uU,uFw; uniform vec2 uTan; out vec3 vD;
void main(){ vD=uFw+uR*aP.x*uTan.x+uU*aP.y*uTan.y; gl_Position=vec4(aP,.9999,1.); }`;
const SKY_F = `${COMMON}
in vec3 vD; out vec4 o; void main(){ o=vec4((sky(normalize(vD))+grain())*uFade,1.); }`;

// The day: sky at the top, sky at the horizon, sunlight, light in the shade.
type Hour = { at: number; top: V3; hor: V3; sun: V3; amb: V3; angle: number; night: number };
const DAY: Hour[] = [
  { at: 0, top: [0.55, 0.66, 0.79], hor: [0.98, 0.84, 0.72], sun: [1.08, 0.78, 0.57], amb: [0.5, 0.52, 0.66], angle: 34, night: 0 },
  { at: 0.3, top: [0.42, 0.63, 0.81], hor: [0.94, 0.9, 0.82], sun: [1.02, 0.86, 0.68], amb: [0.44, 0.48, 0.58], angle: 62, night: 0 },
  { at: 0.55, top: [0.4, 0.54, 0.7], hor: [0.97, 0.79, 0.56], sun: [1.12, 0.74, 0.42], amb: [0.42, 0.4, 0.5], angle: 128, night: 0.1 },
  { at: 0.72, top: [0.24, 0.24, 0.42], hor: [0.86, 0.46, 0.38], sun: [0.8, 0.32, 0.2], amb: [0.29, 0.25, 0.4], angle: 158, night: 0.55 },
  { at: 0.84, top: [0.27, 0.28, 0.5], hor: [0.62, 0.42, 0.5], sun: [0.1, 0.04, 0.05], amb: [0.19, 0.17, 0.3], angle: 172, night: 0.9 },
  { at: 0.93, top: [0.1, 0.115, 0.26], hor: [0.24, 0.2, 0.36], sun: [0, 0, 0], amb: [0.12, 0.12, 0.23], angle: 175, night: 1 },
  { at: 1, top: [0.03, 0.035, 0.1], hor: [0.08, 0.08, 0.17], sun: [0, 0, 0], amb: [0.07, 0.075, 0.15], angle: 176, night: 1 },
];
function hour(t: number): Hour {
  let i = 1;
  while (i < DAY.length - 1 && DAY[i].at < t) i++;
  const a = DAY[i - 1];
  const b = DAY[i];
  const f = clamp((t - a.at) / (b.at - a.at));
  return {
    at: t, top: mix3(a.top, b.top, f), hor: mix3(a.hor, b.hor, f), sun: mix3(a.sun, b.sun, f), amb: mix3(a.amb, b.amb, f),
    angle: mix(a.angle, b.angle, f), night: mix(a.night, b.night, f),
  };
}

export type Front = { from: V3; radius: number; amp: number; width: number };
export type View = { eye: V3; look: V3; day: number; ink: number; fade: number; time: number; fronts: Front[] };

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// Half the view, across and up; a phone held upright gets a wider lens.
const lens = (aspect: number): [number, number] => {
  const y = Math.tan(((aspect < 0.8 ? 66 : 50) * Math.PI) / 360);
  return [y * aspect, y];
};

// Where to look from `eye` so that `target` stands at (x, y) on the screen, each from -1 to 1.
export function frame(eye: V3, target: V3, x: number, y: number, aspect: number): V3 {
  const [tx, ty] = lens(aspect);
  const d = unit(sub(target, eye));
  const pitch = Math.asin(d[1]) - Math.atan(y * ty);
  const yaw = Math.atan2(d[0], -d[2]) - Math.atan((x * tx) / Math.cos(pitch));
  return [eye[0] + Math.sin(yaw) * Math.cos(pitch) * 30, eye[1] + Math.sin(pitch) * 30, eye[2] - Math.cos(yaw) * Math.cos(pitch) * 30];
}

export type Canyon = {
  weak: boolean; // drawn by the processor, not a graphics card: good for one still view, not for a film
  resize(width: number, height: number, ratio: number): void;
  draw(view: View): void;
  finish(): void; // waits until the last view is really drawn
  project(p: V3): { x: number; y: number; depth: number } | null;
  dispose(): void;
};

const compile = (gl: WebGL2RenderingContext, v: string, f: string) => {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
    const sh = gl.createShader(type);
    if (!p || !sh) return null; // the context was lost
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p!);
  const cache = new Map<string, WebGLUniformLocation | null>();
  return {
    p: p!,
    u: (name: string) => {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p!, name));
      return cache.get(name)!;
    },
  };
};
type Program = NonNullable<ReturnType<typeof compile>>;

// Needs a canvas nobody has drawn on. Resolves to null when there is no WebGL2 or the shaders do not build.
export async function createCanyon(canvas: HTMLCanvasElement, serif: string, fine: boolean): Promise<Canyon | null> {
  const wish = { antialias: true, alpha: false, powerPreference: "high-performance" } as const;
  const open = (attrs: WebGLContextAttributes) => canvas.getContext("webgl2", attrs) as WebGL2RenderingContext | null;
  const fast = open({ ...wish, failIfMajorPerformanceCaveat: true });
  const gl = fast ?? open(wish);
  if (!gl) return null;

  const rock = compile(gl, VERT, ROCK);
  const air = compile(gl, SKY_V, SKY_F);
  if (!rock || !air) return null;
  // Building the shaders can take a second. Where the browser can say when it is done, the page stays free meanwhile.
  const ready = gl.getExtension("KHR_parallel_shader_compile")?.COMPLETION_STATUS_KHR;
  while (ready && !gl.isContextLost() && [rock, air].some(({ p }) => !gl.getProgramParameter(p, ready))) {
    await new Promise((done) => setTimeout(done, 30));
  }
  if (gl.isContextLost()) return null;
  for (const { p } of [rock, air]) {
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) continue;
    const log = (gl.getAttachedShaders(p) ?? []).map((sh) => gl.getShaderInfoLog(sh)).join("\n");
    console.error(`canyon shader: ${gl.getProgramInfoLog(p)} ${log}`);
    return null;
  }

  const { pos, nor, idx } = mesh();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  [pos, nor].forEach((data, i) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, writing(Math.min(fine && fast ? 2048 : 1024, gl.getParameter(gl.MAX_TEXTURE_SIZE) / 2), serif));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.enable(gl.DEPTH_TEST);

  let w = 1;
  let h = 1;
  let vp = new Float32Array(16);
  const fronts = new Float32Array(MAX_FRONTS * 4);
  const shapes = new Float32Array(MAX_FRONTS * 4);

  return {
    weak: !fast,
    resize(width, height, ratio) {
      w = width;
      h = height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(v) {
      const aspect = w / h;
      const [tanX, tanY] = lens(aspect);
      const fw = unit(sub(v.look, v.eye));
      const r = unit(cross(fw, [0, 1, 0.0001]));
      const u = cross(r, fw);
      const near = 0.4;
      const far = 700;
      const A = (far + near) / (near - far);
      const B = (2 * far * near) / (near - far);
      const row = (a: V3, k: number) => [a[0] * k, a[1] * k, a[2] * k, -dot(a, v.eye) * k];
      const X = row(r, 1 / tanX);
      const Y = row(u, 1 / tanY);
      const F = row(fw, 1);
      vp = new Float32Array(16);
      for (let i = 0; i < 4; i++) {
        vp[i * 4] = X[i];
        vp[i * 4 + 1] = Y[i];
        vp[i * 4 + 2] = -A * F[i] + (i === 3 ? B : 0);
        vp[i * 4 + 3] = F[i];
      }

      const d = hour(v.day);
      const ang = (d.angle * Math.PI) / 180;
      const sun = unit([-Math.cos(ang), Math.sin(ang), 0.28]);
      const light = (p: Program) => {
        gl.useProgram(p.p);
        gl.uniform3fv(p.u("uCam"), v.eye);
        gl.uniform3fv(p.u("uSun"), sun);
        gl.uniform3fv(p.u("uSunCol"), d.sun);
        gl.uniform3fv(p.u("uAmb"), d.amb);
        gl.uniform3fv(p.u("uTop"), d.top);
        gl.uniform3fv(p.u("uHor"), d.hor);
        gl.uniform1f(p.u("uTime"), v.time % 100);
        gl.uniform1f(p.u("uNight"), d.night);
        gl.uniform1f(p.u("uFade"), v.fade);
      };
      gl.clear(gl.DEPTH_BUFFER_BIT);
      light(rock);
      gl.uniformMatrix4fv(rock.u("uVP"), false, vp);
      gl.uniform1f(rock.u("uInk"), v.ink);
      fronts.fill(0);
      shapes.fill(0);
      v.fronts.slice(-MAX_FRONTS).forEach((f, i) => {
        fronts.set([...f.from, f.radius], i * 4);
        shapes.set([f.amp, f.width, 0, 0], i * 4);
      });
      gl.uniform4fv(rock.u("uF"), fronts);
      gl.uniform4fv(rock.u("uG"), shapes);
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);

      light(air);
      gl.uniform3fv(air.u("uR"), r);
      gl.uniform3fv(air.u("uU"), u);
      gl.uniform3fv(air.u("uFw"), fw);
      gl.uniform2f(air.u("uTan"), tanX, tanY);
      gl.depthFunc(gl.LEQUAL);
      gl.bindVertexArray(quad);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthFunc(gl.LESS);
    },
    finish() {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
    project(p) {
      const c = [0, 1, 3].map((i) => vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i]);
      if (c[2] <= 1) return null;
      return { x: (c[0] / c[2] / 2 + 0.5) * w, y: (0.5 - c[1] / c[2] / 2) * h, depth: c[2] };
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
