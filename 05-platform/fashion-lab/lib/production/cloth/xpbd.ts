/**
 * Dependency-free XPBD cloth solver (CPU), after Müller et al. "Small Steps in Physics
 * Simulation" (2019) and the Ten Minute Physics cloth demos (MIT).
 *
 * - many small substeps, one constraint iteration each
 * - stretch: distance constraints on mesh edges
 * - bending: distance constraints between the far vertices of edge-adjacent triangles
 * - seams: distance constraints between sewn vertex pairs
 * - body collision against a precomputed field (torso radius table + arm capsules),
 *   projected along the surface normal with friction
 *
 * No imports, so it runs unchanged in a Web Worker or in Node for benchmarking.
 *
 * State is kept in Float64: with many small substeps, float32 rounding of positions
 * (≈1e-7 m near 1.5 m) divided by a sub-millisecond substep becomes velocity noise that
 * the constraints amplify until the cloth explodes. Use `positions32()` for rendering.
 */

export interface ClothInput {
  positions: Float32Array; // xyz per vertex (metres)
  triangles: Uint32Array; // 3 indices per triangle
  /** Sewn vertex pairs and their rest lengths (0 = pulled closed). */
  seams?: Uint32Array;
  seamRest?: Float32Array;
}

export interface ClothParams {
  substeps: number;
  /** Compliance (inverse stiffness, m/N). 0 = inextensible. */
  stretchCompliance: number;
  bendCompliance: number;
  seamCompliance: number;
  gravity: number;
  /** Velocity damping per second. */
  damping: number;
  /** Distance kept between cloth and body (m). */
  thickness: number;
  /** 0..1 share of tangential motion removed on contact. */
  friction: number;
  /** Safety clamp on vertex speed (m/s); cloth on a standing figure never moves faster. */
  maxSpeed: number;
}

export const DEFAULT_CLOTH_PARAMS: ClothParams = {
  substeps: 15,
  stretchCompliance: 0,
  bendCompliance: 0.5,
  seamCompliance: 0,
  gravity: -9.81,
  damping: 1.5,
  thickness: 0.003,
  friction: 0.6,
  maxSpeed: 3,
};

/**
 * Collision proxy for a static mannequin.
 * Torso: radius from the body axis tabulated over (angle, height) — a cheap SDF-like lookup.
 * Arms: capsule chain [ax, ay, az, bx, by, bz, ra, rb] per segment.
 */
export interface BodyField {
  thetaSteps: number;
  ySteps: number;
  yMin: number;
  yMax: number;
  radius: Float32Array; // ySteps * thetaSteps, row-major by y, measured from the row centre
  /** Front-back centre (z) of each row; radii and angles are taken about (0, centerZ). */
  centerZ?: Float32Array;
  capsules: Float32Array; // 8 floats per capsule
}

export class XpbdCloth {
  readonly count: number;
  readonly pos: Float64Array;
  readonly triangles: Uint32Array;
  private prev: Float64Array;
  private vel: Float64Array;
  private stretchIds: Uint32Array;
  private stretchRest: Float64Array;
  private bendIds: Uint32Array;
  private bendRest: Float64Array;
  private seamIds: Uint32Array;
  private seamRest: Float64Array;
  private capsuleBoxes: Float32Array; // per capsule: minx,miny,minz,maxx,maxy,maxz
  private settledInitial = false;
  params: ClothParams;

