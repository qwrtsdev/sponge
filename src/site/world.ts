/** The landscape behind the menu: a small world of blocks that stands still, while clouds pass and the day goes by. */
import { BufferAttribute, BufferGeometry, Color, DataArrayTexture, DoubleSide, GLSL3, LinearMipmapLinearFilter, Mesh, NearestFilter, PerspectiveCamera, Scene, ShaderMaterial, Vector3, WebGLRenderer } from 'three'
import { BLOCKS, pixels, random, SIDE, type Block } from './blocks.ts'

const R = 72, HIGH = 44, SEA = 9, SIZE = R * 2 // how far the world goes, how high, and where the water stands
const AIR = 0, WATER = 255, id = (b: Block): number => BLOCKS.indexOf(b) + 1

const EYE = [0.5, 13.4, 0.5] as const, TURN = 0.3, AHEAD = [-Math.sin(TURN), -Math.cos(TURN)] as const // where the viewer stands and looks
/** How high something may be at this place, so that it never reaches the text of the page, which stands in the sky on the left. */
const limit = (x: number, z: number): number => EYE[1] + Math.max(0, Math.hypot(x, z) - 3) * (AHEAD[0] * z - AHEAD[1] * x > 0 ? 0.3 : 0.17)

const smooth = (t: number): number => t * t * (3 - 2 * t)
/** Hills: random numbers on a grid, with soft steps between them. */
function noise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x), z0 = Math.floor(z), u = smooth(x - x0), v = smooth(z - z0), r = (a: number, b: number) => random(x0 + a, z0 + b, seed)
  return (r(0, 0) * (1 - u) + r(1, 0) * u) * (1 - v) + (r(0, 1) * (1 - u) + r(1, 1) * u) * v
}
const hump = (x: number, z: number, cx: number, cz: number, wide: number): number => Math.max(0, 1 - Math.hypot(x - cx, z - cz) / wide)

function build(): { at: (x: number, y: number, z: number) => number; lamps: [number, number, number][]; ground: (x: number, z: number) => number } {
  const cells = new Uint8Array(SIZE * SIZE * HIGH), index = (x: number, y: number, z: number) => ((x + R) * SIZE + z + R) * HIGH + y
  const inside = (x: number, y: number, z: number) => x >= -R && x < R && z >= -R && z < R && y >= 0 && y < HIGH
  const at = (x: number, y: number, z: number) => (inside(x, y, z) ? cells[index(x, y, z)]! : AIR)
  const put = (x: number, y: number, z: number, b: Block) => void (inside(x, y, z) && (cells[index(x, y, z)] = id(b)))
  const ground = (x: number, z: number): number => {
    const far = Math.min(1, Math.hypot(x, z) / 60)
    const h = 11 + (noise(x / 17, z / 17, 1) - 0.5) * (4 + 9 * far) + (noise(x / 7, z / 7, 2) - 0.5) * 2.4
      - smooth(hump(x, z, 26, -14, 25)) * 9 // a lake
      + smooth(hump(x, z, -18, -58, 34)) * 17 + smooth(hump(x, z, 52, 34, 28)) * 13 + smooth(hump(x, z, -58, 26, 26)) * 11 // mountains
    const calm = Math.max(hump(x, z, 0, 0, 12), hump(x, z, 4, -17, 13), hump(x, z, 4, -33, 13)) // even ground for the viewer and the village
    return Math.max(1, Math.round(Math.min(h, limit(x, z)) * (1 - smooth(Math.min(1, calm * 1.8))) + 11 * smooth(Math.min(1, calm * 1.8))))
  }
  for (let x = -R; x < R; x++) for (let z = -R; z < R; z++) {
    const h = ground(x, z), top: Block = h <= SEA + 1 ? 'sand' : h > 21 ? 'snow' : h > 18 ? 'stone' : 'grass'
    for (let y = Math.max(0, h - 6); y < h; y++) put(x, y, z, y === h - 1 ? top : y > h - 4 && h <= 18 ? (top === 'sand' ? 'sand' : 'dirt') : random(x * 7 + y, z, 3) > 0.985 ? 'iron' : 'stone')
    for (let y = h; y < SEA; y++) cells[index(x, y, z)] = WATER
  }
  // trees, not too close to each other and to the viewer
  for (let cx = -R; cx < R; cx += 6) for (let cz = -R; cz < R; cz += 6) {
    const x = cx + Math.floor(random(cx, cz, 4) * 5), z = cz + Math.floor(random(cx, cz, 5) * 5), h = ground(x, z)
    if (random(cx, cz, 6) > 0.62 || h <= SEA + 1 || h > 18 || Math.hypot(x, z) < 11 || Math.hypot(x - 4, z + 33) < 13 || Math.hypot(x - 6, z + 17) < 14) continue
    const tall = 4 + Math.floor(random(x, z, 7) * 2)
    if (h + tall + 2 > limit(x, z)) continue
    for (let y = tall - 2; y <= tall + 1; y++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const wide = y < tall ? 2 : 1
      if (Math.abs(a) > wide || Math.abs(b) > wide || (Math.abs(a) === wide && Math.abs(b) === wide && random(x + a, z + b, y) > (y > tall ? 0 : 0.5))) continue
      put(x + a, h + y, z + b, 'leaves')
    }
    for (let y = 0; y < tall; y++) put(x, h + y, z, 'bark')
  }
  // three houses with light in their windows
  const lamps: [number, number, number][] = []
  for (const [hx, hz, w, d] of [[-5, -33, 7, 5], [6, -38, 6, 6], [6, -28, 5, 4]] as const) {
    const h = 11
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) for (let y = 0; y < 4; y++) {
      const edge = x === 0 || z === 0 || x === w - 1 || z === d - 1, corner = (x === 0 || x === w - 1) && (z === 0 || z === d - 1)
      if (!edge) continue
      const glass = y === 1 && !corner && (x === 0 || x === w - 1 ? z === d >> 1 : x === 1 || x === w - 2)
      put(hx + x, h + y, hz + z, corner ? 'bark' : y === 0 ? 'stone' : glass ? 'window' : 'planks')
      if (glass) lamps.push([hx + x + 0.5, h + 1.5, hz + z + 0.5])
    }
    for (let i = 0; i <= Math.ceil(d / 2); i++) for (let x = -1; x <= w; x++) for (let z = i - 1; z <= d - i; z++) if (z === i - 1 || z === d - i || x === 0 || x === w - 1) put(hx + x, h + 3 + i, hz + z, z === i - 1 || z === d - i ? 'roof' : 'planks')
  }
  return { at, lamps, ground }
}

