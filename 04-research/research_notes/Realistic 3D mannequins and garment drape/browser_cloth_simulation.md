# Browser Cloth Simulation for Pattern-Sewn Garments (three.js r186, WebGL2/WebGPU) and Offline Drape-and-Bake

Research date: 2026-11-24. Repo metadata (stars, last push, licence) was pulled from the GitHub REST API on that date (`gh api repos/<owner>/<repo>`). "Active" means pushed 2023-2026; "ABANDONED" means no push since before 2023.

## 1. Open-source browser cloth / soft-body options and reported vertex counts / FPS

### Takeaway
No browser library ships garment-grade cloth (sewing, body collision, self-collision) ready to use. The realistic building blocks are: (a) the official three.js `webgpu_compute_cloth` TSL example, a small (961-vertex) Verlet spring demo showing how to run cloth in TSL compute; (b) Matthias Müller's MIT-licensed Ten Minute Physics XPBD cloth and self-collision demos, which are the best reference algorithm to port to TSL or a worker; (c) Jolt Physics WASM soft bodies (MIT, actively maintained, with skinning and bend constraints) as the most capable off-the-shelf WASM engine. Rapier has no cloth, cannon-es and Oimo are stale, and Ammo.js (Bullet) soft bodies work but are old and slow. Published WebGPU numbers: about 640K mass-spring nodes at 60 fps without collision on an RTX 4070 Ti, falling to roughly 4K-10K nodes at 30 fps once collision against a 50K-100K-triangle body is added (brute-force, no BVH).