  constructor(input: ClothInput, params: Partial<ClothParams> = {}) {
    this.params = { ...DEFAULT_CLOTH_PARAMS, ...params };
    this.count = input.positions.length / 3;
    this.pos = Float64Array.from(input.positions);
    this.prev = Float64Array.from(input.positions);
    this.vel = new Float64Array(this.count * 3);
    this.triangles = input.triangles;

    // Unique edges (stretch) and edge-adjacent triangle pairs (bending)
    const edgeMap = new Map<number, number>(); // edge key -> opposite vertex of first triangle
    const stretch: number[] = [];
    const bend: number[] = [];
    const n = this.count;
    const tri = input.triangles;
    for (let t = 0; t < tri.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const a = tri[t + e];
        const b = tri[t + ((e + 1) % 3)];
        const opp = tri[t + ((e + 2) % 3)];
        const key = a < b ? a * n + b : b * n + a;
        const other = edgeMap.get(key);
        if (other === undefined) {
          edgeMap.set(key, opp);
          stretch.push(a, b);
        } else if (other !== opp) {
          bend.push(other, opp);
        }
      }
    }
    this.stretchIds = Uint32Array.from(stretch);
    this.bendIds = Uint32Array.from(bend);
    this.stretchRest = this.restLengths(this.stretchIds);
    this.bendRest = this.restLengths(this.bendIds);
    this.seamIds = input.seams ?? new Uint32Array(0);
    this.seamRest = Float64Array.from(input.seamRest ?? new Float32Array(this.seamIds.length / 2));
    this.capsuleBoxes = new Float32Array(0);
  }

  private seamRestInitial: Float64Array | null = null;

  /**
   * Sewing progress 0..1: seams shrink from their starting gap (0) to their target rest length
   * (1). Pulling panels together gradually is what keeps the sewing phase from exploding.
   */
  setSeamProgress(t: number) {
    if (!this.seamRestInitial) {
      // starting gap = current distance between the sewn vertices
      this.seamRestInitial = this.restLengths(this.seamIds);
      this.seamTarget = Float64Array.from(this.seamRest);
    }
    const k = Math.min(1, Math.max(0, t));
    for (let i = 0; i < this.seamRest.length; i++) {
      this.seamRest[i] = this.seamRestInitial[i] + (this.seamTarget![i] - this.seamRestInitial[i]) * k;
    }
  }
  private seamTarget: Float64Array | null = null;

  /** Groups of welded vertices: flat list, each group terminated by -1. */
  private weldGroups: Int32Array | null = null;

  /**
   * Once seams are closed, merges every chain of zero-length seam pairs into one point that
   * moves as a unit (CLO-style "sewing finished"). Without it, junctions where several seams
   * meet — the underarm — jitter, because collision pushes each copy a different way.
   */
  weldClosedSeams(maxGap = 0.005) {
    const parent = new Int32Array(this.count).map((_, i) => i);
    const find = (i: number): number => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    const ids = this.seamIds;
    const p = this.pos;
    for (let k = 0; k < ids.length; k += 2) {
      const target = this.seamTarget ? this.seamTarget[k / 2] : this.seamRest[k / 2];
      if (target > 1e-6) continue;
      const a = ids[k] * 3;
      const b = ids[k + 1] * 3;
      if (Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]) > maxGap) continue;
      parent[find(ids[k])] = find(ids[k + 1]);
    }
    const groups = new Map<number, number[]>();
    for (let i = 0; i < this.count; i++) {
      const r = find(i);
      if (r === i && !groups.has(r)) continue;
      const g = groups.get(r) ?? [r];
      if (r !== i) g.push(i);
      groups.set(r, g);
    }
    const flat: number[] = [];
    for (const g of groups.values()) if (g.length > 1) flat.push(...g, -1);
    this.weldGroups = Int32Array.from(flat);
    this.applyWelds();
  }

  private applyWelds() {
    const w = this.weldGroups;
    if (!w) return;
    const { pos, prev } = this;
    let s = 0;
    while (s < w.length) {
      let e = s;
      let x = 0, y = 0, z = 0, px = 0, py = 0, pz = 0;
      while (w[e] !== -1) {
        const k = w[e] * 3;
        x += pos[k]; y += pos[k + 1]; z += pos[k + 2];
        px += prev[k]; py += prev[k + 1]; pz += prev[k + 2];
        e++;
      }
      const n = e - s;
      x /= n; y /= n; z /= n; px /= n; py /= n; pz /= n;
      for (let j = s; j < e; j++) {
        const k = w[j] * 3;
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
        prev[k] = px; prev[k + 1] = py; prev[k + 2] = pz;
      }
      s = e + 1;
    }
  }

  /** Largest remaining gap across the sewn seams (m). */
  maxSeamGap(): number {
    let m = 0;
    const p = this.pos;
    const ids = this.seamIds;
    for (let k = 0; k < ids.length; k += 2) {
      const a = ids[k] * 3;
      const b = ids[k + 1] * 3;
      m = Math.max(m, Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]));
    }
    return m;
  }

  get constraintCount() {
    return (this.stretchIds.length + this.bendIds.length + this.seamIds.length) / 2;
  }

  private restLengths(ids: Uint32Array): Float64Array {
    const rest = new Float64Array(ids.length / 2);
    const p = this.pos;
    for (let k = 0; k < rest.length; k++) {
      const a = ids[2 * k] * 3;
      const b = ids[2 * k + 1] * 3;
      rest[k] = Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]);
    }
    return rest;
  }

  /** Advances the simulation by dt seconds (one rendered frame). */
  step(dt: number, body?: BodyField) {
    const { substeps, gravity, damping } = this.params;
    const sdt = dt / substeps;
    const decay = Math.exp(-damping * sdt);
    const { pos, prev, vel, count } = this;
    if (body && this.capsuleBoxes.length !== (body.capsules.length / 8) * 6) this.prepareCapsules(body);
    if (body && !this.settledInitial) this.resolveInitialPenetration(body);

    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        vel[k + 1] += gravity * sdt;
        vel[k] *= decay;
        vel[k + 1] *= decay;
        vel[k + 2] *= decay;
        prev[k] = pos[k];
        prev[k + 1] = pos[k + 1];
        prev[k + 2] = pos[k + 2];
        pos[k] += vel[k] * sdt;
        pos[k + 1] += vel[k + 1] * sdt;
        pos[k + 2] += vel[k + 2] * sdt;
      }
      this.solveDistances(this.stretchIds, this.stretchRest, this.params.stretchCompliance, sdt);
      this.solveDistances(this.seamIds, this.seamRest, this.params.seamCompliance, sdt);
      this.solveDistances(this.bendIds, this.bendRest, this.params.bendCompliance, sdt);
      if (body) this.collide(body);
      this.applyWelds();
      const inv = 1 / sdt;
      const vMax2 = this.params.maxSpeed * this.params.maxSpeed;
      for (let k = 0; k < count * 3; k += 3) {
        let vx = (pos[k] - prev[k]) * inv;
        let vy = (pos[k + 1] - prev[k + 1]) * inv;
        let vz = (pos[k + 2] - prev[k + 2]) * inv;
        const v2 = vx * vx + vy * vy + vz * vz;
        if (v2 > vMax2) {
          const sc = Math.sqrt(vMax2 / v2);
          vx *= sc;
          vy *= sc;
          vz *= sc;
        }
        vel[k] = vx;
        vel[k + 1] = vy;
        vel[k + 2] = vz;
      }
    }
  }

  /**
   * Pushes any vertices that start inside the body out to its surface *without* turning that
   * correction into velocity (a deep initial overlap would otherwise launch the cloth).
   */
  private resolveInitialPenetration(body: BodyField) {
    for (let it = 0; it < 4; it++) {
      this.prev.set(this.pos);
      this.collide(body);
      this.solveDistances(this.seamIds, this.seamRest, 0, 1);
    }
    this.prev.set(this.pos);
    this.vel.fill(0);
    this.settledInitial = true;
  }

  /** Single-precision copy of the positions for rendering / transfer. */
  positions32(out?: Float32Array): Float32Array {
    const o = out ?? new Float32Array(this.pos.length);
    o.set(this.pos);
    return o;
  }

  /** Speed (m/s) below which fraction `q` of the vertices move — robust to a few buzzing points. */
  speedQuantile(q: number): number {
    const v = this.vel;
    const s = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) s[i] = Math.hypot(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]);
    s.sort();
    return s[Math.min(this.count - 1, Math.floor(q * this.count))];
  }

  /** Largest vertex speed (m/s) — used to detect that the drape has settled. */
  maxSpeed(): number {
    let m = 0;
    const v = this.vel;
    for (let k = 0; k < v.length; k += 3) {
      const s = v[k] * v[k] + v[k + 1] * v[k + 1] + v[k + 2] * v[k + 2];
      if (s > m) m = s;
    }
    return Math.sqrt(m);
  }

  private solveDistances(ids: Uint32Array, rest: Float64Array, compliance: number, sdt: number) {
    const p = this.pos;
    const alpha = compliance / (sdt * sdt);
    for (let k = 0; k < rest.length; k++) {
      const a = ids[2 * k] * 3;
      const b = ids[2 * k + 1] * 3;
      const dx = p[a] - p[b];
      const dy = p[a + 1] - p[b + 1];
      const dz = p[a + 2] - p[b + 2];
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 1e-9) continue;
      // equal unit masses: w = 1 + 1
      const s = -(len - rest[k]) / (2 + alpha) / len;
      p[a] += dx * s;
      p[a + 1] += dy * s;
      p[a + 2] += dz * s;
      p[b] -= dx * s;
      p[b + 1] -= dy * s;
      p[b + 2] -= dz * s;
    }
  }

  /** Call after moving the body's arm capsules (e.g. lowering the arms during a drape). */
  bodyMoved(body: BodyField) {
    this.prepareCapsules(body);
  }

  private prepareCapsules(body: BodyField) {
    const c = body.capsules;
    const m = c.length / 8;
    const box = new Float32Array(m * 6);
    for (let i = 0; i < m; i++) {
      const o = i * 8;
      const r = Math.max(c[o + 6], c[o + 7]) + this.params.thickness;
      box[i * 6] = Math.min(c[o], c[o + 3]) - r;
      box[i * 6 + 1] = Math.min(c[o + 1], c[o + 4]) - r;
      box[i * 6 + 2] = Math.min(c[o + 2], c[o + 5]) - r;
      box[i * 6 + 3] = Math.max(c[o], c[o + 3]) + r;
      box[i * 6 + 4] = Math.max(c[o + 1], c[o + 4]) + r;
      box[i * 6 + 5] = Math.max(c[o + 2], c[o + 5]) + r;
    }
    this.capsuleBoxes = box;
  }

  private collide(body: BodyField) {
    const { pos, prev, count } = this;
    const { thickness, friction } = this.params;
    const { thetaSteps, ySteps, yMin, yMax, radius, capsules } = body;
    const centers = body.centerZ;
    const centerAt = (y: number) => {
      if (!centers) return 0;
      const fy = Math.min(ySteps - 1.0001, Math.max(0, (y - yMin) / dy));
      const y0 = Math.floor(fy);
      return centers[y0] + (centers[y0 + 1] - centers[y0]) * (fy - y0);
    };
    const dy = (yMax - yMin) / (ySteps - 1);
    const TWO_PI = Math.PI * 2;
    const box = this.capsuleBoxes;
    const capCount = capsules.length / 8;

    const radiusAt = (th: number, y: number) => {
      const fy = Math.min(ySteps - 1.0001, Math.max(0, (y - yMin) / dy));
      const ft = (th / TWO_PI) * thetaSteps;
      const y0 = Math.floor(fy);
      const t0 = Math.floor(ft);
      const wy = fy - y0;
      const wt = ft - t0;
      const ta = ((t0 % thetaSteps) + thetaSteps) % thetaSteps;
      const tb = (ta + 1) % thetaSteps;
      const r00 = radius[y0 * thetaSteps + ta];
      const r01 = radius[y0 * thetaSteps + tb];
      const r10 = radius[(y0 + 1) * thetaSteps + ta];
      const r11 = radius[(y0 + 1) * thetaSteps + tb];
      return (r00 * (1 - wt) + r01 * wt) * (1 - wy) + (r10 * (1 - wt) + r11 * wt) * wy;
    };

    for (let i = 0; i < count; i++) {
      const k = i * 3;
      let x = pos[k];
      let y = pos[k + 1];
      let z = pos[k + 2];
      let nx = 0;
      let ny = 0;
      let nz = 0;
      let hit = false;

      // torso (radius field)
      // A single Newton step undershoots on steep parts of the surface (shoulder tops), letting
      // gravity creep the cloth through; iterate until the point is actually outside.
      for (let it = 0; it < 4 && y > yMin && y < yMax; it++) {
        const c0 = centerAt(y);
        const zr = z - c0;
        const r = Math.sqrt(x * x + zr * zr);
        if (r < 1e-6) break;
        let th = Math.atan2(x, zr);
        if (th < 0) th += TWO_PI;
        const rb = radiusAt(th, y) + thickness;
        if (r >= rb) break;
        const slope = (radiusAt(th, y + dy) - radiusAt(th, y - dy)) / (2 * dy);
        const g2 = 1 + slope * slope;
        const f = r - rb; // < 0 inside
        const ux = x / r;
        const uz = zr / r;
        // Newton projection onto the surface f = 0 along its gradient (radial, -slope)
        x -= (f * ux) / g2;
        z -= (f * uz) / g2;
        y += (f * slope) / g2;
        const gl = Math.sqrt(g2);
        nx = ux / gl;
        ny = -slope / gl;
        nz = uz / gl;
        hit = true;
      }

      // arms (capsule chain) — skipped where the torso already owns the point: near the armpit the
      // mannequin's arm overlaps its torso, and pushing a point both ways would make it jitter
      const ownedByTorso = hit;
      const preX = x;
      const preY = y;
      const preZ = z;
      let armHit = false;
      for (let c = 0; !ownedByTorso && c < capCount; c++) {
        const b6 = c * 6;
        if (x < box[b6] || y < box[b6 + 1] || z < box[b6 + 2] || x > box[b6 + 3] || y > box[b6 + 4] || z > box[b6 + 5]) continue;
        const o = c * 8;
        const ax = capsules[o];
        const ay = capsules[o + 1];
        const az = capsules[o + 2];
        const sx = capsules[o + 3] - ax;
        const sy = capsules[o + 4] - ay;
        const sz = capsules[o + 5] - az;
        const ss = sx * sx + sy * sy + sz * sz;
        let t = ss > 0 ? ((x - ax) * sx + (y - ay) * sy + (z - az) * sz) / ss : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = ax + sx * t;
        const cy = ay + sy * t;
        const cz = az + sz * t;
        const rr = capsules[o + 6] + (capsules[o + 7] - capsules[o + 6]) * t + thickness;
        const ex = x - cx;
        const ey = y - cy;
        const ez = z - cz;
        const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (d < rr && d > 1e-6) {
          const push = (rr - d) / d;
          x += ex * push;
          y += ey * push;
          z += ez * push;
          nx = ex / d;
          ny = ey / d;
          nz = ez / d;
          hit = true;
          armHit = true;
        }
      }
      // In the armpit crevice the arm can push a point into the torso, which pushes it straight
      // back next substep. The torso wins: drop an arm push that ends up inside it.
      if (armHit && y > yMin && y < yMax) {
        const zr = z - centerAt(y);
        let th = Math.atan2(x, zr);
        if (th < 0) th += TWO_PI;
        if (Math.sqrt(x * x + zr * zr) < radiusAt(th, y) + thickness) {
          x = preX;
          y = preY;
          z = preZ;
          hit = false;
        }
      }

      if (hit) {
        // friction: remove part of the tangential motion this substep
        const mx = x - prev[k];
        const my = y - prev[k + 1];
        const mz = z - prev[k + 2];
        const dn = mx * nx + my * ny + mz * nz;
        x -= (mx - dn * nx) * friction;
        y -= (my - dn * ny) * friction;
        z -= (mz - dn * nz) * friction;
        pos[k] = x;
        pos[k + 1] = y;
        pos[k + 2] = z;
      }
    }
  }
}
