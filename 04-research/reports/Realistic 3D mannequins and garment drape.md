# Sew the pattern, then simulate the drape

Professional tools make garments look real by simulating the actual sewn pattern pieces. CLO/Marvelous Designer, Browzwear, Style3D, Tukatech and the open GarmentCode pipeline all wrap flat panels around a body, join paired seam edges, and run a physics solver at 5–20 mm mesh resolution with a ~3 mm collision offset and measured fabric parameters. None of them offsets a shell from the body and adds fake folds, which is what Fashion-Lab does today. Every production web product found ships a garment **draped offline and baked to a mesh**; none runs pattern-to-drape simulation in the shopper's browser ([CLO-SET API](https://style.clo-set.com/docs/closetapi); [Style3D SDK requirements](https://help.style3d.com/simulator/en/3121)). Fashion-Lab is a special case, though. Its garments are T-shirts, which are small and simple, and it already has the pattern pieces and sewing relationships a simulator needs. The browser building blocks also exist under permissive licences: three.js TSL compute, Ten Minute Physics XPBD (MIT), earcut (ISC), three-mesh-bvh (MIT), and the NAVER Anny body model (Apache-2.0/CC0). **Recommendation:** replace the procedural garment with a pattern-sewn XPBD simulation running in the browser at about 1.5–2.5 cm edge length. Run the same solver to equilibrium at finer resolution and save the result as a baked GLB for the showroom. Rebuild the mannequin from Anny and fix the rendering stack in parallel. Keep a server-side bake (upstream NVIDIA Warp, Apache-2.0) as the scale-up path, and do not license a commercial engine, because no self-serve pattern-to-GLB API exists. About 80% of the perceived realism gap can likely be closed in 3–5 months of focused work by one or two engineers. Sub-millimetre wrinkles and full triangle self-collision will stay out of reach in the browser.

> **Reading convention.** Sentences with inline links are sourced facts from the research notes. Text marked *Inference:* is analysis or engineering judgement by the authors of this report or of the notes. All effort estimates are inferences.

## Professional tools follow the same arrange, sew, simulate, refine loop

**Arrangement.** CLO places each 2D panel at an "arrangement point" on a **bounding volume around a body part**. The panel's centre goes on the point and the panel wraps around the volume; patterns longer than the volume, such as cuffs, wrap in a spiral ([CLO: Add Arrangement Point](https://support.clo3d.com/hc/en-us/articles/115000430768-Add-Arrangement-Point)). Auto Sewing depends on this arrangement: collars use neck points, bodies use body points, sleeves use arm points ([CLO: Auto Sewing](https://support.clo3d.com/hc/en-us/articles/360053353574-Auto-Sewing-ver-6-0)).

**Sewing.** A seam is a pair of directed boundary segments, which the user matches by direction notch ([CLO manual](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255)). The open reference implementation, GarmentCode/GarmentCodeData (MIT), works the same way:
- It places panels with a 6D transform taken from a JSON spec: tops at the neck, lower garments at the waist, sleeves rotated to match the arm pose.
- It merges stitched edge pairs into one "box mesh". Merged vertices start midway between their original positions, and the original edge lengths are kept as rest lengths, so the stitches pull closed during simulation.
- It runs the **first frames without gravity** so the seams can close.
- It accepts a drape only once **≤1.5% of vertices move more than 0.4 mm per frame**.