### Cited Findings
**three.js official examples**
- The three.js `examples/files.json` (dev branch) lists cloth-related examples `webgpu_compute_cloth`, `webgpu_particles_soft` and `physics_ammo_cloth` — [three.js files.json](https://github.com/mrdoob/three.js/blob/dev/examples/files.json). Licence: MIT — [three.js repo](https://github.com/mrdoob/three.js).
- `webgpu_compute_cloth` is "a simple cloth simulation with a verlet system running in compute shaders". It is a spring-mass system, not XPBD. Grid: `clothNumSegmentsX = 30`, `clothNumSegmentsY = 30`, so 31×31 = 961 sim vertices and about 3,660 structural, shear and diagonal springs. `stepsPerSecond = 360`, with the frame delta clamped to 1/60, so about 6 substeps per frame, each running one spring kernel and one vertex kernel via `renderer.compute()`. The only collider is a moving sphere (`sphereRadius = 0.15`). There is no self-collision. Buffers are `instancedArray`, the kernels are `Fn(...)().compute(count)`, and `setPBO(true)` enables the WebGL2 fallback — [webgpu_compute_cloth.html source](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/webgpu_compute_cloth.html).
- A community gist extends that example with shadows and multiple sphere colliders — [bandinopla gist](https://gist.github.com/bandinopla/0ff5e437fb1a6a3dce5d355b93e22b68).
- `physics_ammo_cloth` uses `btSoftBodyHelpers.CreatePatch` with 5 segments per unit (a small patch), `set_viterations(10)`, `set_piterations(10)`, a collision margin of `0.05*3`, an anchor to a rigid arm, and `stepSimulation(deltaTime, 10)` — [physics_ammo_cloth.html source](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/physics_ammo_cloth.html).

**Ten Minute Physics (Matthias Müller), XPBD in plain JS**
- Tutorials 14 ("The secret of cloth simulation"), 15 ("Self-collisions, solving the hardest problem in animation", built on the tutorial 11 spatial hash), 10 and 12 (soft bodies), and 16 ("Simulation on the GPU", a Python/NVIDIA Warp cloth, `16-GPUCloth.py`) — [Ten Minute Physics index](https://matthias-research.github.io/pages/tenMinutePhysics/index.html).
- Licence: the repo has no top-level LICENSE (the GitHub API reports `license=null`). However, `14-cloth.html` and `15-selfCollision.html` each carry an MIT notice in the file header: "Copyright 2022 Matthias Müller - Ten Minute Physics, Permission is hereby granted, free of charge..." — [14-cloth.html](https://github.com/matthias-research/pages/blob/master/tenMinutePhysics/14-cloth.html), [15-selfCollision.html](https://github.com/matthias-research/pages/blob/master/tenMinutePhysics/15-selfCollision.html). The repo was last pushed 2026-10-06 and has 928 stars — [matthias-research/pages](https://github.com/matthias-research/pages).
- Demo parameters from the source: the cloth demo runs `numSubsteps: 15` on an arbitrary triangle mesh with distance and bending constraints. The self-collision demo runs a 30×200 grid (6,000 particles, 12,000 triangles), `spacing = 0.01`, `thickness = 0.01`, `numSubsteps: 10`, and a spatial hash for particle-particle self-collision. It clamps velocity to `maxVelocity = 0.2 * thickness / dt` and has friction support. All of this is single-threaded CPU JS — [15-selfCollision.html](https://github.com/matthias-research/pages/blob/master/tenMinutePhysics/15-selfCollision.html).

**XPBD theory**
- jspdown/cloth implements XPBD plus "small steps" fully on WebGPU, citing Macklin et al. 2016 (XPBD, [PDF](https://matthias-research.github.io/pages/publications/XPBD.pdf)) and Macklin et al. 2019 "Small Steps in Physics Simulation" ([PDF](http://mmacklin.com/smallsteps.pdf)). It uses graph-coloured parallel Gauss-Seidel and has a live demo. MIT licence, 23 stars, last push 2023-05-05 (inactive). The README reports no fps and does not mention self-collision — [jspdown/cloth](https://github.com/jspdown/cloth), [demo](https://jspdown.github.io/cloth/).

**WebGPU research numbers**
- Sung et al. 2025, "Real-Time Cloth Simulation Using WebGPU: Evaluating Limits of High-Resolution Cloth Model" (arXiv 2507.11794, CC BY 4.0), is a mass-spring cloth with Euler integration, tested on an i7-7700 with an RTX 4070 Ti, Chrome 122 and three.js 0.160.1. Results:
  - WebGPU hanging cloth holds 60 fps up to 640K nodes, capped by the 128 MB buffer limit.
  - WebGL managed only 3.58 fps at 65.5K nodes.
  - With collision against Armadillo (25.3K verts / 50.6K tris), it ran 30 fps at 10K cloth nodes and 3.05 fps at 65.5K.
  - Against Dragon (50K verts / 100K tris), it ran 30 fps at 4K nodes and 7.47 fps at 16.3K.
  - Collision uses brute-force triangle-triangle tests (Möller–Trumbore based) with no BVH; BVH is listed as future work. The abstract's "4K–100K nodes in real time" claim is stronger than the body text supports — [arXiv 2507.11794](https://arxiv.org/html/2507.11794v1).
- Code: [nakjun/Cloth-Simulation-WebGPU](https://github.com/nakjun/Cloth-Simulation-WebGPU) has no licence file (API `license=null`, so all rights reserved by default), 26 stars, last push 2025-06-05. Its feature list says the mass-spring system has no self-collision — [awesome.ecosyste.ms entry](https://awesome.ecosyste.ms/projects/github.com%2Fnakjun%2Fcloth-simulation-webgpu).
- A 2025 three.js blog demo uses mass-spring plus Verlet with cubic-barrier contact forces and claims 60 fps, but gives no vertex counts, hardware or repo/licence — [wyhinton blog](https://wyhinton.github.io/2025/10/15/Real-Time-Cloth-Sim-In-Three).

**WASM physics engines**
- Jolt Physics (C++, MIT, 12.4K stars, pushed 2026-11-24) supports soft bodies "to create e.g. a soft ball or a piece of cloth". It has `SoftBodySharedSettings`, a soft-body contact listener and skinning constraints ("can be used e.g. to partially drive cloth with a character animation") — [JoltPhysics Architecture.md](https://github.com/jrouwe/JoltPhysics/blob/master/Docs/Architecture.md), [repo](https://github.com/jrouwe/JoltPhysics). The release notes cite bend constraints (distance and dihedral), LRA constraints, a 10-20% soft-body speedup from constraint grouping, and about 10% faster dihedral bend from an approximate ACos. These are native figures — [Jolt release notes](https://jrouwe.github.io/JoltPhysics/md__docs_2_release_notes.html).
- JoltPhysics.js (emscripten port, MIT, 591 stars, pushed 2026-11-21) includes a soft-body example directory, and its demos include soft body cloth — [JoltPhysics.js](https://github.com/jrouwe/JoltPhysics.js), [demos](https://jrouwe.github.io/JoltPhysics.js). It ships multiple builds, including wasm, asm.js and `wasm-compat-multithread` — [JoltPhysics.js README via search](https://unpkg.com/jolt-physics@1.1.0/README.md). No published WASM cloth benchmarks were found.
- Ammo.js (Bullet port) has 4.6K stars and was last pushed 2026-09-22. GitHub reports its licence as "Other" (Bullet is zlib) — [kripken/ammo.js](https://github.com/kripken/ammo.js). It has soft-body cloth (see the three.js example above).
- Rapier: Apache-2.0, 6.1K stars, active — [dimforge/rapier](https://github.com/dimforge/rapier). It has no cloth or soft-body support. A Needle forum user suggests approximating cloth with joints — [Needle forum](https://forum.needle.tools/t/cloth-simulation-component/1334). Orillusion's docs say its Rapier edition "does not yet support soft bodies", so use Ammo for cloth — [Orillusion docs](https://www.orillusion.com/en/guide/physics-rapier/Readme.html). The old rapier.js repo is archived and has moved into the main repo's `typescript/` folder — [dimforge/rapier.js](https://github.com/dimforge/rapier.js).
- PhysX WASM: [fabmax/physx-js-webidl](https://github.com/fabmax/physx-js-webidl) is MIT, 184 stars and active (2026-10-24). In PhysX 5.4 the PBD particle system needs a CUDA GPU, and particle cloth is deprecated — [PhysX 5.4 Particle System docs](https://nvidia-omniverse.github.io/PhysX/physx/5.4.0/docs/ParticleSystem.html). Omniverse removed particle cloth in favour of XPBD-FEM surface deformables — [Omni Physics deformable migration](https://docs.omniverse.nvidia.com/kit/docs/omni_physics/latest/dev_guide/deformables/deformable_migration.html).
- cannon-es: MIT, 2.1K stars, last push 2024-01-06 (stale) — [pmndrs/cannon-es](https://github.com/pmndrs/cannon-es).
- Oimo.js: MIT, last push 2021-07-08, ABANDONED — [lo-th/Oimo.js](https://github.com/lo-th/Oimo.js). Its author's successor wrapper "phy" (MIT, pushed 2026-07-30) is "Physics for three" — [lo-th/phy](https://github.com/lo-th/phy).
- NVIDIA Warp: Apache-2.0 (relicensed from the earlier NVSCL), 7.3K stars, active — [NVIDIA/warp](https://github.com/NVIDIA/warp). This is a Python/CUDA library, not a browser one. Ten Minute Physics tutorial 16 is a Warp cloth example — [Ten Minute Physics](https://matthias-research.github.io/pages/tenMinutePhysics/index.html).

### Inferences
- For a TSL port, the most direct route is to take the structure of `webgpu_compute_cloth` (instancedArray buffers, per-substep kernels) and swap Verlet springs for Müller's XPBD distance and bending constraints. Use graph colouring or Jacobi averaging for parallelism (the jspdown approach), and add a body collider.
- Jolt WASM is the strongest "library" choice if a CPU/WASM path with skinning-driven cloth is acceptable. It gives no GPU acceleration, and garment-scale (about 10K+ vertex) performance in WASM must be measured in-house.
- The mass-spring numbers in Sung et al. are an upper bound. Body collision, not the solver, is the bottleneck: brute-force tri-tri collapses at 10K nodes, so a BVH/SDF or proxy approach is mandatory (see section 3).

### Gaps
- The search found no source for which three.js release introduced `webgpu_compute_cloth`, and no measured FPS for it. It is present on the dev branch in 2026.
- No published WASM benchmarks for JoltPhysics.js or Ammo.js cloth at garment resolutions.
- jspdown/cloth's fps and self-collision support were not documented.
- No "wgpu cloth" Rust-to-WASM WebGPU garment project with published numbers was found within this research budget.

## 2. Pattern-to-3D garment sewing in open source

### Takeaway
GarmentCode (MIT) plus its Warp fork is the most complete open pipeline: 2D pattern, then a "box mesh" with merged stitched vertices at about 1 cm edges (about 30K triangles), then XPBD drape on a body. The drape takes about 30 s per garment on an RTX 3090 and needs CUDA, so it is a server-side baking option, not a browser one. The Warp-GarmentCode fork still states a non-commercial NVSCL licence, which is a legal risk for commercial use. In the browser, the pipeline has to be assembled by hand: triangulation via earcut (active, ISC) or cdt2d/poly2tri (MIT/BSD-ish, ABANDONED), then panel placement around the body, then zero-rest-length sewing constraints between seam vertex pairs in an XPBD solver.

### Cited Findings
- GarmentCode, "A modular programming framework for designing parametric sewing patterns": MIT, 510 stars, last push 2025-06-29 — [maria-korosteleva/GarmentCode](https://github.com/maria-korosteleva/GarmentCode).
- The GarmentCodeData paper says:
  - The simulator is Warp's GPU XPBD, extended with self-collision prevention (point-triangle and edge-edge), initial-collision resolution and attachment constraints.
  - The pattern becomes a single box mesh by merging stitched vertices, with a target edge length of about 1 cm. Garments average about 30K triangles and the body is 47.5K triangles.
  - Body collision uses ray/edge-intersection checks plus a body-cloth constraint that pulls inside vertices to the nearest surface, with segmentation-based filters.
  - Each drape takes about 30 s on an RTX 3090. A 5,000-drape batch takes about 44 h. Each run is capped at 5 min / 2,400 frames, and about 72% of samples succeed overall.

  Source: [arXiv 2405.17609](https://arxiv.org/html/2405.17609v3).
- Simulator config limits: 600 s max sim time, 2,400 frames, a 0.03 static-equilibrium threshold and 1.5% allowed non-static vertices. There is a Warp backend (fast/batch) and a Maya+Qualoth backend (higher quality, commercial) — [DeepWiki GarmentCode simulation systems](https://deepwiki.com/maria-korosteleva/GarmentCode/4-simulation-systems).
- NvidiaWarp-GarmentCode adds self-collisions (after Cincotti and Lewin), equality and inequality attachment (e.g. a skirt at the waist), body-part drag, body-model push-out and `mesh_query_edge()`. Licence: NVSCL, and the README says "the license currently allows only non-commercial use of this code". It notes later Warp revisions allow commercial use and that the fork "follows NVIDIA's licensing decision". 80 stars, last push 2024-09-02 — [NvidiaWarp-GarmentCode README](https://raw.githubusercontent.com/maria-korosteleva/NvidiaWarp-GarmentCode/main/README.md), [repo](https://github.com/maria-korosteleva/NvidiaWarp-GarmentCode). Upstream Warp is now Apache-2.0 — [NVIDIA/warp](https://github.com/NVIDIA/warp).
- Triangulation libraries:
  - earcut: ISC, 2.6K stars, active (2026-10-23), "The fastest and smallest JavaScript polygon triangulation library" — [mapbox/earcut](https://github.com/mapbox/earcut).
  - cdt2d: MIT, last push 2019, ABANDONED — [mikolalysenko/cdt2d](https://github.com/mikolalysenko/cdt2d).
  - poly2tri.js: constrained Delaunay, licence reported as "Other" (BSD-3 style), last push 2018, ABANDONED — [r3mi/poly2tri.js](https://github.com/r3mi/poly2tri.js).
- Blender sewing:
  - The Blender cloth solver has tension, compression, shear and bending springs — [Blender manual: Cloth](https://docs.blender.org/manual/en/5.2/physics/cloth/introduction.html).
  - Sewing springs work via loose edges with a "Use Sewing Springs" toggle and a shrink vertex group — [Blender dev T31269](https://developer.blender.org/T31269).
  - The "Seams to Sewing Pattern" add-on has Sewing / Max Sewing Force settings and exports SVG patterns — [thomaskole.nl/s2s](https://thomaskole.nl/s2s/).
  - Garment Studio (Beta) is a paid add-on for drafting, sewing and draping on an avatar. It exports the drape as a mesh, with no animated cache export yet — [Superhive Garment Studio](https://superhivemarket.com/products/garment-studio).
- The search found no maintained open "web-clothes-simulation"/"Fashion-sim" JS repo with sewing plus body collision. A three.js forum thread on clothing a mannequin used Cannon.js and asked for help — [discourse thread](https://discourse.threejs.org/t/help-needed-combining-glb-models-and-physics-simulation-for-clothing-on-a-mannequin/69932).

### Inferences
- Browser port recipe:
  1. Triangulate each panel with earcut, after resampling the boundary so seam edges share matched vertex counts, plus interior Steiner points for even triangles (earcut alone produces slivers; CDT with refinement gives better cloth meshes).
  2. Place panels on cylinders or boxes around body segments, as GarmentCode does with its body-part placement.
  3. Either add XPBD sewing constraints (rest length 0, compliance ramping down over time) or merge stitched vertices after the seams close.
  4. Simulate with XPBD and body collision until static.

  GarmentCode's Python pattern-to-box-mesh logic is MIT and portable to TS. The Warp kernels are the licence-sensitive part. Reimplementing from the XPBD papers or the MIT Ten Minute Physics code avoids NVSCL.
- At about 1 cm edges, a full dress is about 15K vertices (30K triangles). That is at the edge of browser feasibility with body collision (section 5). A 2-3 cm edge length (about 2-5K vertices) is more realistic for interactive draping.

### Gaps
- No measured portability of pygarment's mesh generation to JS/WASM.
- Licence of the GarmentCode body models (in GarmentMeasurements/SMPL) not confirmed. SMPL itself is typically non-commercial, which needs checking.
- No headless bpy sewing-drape script with published timings was found.

## 3. Collision against an avatar (SDF, capsules, BVH), thickness, friction, self-collision

### Takeaway
For browser garments, use a precomputed signed distance field of the mannequin, either a 3D texture sampled in TSL compute or CPU trilinear lookup. Alternatively, use three-mesh-bvh closest-point queries on the CPU, or capsule/sphere proxies for limbs. Then project particles out by a thickness margin with simple position-based friction. Self-collision in the browser is feasible with Müller's spatial-hash particle method at a few thousand vertices. Triangle-level self-collision is the expensive part.

### Cited Findings
- three-mesh-bvh (MIT, 3.6K stars, pushed 2026-11-24) ships examples `sdfGeneration`, `webgpu_sdfGeneration`, `distancecast` and `physics` — [three-mesh-bvh examples dir](https://github.com/gkjohnson/three-mesh-bvh/tree/master/example), [repo](https://github.com/gkjohnson/three-mesh-bvh).
- Brute-force triangle-triangle cloth-body collision in WebGPU collapses beyond about 10K cloth nodes against a 50K-triangle body (30 fps at 10K, 3 fps at 65.5K). The authors list BVH culling as future work — [arXiv 2507.11794](https://arxiv.org/html/2507.11794v1).
- Müller's self-collision: a spatial hash grid with cell size = particle spacing, particle-particle separation to `thickness`, velocity clamped to `0.2*thickness/dt`, 10 substeps, at 6,000 particles in CPU JS — [15-selfCollision.html](https://github.com/matthias-research/pages/blob/master/tenMinutePhysics/15-selfCollision.html), [tutorial 15](https://matthias-research.github.io/pages/tenMinutePhysics/index.html).
- Velvet (a CUDA XPBD engine) notes that particle collision is an easy way to implement cloth self-collision in PBD — [Velvet README](https://github.com/vitalight/Velvet/blob/master/README.md).
- GarmentCode handles body collision with nearest-surface pull for inside vertices plus body-part segmentation filters. Self-collision uses point-triangle and edge-edge tests — [arXiv 2405.17609](https://arxiv.org/html/2405.17609v3).
- Jolt soft bodies collide with rigid shapes through its broad phase and a soft-body contact listener — [Jolt Architecture.md](https://github.com/jrouwe/JoltPhysics/blob/master/Docs/Architecture.md).
- A forum user reports cloth passing straight through a complex GLB triangle-mesh collider (Ammo/Bullet), a common failure mode — [discourse: Cloth collision with complex meshes](https://discourse.threejs.org/t/cloth-collision-with-complex-meshes/21213).
- The Ammo cloth example sets the soft-body collision margin to 0.15, three times the 0.05 rigid margin — [physics_ammo_cloth.html](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/physics_ammo_cloth.html).

### Inferences
- A static mannequin makes the SDF approach ideal. Bake it once, either offline or with three-mesh-bvh's (WebGPU) SDF generator. A 64³-128³ R16F/R32F 3D texture can then be sampled per particle in TSL at O(1) cost, and the gradient gives the push-out normal.
- Use capsules for arms and legs when posing or animating, since SDF textures do not deform with skinning.
- A collision thickness of about 2-5 mm plus a friction coefficient applied in the position-based way (scale the tangential displacement) is the usual XPBD approach. These are typical values, not measured ones.
- Full triangle self-collision is likely too costly for interactive browser use beyond a few thousand vertices. Particle-hash self-collision (with thickness set to edge length) is the feasible compromise.

### Gaps
- No published benchmark of three-mesh-bvh `closestPointToPoint` throughput for per-frame cloth collision.
- No browser source gave measured friction or thickness values for garment fabrics.

## 4. Offline drape then bake (Blender headless, GarmentCode/Warp server, GLB compression, morph targets, VAT)

### Takeaway
Server-side draping is proven and fairly cheap: GarmentCode/Warp drapes in about 30 s per garment on one RTX 3090. The output (OBJ/mesh) can be exported to GLB with Draco/meshopt. Multiple sizes or poses are best delivered as glTF morph targets (shape keys), or as vertex-animation textures for long sequences. Blender can do the sewing drape, but the search found no published headless benchmarks.

### Cited Findings
- GarmentCode/Warp drapes in about 30 s per sample on an RTX 3090. A 5,000-drape batch takes about 44 h plus about 2 h of renders/processing, with about 72% success. Pattern generation takes about 7 h per 5,000 designs on one EPYC core — [arXiv 2405.17609](https://arxiv.org/html/2405.17609v3).
- Blender to three.js: bake the cloth sim, export MDD, re-import it as shape keys, then export a GLB with shape keys and animation. The result loads with GLTFLoader — [Codrops 2025](https://tympanus.net/codrops/2025/08/20/exporting-a-cloth-simulation-from-blender-to-an-interactive-three-js-scene/).
- glTF has no raw vertex-cache animation, so cloth animation must be baked to morph targets, typically via MDD — [three.js forum](https://discourse.threejs.org/t/vertex-animation-not-playing-correctly-in-three-js/13309).
- On WebGL2, three.js stores morph targets in float textures, which allows many targets. Without WebGL2 it falls back to a few attribute-based targets, and morph-heavy GLBs have failed on some mobile devices — [three.js forum: glTF morph limits](https://discourse.threejs.org/t/gltf-morph-animation-retention-limits/41762).
- The Blender VAT add-on bakes cloth-modifier animation to position and normal textures, with "Wrap and crop" packing. It warns that Blender's Z-up needs remapping for three.js and that PNG needs normalised positions — [Blender Extensions VAT](https://extensions.blender.org/add-ons/vat/).
- Warp is now Apache-2.0, so a server drape service built on upstream Warp (not the NVSCL fork) can be commercial — [NVIDIA/warp](https://github.com/NVIDIA/warp); fork caveat in [NvidiaWarp-GarmentCode README](https://raw.githubusercontent.com/maria-korosteleva/NvidiaWarp-GarmentCode/main/README.md).

### Inferences
- For S/M/L/XL sizes, one option is to drape each size on the matching body (or one garment on graded bodies) with the same panel topology, so the vertex count and order stay fixed. Then export one GLB with the base drape plus N morph targets, which are only position deltas and compress well with meshopt.
- Static drapes do not need VAT. VAT suits long animated catwalk loops.
- A 30 s GPU drape implies roughly cents per garment on a rented GPU. Latency is about 30-60 s per request, so pre-bake common sizes and fabrics and run the server only for custom patterns.
- Hybrid approach: ship the baked drape as the initial state and run a short (1-2 s) browser XPBD "settle" for interactive tweaks (fabric stiffness, small fit edits). This avoids simulating from flat panels in the browser.

### Gaps
- No published headless bpy cloth-drape timings or GPU cloud cost quotes were found.
- No source was found on meshopt or Draco compression ratios for morph-target garment GLBs. Draco is generally reported to handle morph targets less well than meshopt (EXT_meshopt_compression), but this was not verified in this research.

## 5. Typical browser budgets (vertices, iterations/substeps, frame time; Worker vs WebGPU)

### Takeaway
Reported working points:
- CPU JS XPBD: about 6K particles with 10 substeps plus self-collision (Ten Minute Physics) and 15 substeps for plain cloth.
- three.js TSL demo: 961 vertices at about 6 substeps per frame.
- WebGPU mass-spring: 640K nodes with no collision (RTX 4070 Ti), but only about 4-10K nodes at 30 fps once body collision is brute-forced.

For mid-range laptops, plan on about 3-10K cloth vertices at 10-20 XPBD substeps per frame on WebGPU (SDF collision), or about 2-5K on a CPU Worker/WASM. These are inferences; no laptop-class measurements were found.

### Cited Findings
- WebGPU: 640K nodes at 60 fps hanging cloth (RTX 4070 Ti, memory-limited). With collision: 10K nodes at 30 fps against a 50K-triangle body and 4K nodes at 30 fps against a 100K-triangle body. WebGL: 3.58 fps at 65.5K nodes — [arXiv 2507.11794](https://arxiv.org/html/2507.11794v1).
- Ten Minute Physics self-collision demo: 6,000 vertices / 12,000 triangles, 10 substeps, CPU JS, real time in the demo. No fps figure is published — [15-selfCollision.html](https://github.com/matthias-research/pages/blob/master/tenMinutePhysics/15-selfCollision.html).
- three.js `webgpu_compute_cloth`: 961 vertices, 360 steps/s (about 6 per 60 Hz frame), 2 compute dispatches per step — [example source](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/webgpu_compute_cloth.html).
- Ammo cloth example: 10 velocity and 10 position iterations, up to 10 substeps per frame — [physics_ammo_cloth.html](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/physics_ammo_cloth.html).
- JoltPhysics.js offers a `wasm-compat-multithread` build (SharedArrayBuffer, which needs COOP/COEP headers) — [JoltPhysics.js README](https://unpkg.com/jolt-physics@1.1.0/README.md).
- "Small Steps" (Macklin 2019) argues for many substeps with one iteration each over many iterations per frame — cited by [jspdown/cloth](https://github.com/jspdown/cloth); paper [PDF](http://mmacklin.com/smallsteps.pdf).

### Inferences
- WebGPU compute keeps positions on the GPU for rendering with no readback, which three.js TSL supports by reading `instancedArray` buffers in the vertex stage. That is the main win over a Worker, which must copy positions back each frame (transferable or SharedArrayBuffer).
- On integrated or mid-range laptop GPUs, expect roughly 5-10× less throughput than an RTX 4070 Ti. Garment-scale (about 5K-15K vertex) interactive drape with SDF body collision should be feasible at 30-60 fps, while full triangle self-collision likely is not.
- Keep a WebGL2 fallback (TSL `setPBO`, or a CPU Worker) for browsers without WebGPU, at a much lower vertex budget (about 1-3K).
- Recommended architecture for this project:
  1. Precomputed mannequin SDF (3D texture).
  2. XPBD distance, bending and sewing constraints in TSL compute, with graph colouring.
  3. 10-20 substeps, 1 iteration each.
  4. Particle-hash self-collision only where needed.
  5. Server-baked drape as the initial state, with morph targets for sizes.

### Gaps
- No measured fps for any browser cloth on mid-range laptop or integrated GPUs was found.
- No published comparison of Web Worker vs WebGPU cloth at equal vertex counts was found.