/** The six sides of a block: where to, the four corners, and how much light the game gives that side. */
const SIDES = [
  { to: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], light: 1 },
  { to: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], light: 0.5 },
  { to: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], light: 0.8 },
  { to: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], light: 0.8 },
  { to: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], light: 0.62 },
  { to: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], light: 0.62 },
] as const
const UV = [[0, 1], [1, 1], [1, 0], [0, 0]] as const

class Quads {
  place: number[] = []
  look: number[] = [] // u, v, texture
  light: number[] = [] // from the sky, from lamps
  order: number[] = []
  add(corners: readonly (readonly number[])[], texture: number, sky: readonly number[], lamp: readonly number[]): void {
    const n = this.place.length / 3
    corners.forEach((c, i) => {
      this.place.push(...c)
      this.look.push(...UV[i]!, texture)
      this.light.push(sky[i]!, lamp[i]!)
    })
    // the fold of the two triangles follows the shadow, otherwise corners look torn
    this.order.push(...(sky[0]! + sky[2]! < sky[1]! + sky[3]! ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]).map((i) => n + i))
  }
  mesh(material: ShaderMaterial): Mesh {
    const g = new BufferGeometry()
    for (const [name, data, n] of [['position', this.place, 3], ['look', this.look, 3], ['light', this.light, 2]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(data), n))
    g.setIndex(this.order)
    const m = new Mesh(g, material)
    m.frustumCulled = false
    return m
  }
}

/** The colors of the sky by how high the sun stands, from deep below the ground to high up. Between the two in the middle the text of the
 * page changes from dark to light, so they lie close together in time and far apart in brightness. */