All of these details come from the same paper ([GarmentCodeData, arXiv 2405.17609](https://arxiv.org/html/2405.17609v3)).

**Solvers.** The vendors use different solver families:
- **CLO/MD** expose a CG-based solver with time step and substep controls. Their example is a 0.03 s step split into 10 substeps, giving an effective step of 0.003 s ([CLO: Simulation Properties](https://support.clo3d.com/hc/en-us/articles/30201166554649-Edit-Simulation-Properties)). *Inference:* this points to Baraff–Witkin-style implicit integration ([Baraff & Witkin 1998](https://www.cs.cmu.edu/~baraff/papers/sig98.pdf)). CLO also exposes "buckling ratio" and "buckling stiffness" parameters, which match the damping-free buckling model of founder Ko's 2002 paper ([SIGGRAPH history](https://history.siggraph.org/?p=118450); [CLO FABRIC section](https://support.clo3d.com/hc/en-us/sections/115000714287-FABRIC?page=2)). No source confirms that link.
- **Style3D** publishes its methods: GPU projective dynamics with subspace preconditioning and Chebyshev–Jacobi iteration, intended for its Style3D Physics engine ([Li et al. 2023](https://wanghmin.github.io/Li-2023-SPG/Li-2023-SPG.pdf); [press release](https://www.just-style.com/contractors/apparel-innovation-design-development/style3d/pressreleases/style3d-research-siggraphasia-2023/)).
- **GarmentCodeData** uses **XPBD on NVIDIA Warp**. It targets ~1 cm edges, ~30k-triangle garments and a 47.5k-triangle body, and takes **~30 s per drape on an RTX 3090**. About 72% of drapes pass its quality checks ([arXiv 2405.17609](https://arxiv.org/html/2405.17609v3)).
- No solver documentation was found for Browzwear, Optitex or Tukatech.

**Resolution, collision and fabric.** Realism comes from a few concrete parameters:
- **Mesh resolution.** CLO's "particle distance" defaults to **20 mm for editing and 5 mm for final drapes** ([CLO: Particle Distance](https://support.clo3d.com/hc/en-us/articles/115012227227-Particle-Distance)). Fine wrinkles need sub-millimetre meshes ([Wang 2021](https://wanghmin.github.io/publication/wang-2021-gbs)).
- **Collision offset.** CLO's avatar skin offset defaults to **3 mm** ([CLO: Collision Thickness](https://support.clo3d.com/hc/en-us/articles/115002798068-Adjust-Collision-Thickness)). MD sets **1.5 mm per side** of each pattern, and warns that a low offset combined with a coarse mesh lets the body poke through ([MD: Skin Offset](https://support.marvelousdesigner.com/hc/en-us/articles/47358339835929-Avatar-Skin-Offset-Setting)).
- **Fabric parameters.** Every vendor describes fabric by weight, thickness, warp/weft stretch, bias shear, warp/weft bending and friction. CLO adds buckling and internal damping ([CLO FABRIC section](https://support.clo3d.com/hc/en-us/sections/115000714287-FABRIC?page=2)). Values are measured with cantilever bending and force–extension testers ([CLO Fabric Kit](https://support.clo3d.com/hc/en-us/articles/360041074334-Fabric-Kit-Manual); [Optitex FTU](https://help.optitex.com/1382687/Content/FTU/Fabric_Properties_panel.htm); [Browzwear FAB](https://help.browzwear.com/en/articles/13065916-fabric-analyzer)). Browzwear's open **U3M** format stores both the textures and the raw physical data ([Browzwear: U3M](https://help.browzwear.com/en/articles/13065606-u3m)).

**Fit and strain maps.** CLO's strain map shows stretch as a percentage of rest length, where **100% means no strain**, split into 8 colour bands. Its stress map shows **0–100 kPa** ([CLO fit-map document](https://support.clo3d.com/hc/en-us/article_attachments/360083925513)). The exact formulas are not published. *Inference:* per-triangle principal stretch, computed from the rest (pattern-space, mm) UVs, reproduces the strain map, and Fashion-Lab gets those rest UVs for free from its mm-based patterns.

*Inference:* Fashion-Lab's existing data model (panels in mm plus sewing relationships) already covers about 70% of what this pipeline needs. The missing pieces are a placement transform per panel, seams resampled to matching vertex counts, and fabric parameters.

## Anny is the only commercially clean measurement-driven body

**Anny (NAVER, Nov 2025).** Anny is the strongest base for a measurement-driven mannequin:
- Code is **Apache-2.0** and the MakeHuman-derived assets are **CC0**.
- The base mesh has more than 13k vertices, **564 interpretable blendshapes**, and rigs of 104 or 163 bones, calibrated to WHO population data ([NAVER blog](https://europe.naverlabs.com/blog/anny-a-free-to-use-3d-human-parametric-model-for-all-ages/); [arXiv 2511.03589](https://arxiv.org/html/2511.03589v2)).
- Its optional `smplx` topology is **non-commercial**. Use the `anny` or `makehuman` topologies only ([github.com/naver/anny](https://github.com/naver/anny)).

**Other body models.**
- **SMPL, SMPL-X, STAR and MANO** are free for non-commercial research only ([SMPL FAQ](https://smpl.is.tue.mpg.de/faq.html); [STAR](https://github.com/ahmedosman/STAR)).
- **Meshcapade**, which sold commercial SMPL licences, was **acquired by Epic Games in February 2026** ([80.lv](https://80.lv/articles/ai-motion-capture-startup-meshcapade-now-part-of-epic-games)).
- **SHAPY** can regress body shape from measurements, but it inherits SMPL-X's non-commercial terms ([shapy](https://www.github.com/muelea/shapy)).
- **MakeHuman/MPFB2** core assets and exports are CC0 and can be sold ([MakeHuman licence](https://static.makehumancommunity.org/about/license.html)).

**Avatar platforms.** The 2025–2026 consolidation removed the easy options. **Ready Player Me** shut down on 31 Jan 2026 after Netflix acquired it ([TechCrunch](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/)). Avaturn's SDK costs about $800/month according to aggregators ([Toolradar](https://toolradar.com/tools/avaturn/pricing)). CLO and Browzwear avatars are locked to their own ecosystems: CLO staff say commercial use needs a royalty fee ([CLO community](https://support.clo3d.com/hc/en-us/community/posts/6988135297689-Is-the-avatar-in-clo-commercially-available)), and Browzwear encrypts licensed avatars ([VStitcher 2025.3 notes](https://help.browzwear.com/en/articles/13252016-vstitcher-2025-3-release-notes)).

**Ready-made assets.** Usable shortcuts include:
- a **CC0 glTF prototyping mannequin** with 9.6k triangles ([itch.io](https://burning-barb.itch.io/mannequin));
- a **CC BY 4.0 parametric dress form** with 11.7k triangles ([Sketchfab](https://sketchfab.com/3d-models/mannequin-1900s-m-size-edce03ca9ee8410b8e0485504597389b));
- paid royalty-free dress forms, for example $29.99 on CGTrader ([CGTrader](https://www.cgtrader.com/3d-models/various/various-models/mannequin-dress-form-collection)).

These are fixed meshes that cannot be resized by measurement.

**How the professional editors behave.** CLO and Browzwear let the user set a few measurements and fill in the rest with the most plausible body from scan statistics ([CLO: Adjust Avatar Size](https://support.clo3d.com/hc/en-us/articles/33854094900633-Adjust-Avatar-Size); [Browzwear 3D tape](https://help.browzwear.com/en/articles/13837531-using-the-3d-measuring-tape)).

*Inference:* the web equivalent of that behaviour is:
1. Export Anny offline to a GLB with **10–30 PCA shape morph targets**, instead of all 564 blendshapes (about 88 MB raw).
2. Precompute a matrix that maps morph weights to tape measurements (bust, waist and hip loops; height; shoulder).
3. Solve a ridge regression in JavaScript at runtime. The regularisation term reproduces CLO's "plausible body" fallback for measurements the user leaves unset.

The boutique look comes from styling, not from the body model. Swap the head for a smooth ellipsoid, apply a uniform clearcoat or matte material, and make dress forms by deleting the limbs and capping the body.

## Browser cloth works at T-shirt scale; collision is the real bottleneck

**No ready-made library exists.** No browser library ships garment-grade cloth with sewing, body collision and self-collision. The usable pieces are:
- **three.js `webgpu_compute_cloth`.** A TSL compute example: a Verlet spring system with 961 vertices, about 6 substeps per frame, a sphere collider, and a WebGL2 fallback through `setPBO` ([source](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/webgpu_compute_cloth.html)).
- **Ten Minute Physics (Matthias Müller), tutorials 14 and 15.** **MIT** per the file headers. Plain-JS XPBD cloth with distance and bending constraints. The self-collision demo runs **6,000 particles at 10 substeps** on the CPU using a spatial hash ([15-selfCollision.html](https://github.com/matthias-research/pages/blob/master/tenMinutePhysics/15-selfCollision.html)).
- **jspdown/cloth.** MIT, WebGPU XPBD with graph-coloured Gauss-Seidel. Inactive since 2023 ([GitHub](https://github.com/jspdown/cloth)).
- **JoltPhysics.js.** MIT and active. Soft bodies with dihedral bending and skinning constraints, but no published WASM cloth benchmarks ([JoltPhysics.js](https://github.com/jrouwe/JoltPhysics.js)).
- **Not usable:** Rapier has no cloth ([Orillusion docs](https://www.orillusion.com/en/guide/physics-rapier/Readme.html)). cannon-es is stale ([pmndrs/cannon-es](https://github.com/pmndrs/cannon-es)). nakjun's WebGPU cloth has **no licence file** ([repo](https://github.com/nakjun/Cloth-Simulation-WebGPU)).

**Performance is limited by collision, not the solver.** A 2025 WebGPU study on an RTX 4070 Ti measured:

| Scenario | Result |
|---|---|
| Hanging cloth, no collision | **640k nodes at 60 fps** |
| Collision against a 50k-triangle body (brute force) | **10k nodes at 30 fps** |
| Collision against a 50k-triangle body (brute force) | **3 fps at 65k nodes** |

The study used no BVH ([arXiv 2507.11794](https://arxiv.org/html/2507.11794v1)). three-mesh-bvh (MIT) ships SDF-generation examples, including a WebGPU one ([three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh/tree/master/example)).

*Inference:* a static mannequin suits a baked **64³–128³ SDF 3D texture**. Each particle then costs one texture lookup for collision, which removes the brute-force bottleneck.

*Inference, size budget:* a T-shirt has roughly 1 m² of fabric. That gives about **11k vertices at 1 cm edges, ~5k at 1.5 cm and ~3k at 2 cm**. These are the working budgets:

| Target | Edge length | Vertices | Substeps | Expected rate |
|---|---|---|---|---|
| WebGPU on a mid-range laptop | ~1.5–2 cm | 3–6k | 10–20, one iteration each ("small steps", [Macklin 2019](http://mmacklin.com/smallsteps.pdf)) | 30–60 fps |
| CPU worker / WebGL2 fallback | ~2.5 cm | 1–3k | — | — |
| One-off "settle to equilibrium" for a bake | ~1 cm | ~11k | — | Seconds, not real time |

No laptop-class measurements exist, so benchmark all of these in-house. Full triangle self-collision is too expensive at interactive rates. Müller's particle-hash self-collision is the feasible compromise.

**Pattern-to-simulation recipe.** GarmentCode's pattern-to-box-mesh logic is MIT and can be ported to TypeScript. The browser version needs four steps:
1. Resample each seam pair to matching vertex counts.
2. Triangulate each panel with **earcut** (ISC, active) plus interior Steiner points ([earcut](https://github.com/mapbox/earcut)). cdt2d and poly2tri are abandoned ([cdt2d](https://github.com/mikolalysenko/cdt2d)).
3. Place each panel on cylinders fitted to the torso and arms.
4. Close the seams with zero-rest-length XPBD constraints whose compliance ramps down over time, then simulate until static.

**Licensing trap.** The **NvidiaWarp-GarmentCode fork is non-commercial (NVSCL)**. Upstream **Warp is Apache-2.0** ([fork README](https://raw.githubusercontent.com/maria-korosteleva/NvidiaWarp-GarmentCode/main/README.md); [NVIDIA/warp](https://github.com/NVIDIA/warp)). Re-implement the fork's cloth extensions from the paper or from the MIT Ten Minute Physics code, not from the fork.

## Product-photo realism is mostly lighting, tone mapping and sheen

**Materials.** three.js `MeshPhysicalMaterial` covers the needed fabric looks, and the docs say to always give it an environment map ([three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)):
- **Sheen** (Charlie model, maps to `KHR_materials_sheen`) for jersey, cotton and velvet.
- **Anisotropy** for satin.
- **Thin-walled transmission** for sheer fabrics.

three.js defaults `sheenRoughness` to 1, but glTF defaults it to 0, so always set it explicitly ([KHR_materials_sheen](https://raw.githubusercontent.com/KhronosGroup/glTF/main/extensions/2.0/Khronos/KHR_materials_sheen/README.md)). Gloss mannequins use the clearcoat layer.

**Tone mapping.** Use **Khronos PBR Neutral** (`NeutralToneMapping`). It renders baseColor 1:1 below a highlight threshold, so a white mannequin actually reaches white. ACES and AgX desaturate product colours ([modelviewer.dev tone mapping](https://modelviewer.dev/examples/tone-mapping)). `<model-viewer>` has used Neutral by default since v4, with an evenly lit neutral environment and a soft ground shadow ([modelviewer.dev lighting](https://modelviewer.dev/examples/lightingandenv/)).

**API changes that affect r186.**
- `PCFSoftShadowMap` is deprecated on WebGL and **removed on WebGPURenderer**. Use `PCFShadowMap`, which is now soft ([Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)).
- Rough materials render brighter since r181, and `RoomEnvironment` changed in r183, so re-tune exposure (same source).
- **N8AO is WebGL2-only.** On WebGPU the built-in option is `GTAONode` ([N8AO](https://github.com/N8python/n8ao)).

*Inference:* that last point creates a real constraint. If the cloth solver uses WebGPURenderer and TSL compute, the AO must come from GTAO or a baked map, not N8AO.

**Assets and file-size budgets.** Poly Haven HDRIs and ambientCG fabric textures are CC0 ([Poly Haven](https://polyhaven.com/license); [ambientCG](https://docs.ambientcg.com/license/)). Published file-size targets:

| Source | Target |
|---|---|
| Shopify | GLB ≤4 MB ([Shopify checklist](https://help.shopify.com/partners/resources/creating-3d-models/3d-model-standards-checklist)) |
| Khronos 3D Commerce (draft) | 3 MB ([3DC guidelines](https://github.com/mlimper/3DC-Asset-Creation/blob/main/asset-creation-guidelines/full-version/sec99_PublishingTargets/PublishingTargets.md)) |
| Style3D | ~5 MB with 2K textures for mobile ([Style3D blog](https://www.style3d.com/blog/?p=16782)) |

**How commercial platforms present apparel.** They split rendering into two tiers: real-time viewers for interaction, and offline path tracing for hero stills. Threekit uses V-Ray and CLO-SET runs a render farm ([Chaos](https://www.chaos.com/blog/how-threekit-and-v-ray-app-sdk-are-refashioning-online-shops); [CLO-SET](https://style.clo-set.com/service/features)).

*Inference, starting values (not sourced presets):*

| Material | Settings |
|---|---|
| Jersey | roughness 0.85–1, sheen 0.3–0.6, sheenRoughness 0.5–0.8, tiled knit normal map at real stitch scale |
| Gloss white mannequin | #f2f2f0, roughness 0.4, clearcoat 1, clearcoatRoughness 0.1 |
| Matte black mannequin | #1a1a1a, roughness 0.8 |

Pair them with a studio HDRI through PMREM, one shadow-casting key light, one or two `RectAreaLight` softbox strips, and a contact-shadow floor rendered once.

## Production systems simulate offline and ship a baked mesh

**Where the drape is computed.** Every production web product found ships a pre-simulated mesh:
- The **CLO-SET API** only uploads and converts files that were already simulated in desktop CLO, taking about 10–20 s per file ([CLO-SET API](https://style.clo-set.com/docs/closetapi)).
- Browzwear's Python API and VStitcher-CLI script a licensed desktop install, and access goes through support ([Browzwear API](https://browzwear.com/api); [VStitcher CLI](https://help.browzwear.com/en/articles/13553151-how-to-start-working-with-vstitcher-engine-vs-cli)).
- The **Style3D SDK needs an NVIDIA CUDA GPU** and a gated account ([Style3D](https://help.style3d.com/simulator/en/3121)).
- Tukatech batch-drapes on a "mini render farm" ([SMARTqueue](https://tukatech.com/news/tukatech-unveils-tuka3d-smartqueue)).
- Showrooms such as Obsess, Emersya and Vntana display pre-optimised GLBs ([AWS: Vntana](https://aws.amazon.com/marketplace/pp/prodview-ooio3bidshgy4); [CB Insights](https://www.cbinsights.com/compare/emersya-vs-obsess)).

**No self-serve pattern-to-GLB service exists.** The research found no "POST DXF → GET GLB" API.

**Consumer try-on has moved to 2D images.** Google Vertex AI offers a Virtual Try-On model ([Vertex docs](https://cloud.google.com/vertex-ai/generative-ai/docs/models/imagen/virtual-try-on-preview-08-04?hl=en)). The popular open VTON models (IDM-VTON, OOTDiffusion, CatVTON) are **CC BY-NC-SA** ([IDM-VTON](https://github.com/yisol/IDM-VTON)).

**Baking for the web.** Baked drapes reach three.js as GLB. Cloth animation is converted to morph targets through MDD/shape keys ([Codrops 2025](https://tympanus.net/codrops/2025/08/20/exporting-a-cloth-simulation-from-blender-to-an-interactive-three-js-scene/)).

*Inference:* if every size is draped from the same panel topology, the vertex order stays fixed. One GLB can then carry the base drape plus one morph target per size.

## Recommendation: build the simulator, bake its output, skip the engine licence

### Options ranked

| Rank | Option | Realism ceiling | Effort (inference) | Risk | Verdict |
|---|---|---|---|---|---|
| **1** | **Pattern-sewn XPBD in the browser** (WebGPU TSL, CPU-worker fallback). The same solver runs to equilibrium at ~1 cm and is saved as a baked GLB for the showroom | High for T-shirts: real seams, gravity drape, collar and sleeve behaviour, strain maps from the true pattern. No sub-mm wrinkles | 10–16 engineer-weeks after phases 0–1 | Medium: solver tuning, seam robustness, WebGPU coverage | **Do it.** It matches the app's core value (pattern → fit) and reuses existing pattern and seam data |
| **2** | **Server/offline drape baked to GLB** (upstream Warp, Apache-2.0, or headless Blender cloth) | Highest open option: ~1 cm or finer meshes, ~30 s per drape on an RTX-class GPU ([arXiv 2405.17609](https://arxiv.org/html/2405.17609v3)) | 4–8 weeks extra, plus GPU infrastructure and a job queue | Medium: operations cost, 30–60 s latency, no interactivity | **Add later** for showroom hero assets and size grids. It can share the seam and placement code from option 1 |
| **3** | **Improve the current procedural approach** | Low for the garment: procedural folds cannot respond to the pattern, ease or seams. High for the mannequin and lighting | 2–4 weeks | Low | **Do only the parts that carry over**: rendering, mannequin, materials. Stop investing in procedural folds |
| **4** | **License a commercial engine or API** (Style3D SDK, Browzwear CLI, CLO) | Professional | Enterprise sales cycle; Windows/CUDA workers | High: gated access, pricing unknown, terms may forbid SaaS resale, avatars locked to the vendor | **Not viable** now. DXF-AAMA export already gives users the hand-off to these tools |

Option 1 ranks above option 2 because Fashion-Lab is an authoring tool. The fitting room and pattern preview must react to edits, which a 30–60 s server round trip cannot do. Running the browser solver to convergence also produces showroom-quality bakes with no server at all.

### Implementation plan

Effort assumes one engineer experienced with three.js; all estimates are inferences.

| Phase | Work | Libraries and licences | Effort | Risk |
|---|---|---|---|---|
| **0. Rendering** | `NeutralToneMapping`, sRGB output; PMREM environment from `RoomEnvironment` or a Poly Haven studio HDRI; `PCFShadowMap` key light plus a contact-shadow floor; `MeshPhysicalMaterial` presets for the mannequin (gloss white, matte grey, black) and jersey (sheen plus an ambientCG knit normal map); render on demand; SMAA; AO from GTAONode on WebGPU or N8AO on WebGL | three r186 (MIT), Poly Haven and ambientCG (CC0), N8AO (WebGL only) | 1–2 wk | Low |
| **1. Mannequin** | Offline Python: Anny `anny` topology → PCA to 10–30 shape morphs → GLB (meshopt). Replace the head with an egg ellipsoid; derive a capped dress form plus stand. Store tape-measure vertex loops; fit a ridge-regression solver from measurements to morph weights. Bake a 96³ SDF with three-mesh-bvh. Interim option: the CC0 itch.io mannequin with region scaling | naver/anny (Apache-2.0 code, CC0 assets; **not** the `smplx` topology), three-mesh-bvh (MIT), gltf-transform (MIT) | 2–4 wk | Medium: Python export and measurement calibration |
| **2. Pattern → simulation mesh** | Adopt a GarmentCode-style panel/seam/placement schema. Resample seam pairs to equal counts; triangulate panels with earcut plus a Steiner grid; keep 2D rest UVs in mm. Place panels on cylinders around torso and arms; mark seam pairs | earcut (ISC); GarmentCode (MIT) as reference only | 3–4 wk | Medium: degenerate triangles, sleeve-cap ease |
| **3. XPBD solver** | First port Müller's tutorial 14/15 XPBD (distance, dihedral bending, particle-hash self-collision) to a CPU Web Worker to validate. Then move to TSL compute, following `webgpu_compute_cloth`'s buffer and kernel layout with graph colouring. Add seam constraints with compliance ramp-down; gravity-free sewing frames; SDF collision at a 3 mm offset with position-based friction; the static stop at ≤1.5% of vertices moving more than 0.4 mm; per-triangle strain map (100% = no strain) | Ten Minute Physics (MIT per file), three TSL; optional jspdown/cloth (MIT) for reference | 6–10 wk | **High**: stability, seam closure, WebGPU driver variance |
| **4. Fabric model** | Schema: density, thickness, warp/weft stretch, shear, warp/weft bend, buckling, friction. Map to XPBD compliances; ship 3–5 presets (jersey, rib, poplin, denim); calibrate visually against reference photos; add U3M import later | U3M (open) | 2 wk | Medium |
| **5. Showroom bake** | Run to equilibrium at ~1 cm; export the GLB with meshopt and KTX2, plus morph targets per size (fixed topology); aim for ≤4 MB; cache per design version | gltf-transform (MIT), KTX-Software (Apache-2.0) | 2 wk | Low |
| **6. Optional server bake** | Python worker on upstream Warp running the same mesh and constraints, for hi-res and batch size grids. Avoid the NvidiaWarp-GarmentCode fork | NVIDIA Warp (Apache-2.0) | 4–8 wk | Medium: GPU operations |

### What is realistic in the browser

These are inferences from the sourced budgets above.

**Achievable on a WebGPU-capable mid-range laptop:**
- A T-shirt sewn from its real pattern settles on a measurement-driven mannequin within a few seconds, then responds interactively at about 3–6k vertices.
- It shows correct gravity drape, shoulder and collar fall, sleeve hang, ease differences between sizes, and a credible strain map.
- A one-off ~1 cm "final" settle can be baked for the showroom.

**Not achievable in the browser:**
- CLO-grade 5 mm or sub-mm wrinkle detail.
- Robust triangle-level self-collision for layered garments.
- Animated catwalk cloth at high resolution.

**Fallback devices.** Phones and browsers without WebGPU should get the baked GLB plus a low-resolution (1–3k vertex) worker simulation, or a static bake only.

## Conclusion

The procedural approach fails for a structural reason, not a tuning one. Realistic drape comes from the pattern's geometry interacting with gravity and the body, and Fashion-Lab already owns that geometry while the rest of the web market does not. That inverts the usual industry trade-off. Shopify-style showrooms must bake because they receive meshes from CLO or Browzwear. Fashion-Lab can produce its own drape from its own pattern, so the browser solver serves as both the interactive fitting room and the bake engine for the showroom.

Three uncertainties carry the most weight:
- **Laptop performance.** No laptop-class benchmark of WebGPU cloth with SDF collision exists, so phase 3 should start with a one-week spike that measures 3k, 6k and 11k-vertex T-shirts on target hardware.
- **Anny's measurement accuracy.** It has not been validated against tailoring tape positions.
- **WebGPU and N8AO.** The move to WebGPURenderer rules out N8AO for ambient occlusion.

If the spike misses budget, the fallback order is: CPU worker at coarser resolution, then promoting the server bake (option 2) to the primary path.