const SKY = [
  { sun: -0.3, high: '#0d1730', low: '#1c2b4c', shine: '#5a6fa6', cloud: '#2b3a5e' },
  { sun: -0.05, high: '#1d2450', low: '#74405a', shine: '#7d6c98', cloud: '#574470' },
  { sun: 0.07, high: '#86a8e8', low: '#ffcf9e', shine: '#ffd9b0', cloud: '#ffe3c8' },
  { sun: 0.35, high: '#79aef5', low: '#c3ddfb', shine: '#ffffff', cloud: '#ffffff' },
] as const
/** One day, in seconds, and the times at which the page opens: before noon, or in the evening for who likes it dark. */
const DAY = 180, MORNING = 0.16, EVENING = 0.57
const HEAD = 'uniform vec3 low; uniform vec3 shine; uniform vec3 cloud; uniform vec3 high; uniform vec3 sun; uniform float time; uniform float night;'

export interface World {
  /** Starts the day anew, in the morning or in the evening. */
  begin: (dark: boolean) => void
  run: (on: boolean) => void
}

/** Starts the world on a canvas. `level` tells how far above the lower edge of the canvas the horizon lies, `changed` hears how much night it is, from 0 to 1. */
export async function startWorld(canvas: HTMLCanvasElement, level: () => number, changed: (night: number) => void): Promise<World> {
  const gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }), scene = new Scene(), camera = new PerspectiveCamera(60, 1, 0.1, 900), { at, lamps, ground } = build()
  camera.position.set(...EYE)
  camera.rotation.y = TURN
  const atlas = new DataArrayTexture(pixels(), SIDE, SIDE, BLOCKS.length)
  atlas.magFilter = NearestFilter
  atlas.minFilter = LinearMipmapLinearFilter
  atlas.generateMipmaps = true
  atlas.needsUpdate = true
  const shared = { map: { value: atlas }, low: { value: new Color() }, high: { value: new Color() }, shine: { value: new Color() }, cloud: { value: new Color() }, sun: { value: new Vector3() }, time: { value: 0 }, night: { value: 0 } }
  const material = (vertexShader: string, fragmentShader: string, more: object = {}) => new ShaderMaterial({ glslVersion: GLSL3, uniforms: shared, vertexShader: HEAD + vertexShader, fragmentShader: `precision highp float; precision highp sampler2DArray; out vec4 color; ${HEAD}${fragmentShader}`, ...more })

  // ---- land and water: only sides that touch air and look towards the viewer
  const land = new Quads(), solid = (x: number, y: number, z: number) => { const b = at(x, y, z); return b !== AIR && b !== WATER ? 1 : 0 }
  const lampAt = (x: number, y: number, z: number): number => {
    let best = 0
    if (Math.hypot(x - 4, z + 33) < 20) for (const [a, b, c] of lamps) best = Math.max(best, 1 - Math.hypot(x - a, y - b, z - c) / 7)
    return best * best
  }
  let rested = performance.now()
  for (let x = -R; x < R; x++) for (let z = -R; z < R; z++) {
    if (Math.hypot(x, z) > R || x * AHEAD[0] + z * AHEAD[1] < -2) continue // too far, or behind the viewer
    // in small pieces, so that the page can be used meanwhile
    if (performance.now() - rested > 8) {
      await new Promise((go) => setTimeout(go))
      rested = performance.now()
    }
    for (let y = Math.max(0, ground(x, z) - 6); y < HIGH; y++) {
      const b = at(x, y, z)
      if (b === AIR) continue
      for (const side of SIDES) {
        const [dx, dy, dz] = side.to, next = at(x + dx, y + dy, z + dz), corner = side.c[0]
        if (b === WATER ? dy !== 1 || next !== AIR : next !== AIR && next !== WATER) continue
        if ((x + corner[0] - EYE[0]) * dx + (y + corner[1] - EYE[1]) * dy + (z + corner[2] - EYE[2]) * dz >= 0) continue
        const name = b === WATER ? null : BLOCKS[b - 1]!, texture = name === null ? -1 : name === 'grass' && dy === 0 ? BLOCKS.indexOf('side') : name === 'grass' && dy < 0 ? BLOCKS.indexOf('dirt') : name === 'bark' && dy !== 0 ? BLOCKS.indexOf('rings') : b - 1
        const corners = side.c.map((c) => [x + c[0], y + (b === WATER ? 0.86 : c[1]), z + c[2]] as const)
        const shade = side.c.map((c) => {
          // how many of the three blocks around this corner take light away
          const o = [c[0] * 2 - 1, c[1] * 2 - 1, c[2] * 2 - 1], n = [x + dx, y + dy, z + dz], [p, q] = [0, 1, 2].filter((i) => side.to[i] === 0) as [number, number]
          const near = (i: number[]) => { const v = [...n]; for (const k of i) v[k]! += o[k]!; return solid(v[0]!, v[1]!, v[2]!) }
          const s1 = near([p]), s2 = near([q])
          return side.light * [1, 0.8, 0.64, 0.5][s1 && s2 ? 3 : s1 + s2 + near([p, q])]!
        })
        land.add(corners, texture, b === WATER ? [1, 1, 1, 1] : shade, name === 'window' ? [2, 2, 2, 2] : corners.map((c) => lampAt(c[0], c[1], c[2])))
      }
    }
  }
  scene.add(land.mesh(material(
    'in vec3 look; in vec2 light; out vec3 vLook; out vec2 vLight; out vec3 vAt; void main() { vLook = look; vLight = light; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    `uniform sampler2DArray map; in vec3 vLook; in vec2 vLight; in vec3 vAt;
    float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec3 c;
      if (vLook.z < -0.5) { // water, with rows of light pixels
        vec2 p = floor(vAt.xz * 8.0); float row = dice(vec2(3.0, p.y)), wave = dice(vec2(floor((p.x + floor(row * 5.0)) / 5.0), p.y));
        c = mix(vec3(0.21, 0.42, 0.78), vec3(0.42, 0.64, 0.93), step(0.8, wave) * 0.75 + dice(floor(vAt.xz)) * 0.12);
      } else c = texture(map, vLook).rgb;
      vec3 lit = c * min(vec3(1.35), vLight.x * shine + min(vLight.y, 1.0) * night * vec3(1.0, 0.74, 0.42));
      if (vLight.y > 1.5) lit = mix(lit, c, night);
      color = vec4(mix(lit, low, smoothstep(${(R * 0.6).toFixed(1)}, ${(R * 0.98).toFixed(1)}, distance(vAt.xz, vec2(0.5)))), 1.0);
    }`)))

  // ---- clouds: flat boxes of 12 by 12 by 4, as in the game. They wander, and who leaves on one side comes back on the other
  const CELL = 12, N = 60, WIDE = N * CELL, clouds = new Quads(), full = (x: number, z: number) => { const a = ((x % N) + N) % N, b = ((z % N) + N) % N; return noise(a / 4, b / 3, 20) * 0.7 + random(a, b, 21) * 0.3 > 0.56 }
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if (full(x, z)) for (const s of SIDES) {
    if (s.to[1] === 1 || (s.to[1] === 0 && full(x + s.to[0], z + s.to[2]))) continue
    clouds.add(s.c.map((c) => [c[0] * CELL, 96 + c[1] * 4, (z - N / 2 + c[2]) * CELL]), x * CELL, Array(4).fill(s.to[1] ? 0.93 : s.to[0] ? 0.97 : 1), [0, 0, 0, 0])
  }
  const sky = clouds.mesh(material(
    `in vec3 look; in vec2 light; out float vLight; out float vFar; void main() { vLight = light.x; vec3 p = position; float left = mod(look.z + time * 2.4, ${WIDE}.0) - ${WIDE / 2}.0; p.x += left; vFar = length(vec2(left + 6.0, p.z)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    `in float vLight; in float vFar; void main() { color = vec4(cloud * vLight, 0.82 * (1.0 - smoothstep(150.0, ${WIDE / 2 - 14}.0, vFar))); }`, { transparent: true, side: DoubleSide }))
  // first only how near they are, so that no side shines through another
  const front = sky.clone()
  front.material = (sky.material as ShaderMaterial).clone()
  ;(front.material as ShaderMaterial).uniforms = shared
  ;(front.material as ShaderMaterial).colorWrite = false
  front.renderOrder = 2
  sky.renderOrder = 3

  // ---- sky: one big triangle, with a square sun or moon and square stars
  const dome = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3)), material(
    'out vec3 vWay; void main() { vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vWay = transpose(mat3(viewMatrix)) * v.xyz; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    `in vec3 vWay; const vec2 ahead = vec2(${AHEAD.map((n) => n.toFixed(4)).join()});
    float dice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    void main() {
      vec3 w = normalize(vWay);
      float up = clamp(w.y * 1.7, 0.0, 1.0);
      vec3 c = mix(low, high, smoothstep(0.0, 1.0, up)) + (dice(floor(gl_FragCoord.xyx / 4.0)) - 0.5) * 0.016;
      vec3 big = abs(w), cube = w / max(big.x, max(big.y, big.z)) * 90.0, cell = floor(cube * 0.9999);
      vec3 in01 = abs(fract(cube) - 0.5); float star = step(0.9965, dice(cell)) * step(max(in01.x * step(big.x, 0.999), 0.0), 0.5);
      c += star * night * up * 0.75 * (0.5 + 0.5 * dice(cell + 9.0));
      for (int i = 0; i < 2; i++) { // sun and moon, always opposite each other
        vec3 s = i == 0 ? sun : vec3(-sun.x, -sun.y, -sun.z) + 2.0 * dot(sun, vec3(ahead.x, 0.0, ahead.y)) * vec3(ahead.x, 0.0, ahead.y);
        if (dot(w, s) <= 0.0) continue;
        vec3 a = normalize(cross(s, vec3(0.0, 1.0, 0.0))), b = cross(a, s);
        vec2 q = vec2(dot(w, a), dot(w, b)) / dot(w, s) * 13.0; float edge = max(abs(q.x), abs(q.y));
        if (edge < 1.0) { float spot = step(0.72, dice(vec3(floor((q + 1.0) * 4.0), 1.0))); c = i == 1 ? mix(c, vec3(0.36, 0.41, 0.53) - spot * 0.05, night) : vec3(1.0, 0.97, 0.76) + (edge < 0.76 ? 0.12 : 0.0); }
      }
      color = vec4(c, 1.0);
    }`, { depthWrite: false, depthTest: false }))
  dome.frustumCulled = false
  dome.renderOrder = -1
  scene.add(dome, front, sky)

  let on = false, last = 0, clock = 40, day: number = MORNING, frame = 0, sharp = 1.5, late = 0
  const from = new Color(), to = new Color()
  const draw = (): void => {
    // the sun rises on the left, passes in front of the viewer and sets on the right
    const a = day * Math.PI * 2, side = -Math.cos(a) * 0.75, up = Math.sin(a)
    shared.sun.value.set(AHEAD[0] - AHEAD[1] * side, up * 0.66, AHEAD[1] + AHEAD[0] * side).normalize()
    const next = Math.max(1, SKY.findIndex((s) => s.sun > up)), [p, q] = up >= SKY.at(-1)!.sun ? [SKY.at(-1)!, SKY.at(-1)!] : [SKY[next - 1]!, SKY[next]!], part = p === q ? 0 : Math.max(0, (up - p.sun) / (q.sun - p.sun))
    for (const k of ['high', 'low', 'shine', 'cloud'] as const) shared[k].value.copy(from.setStyle(p[k], '')).lerp(to.setStyle(q[k], ''), part)
    shared.night.value = Math.min(1, Math.max(0, (0.07 - up) / 0.24))
    shared.time.value = clock
    changed(shared.night.value)
    gl.render(scene, camera)
  }
  const size = (): void => {
    const w = canvas.clientWidth, h = canvas.clientHeight, focal = Math.max(430, Math.min(820, w * 0.52))
    if (!w || !h) return
    gl.setPixelRatio(Math.min(devicePixelRatio, sharp))
    gl.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = (Math.atan(h / 2 / focal) * 360) / Math.PI
    camera.setViewOffset(w, h, 0, -(h / 2 - level()), w, h) // the horizon stays where the page wants it
    camera.updateProjectionMatrix()
    draw()
  }
  // 30 pictures a second are enough for something this slow
  const step = (now: number): void => {
    frame = on ? requestAnimationFrame(step) : 0
    if (now - last < 30) return
    const passed = last ? Math.min(0.1, (now - last) / 1000) : 0
    // a device that cannot keep up gets a coarser picture, and if that does not help a still one
    late = now - last > 60 && last ? late + 1 : 0
    last = now
    if (late > 8) {
      late = 0
      if (sharp < 1) on = false
      sharp = 0.5
      return size()
    }
    clock += passed
    day = (day + passed / DAY) % 1
    draw()
  }
  new ResizeObserver(size).observe(canvas)
  return {
    begin: (dark) => {
      day = dark ? EVENING : MORNING
      draw()
    },
    run: (go) => {
      on = go
      last = 0
      if (on && !frame) frame = requestAnimationFrame(step)
    },
  }
}
