# Professional 2D-pattern → 3D-drape pipelines (CLO3D / Marvelous Designer, Browzwear, Optitex, Style3D, Tukatech, academic equivalents)

Research date: 2026-11-24. About 17 search/fetch calls. Vendor docs are mostly undated help-centre pages that are still live; anything from before 2023 is flagged **[historical]**. Some canonical algorithm papers were cited from prior knowledge rather than fetched in this session. They are marked **[canonical, not fetched]**, and the writer should treat their URLs as standard references rather than findings verified in this session.

---

## Q1. What is the step-by-step workflow (arrange → sew → simulate → refine), and what data structures do these tools use?

### Takeaway
The professional tools broadly agree on the same steps. (1) Place each flat 2D panel as a curved sheet around a "bounding volume" (a cylinder or wrap surface around a body part), at a named "arrangement point". (2) Define seams as pairs of directed boundary segments, matched by notches or direction. (3) Simulate with sewing constraints that pull the paired edges together, sometimes with gravity off at first. (4) Refine by changing particle distance, fabric, thickness and offsets, then read the strain/stress maps. GarmentCode/GarmentCodeData is an open MIT-licensed reference implementation of the same pipeline: JSON pattern spec, 6D panel placement, stitched "box mesh", then XPBD drape.

### Cited Findings
**Arrangement (CLO / Marvelous Designer)**
- CLO creates arrangement points from the **bounding volume surrounding the avatar** and places them along the volume's curves. Each point belongs to a specific bounding volume, and a point with no volume is invisible. — [CLO: Add Arrangement Point](https://support.clo3d.com/hc/en-us/articles/115000430768-Add-Arrangement-Point)
- When a user clicks an arrangement point, the **pattern's centre is placed there and the pattern wraps around the bounding volume**. Patterns longer than the volume, such as cuffs, wrap in a spiral; the "Flip Wrap Direction" option fixes this. — [CLO: Add Arrangement Point](https://support.clo3d.com/hc/en-us/articles/115000430768-Add-Arrangement-Point)
- A US patent describes placing clothing patterns at arrangement points on **bounding volumes defined per body part**. The search result did not name CLO; the patent was not opened. — [US 11094115](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11094115); [US 11734887](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11734887)
- **Auto Sewing** depends on the arrangement data: collar and band panels use neck points, bodies use body points, and sleeves use arm points. It works only with CLO's own (default) bounding volumes. Darts and pleats can be sewn without arranging, but pleats need internal lines with a fold direction. — [CLO: Auto Sewing ver 6.0](https://support.clo3d.com/hc/en-us/articles/360053353574-Auto-Sewing-ver-6-0)
- Marvelous Designer's Auto Sewing works only with default bounding volumes; custom volumes and points do not work. The sewing line must be split by segment points. — [Marvelous Designer support](https://support.marvelousdesigner.com/hc/en-us/articles/47358149073305)

**Sewing data structure**
- CLO "Segment Sewing" joins **two boundary segments**. Hovering shows a preview, a click starts the line, and the user then matches the other segment's direction notch before clicking to finish. Each seam is therefore a pair of directed segments: (panelA, edge range, direction) ↔ (panelB, edge range, direction). — [CLO manual (SlideShare mirror)](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255); [CLO support article](https://support.clo3d.com/hc/en-us/articles/115001999287)

**Academic reference pipeline: GarmentCode / GarmentCodeData (Korosteleva et al.)**
- The panels are merged into **one connected "box mesh"** by merging the vertices of stitched edge pairs. The merged vertices are placed **midway between their original positions**, and the original edge lengths are kept as rest lengths so the stitch edges shorten during simulation. — [GarmentCodeData, arXiv 2405.17609](https://arxiv.org/html/2405.17609v3)
- The **first few frames run without gravity** so the seams can close. — [GarmentCodeData](https://arxiv.org/html/2405.17609v3)
- Panels are placed with a **6D placement (rotation + translation) taken from the JSON pattern spec**:
  - tops at neck level;
  - lower garments and waistbands at waist level;
  - sleeves rotated to match the arm pose;
  - the remaining panels positioned relative to their stitch partners, to reduce collisions between panels. — [GarmentCodeData](https://arxiv.org/html/2405.17609v3)
- **Temporary attachment constraints** are released after a fixed number of frames:
  - half-space constraints pull lower garments to the waist and strapless tops to underarm level;
  - collar vertices are pulled toward the neck, to half the neck width from the head centre. — [GarmentCodeData](https://arxiv.org/html/2405.17609v3)
- Draped results are rejected if they do not reach static equilibrium or have too many cloth–body or self-collision edges. About **72%** of designs pass. — [GarmentCodeData](https://arxiv.org/html/2405.17609v3)

### Inferences
- A web app needs at least these data structures:
  - `Panel` {2D outline polyline with segment vertices, internal lines, grain direction, fabric id, 3D placement transform or arrangement point};
  - `Seam` {panelA, segA [start, end], panelB, segB [start, end], reversed flag};
  - `ArrangementPoint` {bodyVolumeId, u/v on the volume, normal}.

  This is effectively GarmentCode's JSON (panels + stitches + placement), which is MIT-licensed and could be adopted as an interchange format.
- Bounding volumes can be approximated with capsules or cylinders fitted to avatar segments (torso, arms, legs, neck). To place a panel, wrap its 2D coordinates onto the cylinder (x → arc length, y → height), offset outward by a margin.
- There are two ways to implement seams:
  - (a) **sewing springs/constraints**: zero-rest-length springs between sampled point pairs on the two segments, as in CLO and MD;
  - (b) **vertex merging**: build a box mesh as GarmentCode does.

  Option (b) is simpler for XPBD and avoids gaps, but it needs both segments resampled to the same number of vertices, which means length matching. Option (a) handles seams of unequal length, such as ease and gathering.

### Gaps
- No public document describes CLO's internal seam representation: how unequal lengths, gathering ratios or the spacing of sewing springs are handled.
- No equivalent arrangement-point documentation was retrieved for **Browzwear VStitcher, Optitex 3D, Style3D or Tuka3D**. Style3D's 2026 SIGGRAPH Asia paper "Automatic Sewing Pattern Layout by Graph-based Two-level Semantic Classification" (listed on [Huamin Wang's homepage](https://wanghmin.github.io/)) suggests Style3D automates layout, but the paper was not read.

---

## Q2. Which solver techniques are documented or published, and what makes drape look realistic?

### Takeaway
CLO/MD expose a **CG-based implicit-style solver with time step and substep controls**. Their solver is not otherwise published, though CLO founder Hyeong-Seok Ko's "Stable but Responsive Cloth" (2002) is the likely lineage. Style3D publishes openly: **GPU projective dynamics** with subspace preconditioning and Chebyshev–Jacobi iteration. The open academic stack (GarmentCodeData) uses **XPBD on NVIDIA Warp**. Realism comes from:
- fine resolution (5 mm particle distance for final drapes, down to sub-mm for wrinkle studies);
- a nonlinear bending/buckling model;
- correct collision offsets of a few mm;
- little artificial damping.

### Cited Findings
**CLO / Marvelous Designer settings (documented)**
- **Particle Distance (PD)** is the average spacing of the points that make up a pattern, i.e. the mesh size. It is set in Property Editor → Simulation Properties, with an allowed range of **0.8–700 mm**. Smaller PD means better quality but more polygons and slower simulation. — [CLO: Particle Distance Setting](https://support.clo3d.com/hc/en-us/articles/115000414447-Particle-Distance-Setting); [CLO: Particle Distance](https://support.clo3d.com/hc/en-us/articles/115012227227-Particle-Distance)
- In the Hi/Low-Res properties, **Hi-Res defaults to PD 5 mm and Low-Res to 20 mm**. CLO recommends editing at PD 20 and finishing at PD 5. PD does not change the fabric's physical properties, only the level of drape detail. — [CLO community: 6 Things to Know About Particle Distance](https://support.clo3d.com/hc/ko/community/posts/360002664467-6-Things-to-Know-About-Particle-Distance); [CLO: Particle Distance](https://support.clo3d.com/hc/en-us/articles/115012227227-Particle-Distance)
- **Simulation Properties** (CLO):
  - presets: the **Normal, Fitting and GPU** presets are the ones mainly used;
  - time step: smaller is more refined but slower;
  - substeps ("Number of Simulation"): each time step is split into substeps. CLO's example is **time step 0.03 with 10 substeps → an actual step of 0.003 s**;
  - CG solver: stops either after a **fixed iteration count** (faster) or when the **residual drops below a threshold** (more accurate);
  - self-collision iteration count: CLO recommends keeping the defaults. — [CLO: Edit Simulation Properties](https://support.clo3d.com/hc/en-us/articles/30201166554649-Edit-Simulation-Properties) (page returned 403 to fetch; contents taken from the search snippet)
- The "CG" terminology implies CLO solves a linear system each step. That is the Baraff–Witkin-style implicit (or semi-implicit) integration family, not PBD. This is an inference from the setting names.

**CLO lineage [historical]**
- **Choi & Ko 2002, "Stable but Responsive Cloth"** (ACM TOG / SIGGRAPH):
  - semi-implicit, particle-based;
  - argues that **buckling is a structural instability that implicit integration alone cannot overcome**, and uses an "immediate buckling model" for the post-buckling response **without fictitious damping**;
  - a related USPTO patent by the same authors covers an immediate buckling model plus hysteresis. — [SIGGRAPH history](https://history.siggraph.org/?p=118450); [US Patent 7512528](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7512528)
- No source found explicitly states that CLO/MD uses this method. However, CLO exposes "Buckling Ratio" and "Buckling Stiffness" as fabric parameters (see Q4), which matches this model. — [CLO FABRIC section](https://support.clo3d.com/hc/en-us/sections/115000714287-FABRIC?page=2)

**Style3D Research (published solvers)**
- Huamin Wang is **Chief Scientist at Style3D Research**. — [wanghmin.github.io](https://wanghmin.github.io/)
- **"Subspace-Preconditioned GPU Projective Dynamics with Contact for Cloth Simulation"** (SIGGRAPH Asia 2023) uses subspace BFGS for low-frequency motion and parallel **Chebyshev–Jacobi** relaxation for high-frequency detail. Style3D's press release says it is intended for the **Style3D Physics** engine. — [Li 2023 SPG PDF](https://wanghmin.github.io/Li-2023-SPG/Li-2023-SPG.pdf); [just-style press release](https://www.just-style.com/contractors/apparel-innovation-design-development/style3d/pressreleases/style3d-research-siggraphasia-2023/)
- **"Efficient GPU Cloth Simulation with Non-distance Barriers and Subspace Reuse"** (Lan et al., ACM TOG Dec 2024) is a GPU projective-dynamics framework with barrier-based contact. — [arXiv 2403.19272](https://arxiv.org/html/2403.19272v4)
- **"High-performance CPU Cloth Simulation Using Domain-decomposed Projective Dynamics"** (ACM TOG 2025) also has Wang under a Style3D affiliation. — [search summary via scite](https://scite.ai/authors/huamin-wang-J1K9GD)
- **Wang 2021, "GPU-Based Simulation of Cloth Wrinkles at Submillimeter Levels"** (ACM TOG/SIGGRAPH; Wang was at Ohio State then) [historical]:
  - block-based descent for meshes with millions of vertices;
  - figures compare a **4 mm and a 0.4 mm** resolution to show that fine wrinkles need sub-mm meshes. — [project page](https://wanghmin.github.io/publication/wang-2021-gbs); [PDF](https://wanghmin.github.io/publication/wang-2021-gbs/Wang-2021-GBS.pdf)
- A Wang paper on **Chebyshev semi-iterative acceleration for projective and position-based dynamics** found that Chebyshev + Jacobi works best on GPU. Venue and year were not confirmed in this session. — [search result, Style3D/Wang publication list](https://wanghmin.github.io/)

**Open academic stack**
- **GarmentCodeData** uses **NVIDIA Warp's GPU XPBD** cloth solver, extended with XPBD **self-collision prevention** (point–triangle and edge–edge, citing Lewin and Cincotti).
  - It targets an **average edge length of about 1 cm** (≈ PD 10 mm), with a 47.5k-triangle body and garments averaging about 30k triangles.
  - A drape counts as static when **≤1.5% of vertices move >0.04 cm between frames**. Runs are capped at **2,400 frames / 5 min**, and take about **30 s per drape on an RTX 3090**.
  - Timestep and iteration counts are **not reported** in the paper. — [arXiv 2405.17609](https://arxiv.org/html/2405.17609v3)
- **Codimensional IPC (Li, Kaufman, Jiang, SIGGRAPH 2021)** [historical]:
  - barrier-based, intersection-free contact for shells and rods;
  - **thickness is enforced as a distance offset between mid-surfaces**;
  - includes a strain-limiting barrier for cloth and additive CCD;
  - robust but slow (offline). — [arXiv 2012.04457](https://arxiv.org/abs/2012.04457); [project PDF](https://ipc-sim.github.io/C-IPC/file/paper.pdf)

**Canonical solver families [canonical, not fetched]**
- **Provot 1995**: mass-spring cloth with stretch, shear and bend springs, plus "deformation constraints" (strain limiting at about 10%) to avoid super-elasticity. — [Provot GI'95 PDF](https://www.cs.rpi.edu/~cutler/classes/advancedgraphics/S14/papers/provot_cloth_simulation_96.pdf)
- **Baraff & Witkin 1998, "Large Steps in Cloth Simulation"**: implicit (backward Euler) integration solved with modified **conjugate gradient**, triangle-based stretch/shear conditions in (u, v) warp/weft space, and constraints applied through CG filtering. — [CMU PDF](https://www.cs.cmu.edu/~baraff/papers/sig98.pdf)
- **XPBD (Macklin, Müller, Chentanez 2016)**: compliance-based PBD that gives time-step- and iteration-independent stiffness. — [XPBD PDF](https://matthias-research.github.io/pages/publications/XPBD.pdf)
- **Projective Dynamics (Bouaziz et al. 2014)**: local/global solver with a constant, prefactorised system matrix. — [projectivedynamics.org](https://www.projectivedynamics.org/)

**Browser-capable implementations (open source)**
- **jspdown/cloth**: WebGPU XPBD cloth with a parallel Gauss-Seidel solver over a coloured constraint graph, based on Macklin et al.; live demo available. Licence and garment support not confirmed. — [GitHub](https://github.com/jspdown/cloth)
- **rmn20/webgpu-cloth**: MIT-licensed, method unstated. — [ecosyste.ms entry](https://awesome.ecosyste.ms/projects/github.com%2Frmn20%2Fwebgpu-cloth)
- **nakjun/Cloth-Simulation-WebGPU**: mass-spring cloth in WebGPU compute shaders. — [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fnakjun%2Fcloth-simulation-webgpu)
- **OpenXRLab XRTailor**: Apache-2.0 GPU XPBD cloth (CUDA, not browser). — [gitee](https://gitee.com/OpenXRLab/xrtailor)
- **Velvet**: CUDA XPBD reproducing NVIDIA Flex behaviour. — [GitHub README](https://github.com/vitalight/Velvet/blob/master/README.md)

### Inferences
- **What to build for a web app.** XPBD in WebGPU compute (or WASM + workers as a fallback) is the most practical choice. It is what GarmentCodeData uses, it is unconditionally stable, and browser references exist. Projective dynamics with Chebyshev–Jacobi, as Style3D does, is the "pro-grade" upgrade path and is also GPU-friendly.
- **Practical parameter targets from the sources:**
  - mesh edge 10–20 mm while editing and about 5 mm for final drapes (CLO);
  - substep dt of about 3 ms (CLO's 0.03/10 example);
  - a few gravity-free frames for sewing (GarmentCode);
  - static-equilibrium stop at ≤1.5% of verts moving more than 0.4 mm per frame (GarmentCode).
- **Realism drivers** named across the sources:
  - small particle distance;
  - a buckling-aware bending model, so cloth folds readily under compression instead of resisting like a stiff plate (Choi & Ko; CLO buckling ratio);
  - avoiding fictitious damping;
  - collision offsets of about 3 mm total (Q3);
  - fabric parameters set separately for warp, weft and bias (Q4).

### Gaps
- No official documentation was found for **Browzwear VStitcher's, Optitex's or Tukatech's solver family**.
- CLO's actual default time step and CG iteration counts were not retrievable (403 on the support page).
- No source confirms that CLO/MD use Choi & Ko's method; that link is an inference only.

---

## Q3. Collision handling (avatar offset, thickness, self-collision)

### Takeaway
CLO uses a two-sided offset. The **avatar Skin Offset defaults to 3 mm**, and each pattern has a collision thickness, which a CLO community answer gives as **an additional 2.5 mm on top of the fabric thickness**. Marvelous Designer instead documents **1.5 mm per side (3 mm total)**. Low offsets combined with a large particle distance cause poke-through.

### Cited Findings
- CLO's default avatar **Skin Offset is 3 mm**, "the proper value for creating a garment". CLO advises lowering it for fitted garments or precise fit checks. — [CLO: Adjust Collision Thickness](https://support.clo3d.com/hc/en-us/articles/115002798068-Adjust-Collision-Thickness); [CLO support article](https://support.clo3d.com/hc/en-us/articles/115002227327)
- A CLO community answer gives the default **"Add'l Thickness – Collision" as 2.5 mm** per pattern and suggests 0.1 mm for a tight fit, since 0 can cause problems. A separate CLO thread says fabric thickness adds to it, so a 0.5 mm fabric plus 2.5 mm gives 3.0 mm total. These are community posts, not official specs. — [CLO community: garment hangs loose](https://support.clo3d.com/hc/ko/community/posts/1500000053241-Why-does-my-3d-garment-hang-so-loose-on-my-avatar-despite-me-changing-the-measurements-to-very-tight); [CLO community: Layering on avatar](https://support.clo3d.com/hc/ko/community/posts/360043722794-Layering-on-avatar)
- Marvelous Designer: "By default, the Simulation thickness from the Garment Pattern is set **1.5 mm on each side**, for a total of 3 mm." A Skin Offset that is too low combined with a large particle distance can let the avatar poke through. — [MD: Adjust Collision Thickness](https://support.marvelousdesigner.com/hc/en-us/articles/47358430412441-FABRIC-PHYSICAL-PROPERTIES-Adjust-Collision-Thickness); [MD: Avatar Skin Offset Setting](https://support.marvelousdesigner.com/hc/en-us/articles/47358339835929-Avatar-Skin-Offset-Setting)
- **GarmentCodeData** collision handling:
  - XPBD point–triangle and edge–edge self-collision;
  - a global ray-intersection pass marks edges that already cross faces, and these are excluded from self-collision prevention;
  - intersecting regions are pulled toward the **semantically matched body part**;
  - lower-body garments ignore the arms; mouth and eyeballs are ignored;
  - vertices inside the body are projected to the nearest body surface.
  - In the paper's ablation on 100 samples, the 95th-percentile body collisions fell from 141 to 71.2 and self-collisions from 535 to 346 with the pull constraint. — [arXiv 2405.17609](https://arxiv.org/html/2405.17609v3)
- C-IPC enforces thickness as a guaranteed minimum distance between mid-surfaces, so stacked layers stay intersection-free. — [arXiv 2012.04457](https://arxiv.org/abs/2012.04457)

### Inferences
- **Defaults for a web build:**
  - avatar collision offset of about 3 mm, with a "tight fit" mode of about 1 mm;
  - cloth self-collision thickness of about 1.5 mm per side;
  - always keep the offset ≥ about 0.3–0.5× particle distance to avoid tunnelling. This last point extrapolates the MD warning; it is not a sourced number.
- Body-part labels on the avatar (arms, legs, torso) are worth adding, so that collision can be filtered per garment, as GarmentCode does.

### Gaps
- No official numeric default was found for CLO's self-collision thickness beyond the community answers. Browzwear, Optitex and Style3D offsets were not found.

---

## Q4. Fabric parameter models and measured fabric kits

### Takeaway
All vendors parametrise fabric by **weight/density, thickness, stretch (weft/warp), shear (bias), bending (weft/warp, sometimes bias), friction**. CLO and Style3D add **buckling ratio/stiffness, internal damping**, and nonlinear stretch curves. Each vendor ships a physical tester (CLO Fabric Kit/zFab, Browzwear FAB, Optitex FTU, Style3D tester). The testers use cantilever bending, force–extension stretch curves, a weight scale and a thickness gauge, which map to ISO/DIN-style tests.

### Cited Findings
**CLO**
- CLO's fabric section has separate adjustment pages for **stretch, shear, bending, buckling ratio, buckling stiffness, internal damping and friction**. — [CLO FABRIC section](https://support.clo3d.com/hc/en-us/sections/115000714287-FABRIC?page=2)
- CLO's **buckling ratio** guidance: values near 100% suit easily bent fabrics such as silk and jersey; values near 0% suit less bendable fabrics such as denim and wool. A user comment reports library denim at about 90–95%, which **contradicts** that guidance. — [CLO buckling ratio article + comments](https://support.clo3d.com/hc/en-us/articles/115002797808/comments/360000189448)
- CLO's physical-property guide says lower stretch values mean more elastic fabric, and bending is set separately for weft and warp. — [CLO fabric property guide attachment](https://support.clo3d.com/hc/en-us/article_attachments/360002837947)
- **CLO Fabric Kit** (Emulator mode):
  - weight: three swatches together on the scale;
  - thickness: gauge on a **220 × 30 mm** swatch;
  - bending: cantilever test recording contact distance (A) and length (B) on a ruler;
  - stretch: force vs. extension in **kgf**;
  - CLO claims about **90% accuracy**. — [CLO Fabric Kit Manual](https://support.clo3d.com/hc/en-us/articles/360041074334-Fabric-Kit-Manual)
- **zFab Kit** (2025): cutter, draper and scanner; about 5 min per fabric versus 15 min with the old kit; Enterprise only. **CLOFAB** in CLO-SET is web-based. — [textile-network 14/08/2025](https://textile-network.com/en/Fashion/CAD-CAM/AI-powered-fabric-digitization-system); [CLO zFab Kit](https://zfabkit.clo3d.com/zfab-draper-results); [CLO-SET CLOFAB article](https://style.clo-set.com/ja/resources/article/3de990f60a4142f89d89c71343351c6d)
- A `.zfab` file combines texture/appearance and physical properties; its internal format is undocumented. — [CLO community](https://support.clo3d.com/hc/en-us/community/posts/1500000087262-Trying-to-create-a-latex-material-type)
- Hohenstein lists the standards used: **weight "DIN EN 12172" as given in the search snippet (the fabric-mass standard is normally EN 12127, so this is probably a typo in the source or the snippet), thickness DIN EN ISO 5084, bending by cantilever DIN 53362:2003-10**. It also lists formats: U3M (Browzwear), .vdy (Vidya), .zfab (CLO). — [Hohenstein presentation](https://www.functionalfabricfair.com/content/dam/sitebuilder/rna/functional-fabric-fair/portland/docs/education-on-demand/Digital%20Materials%20for%20Realistic%203D%20Simulation%20Hohenstein.pdf.coredownload.382189857.pdf)

**Browzwear**
- The **Fabric Analyzer (FAB)** measures thickness, stretch and bend, and loads the values into VStitcher/Lotta.
  - Its result plot shows force (Y) against extension (X), with stretch/thickness in blue and short-segment bend-up/bend-down in green/red.
  - Captured data is stored as **U3M**, which Browzwear describes as its open-source format. — [Browzwear Fabric Analyzer help](https://help.browzwear.com/en/articles/13065916-fabric-analyzer); [product page](https://browzwear.com/products/fabric-analyzer); [FAB 2.0 manual](https://help.browzwear.com/en/collections/17211889-fab-2-0-manual)

**Optitex**
- The **Fabric Testing Unit (FTU)** measures weight, thickness, stretch, shear, bend and friction.
  - Units: **bending in dyn·cm** (warp and weft); **stretch and shear in grf/cm**, with shear standing for bias stretch.
  - Friction coefficient range: **0.05 (smooth) to 0.95 (rough)**. — [Optitex Fabric Properties panel](https://help.optitex.com/1382687/Content/FTU/Fabric_Properties_panel.htm); [Optitex Fabric Testing](https://help.optitex.com/1382687/Content/FTU/Fabric_Testing.htm); [Optitex Measure Bending](https://help.optitex.com/1382687/Content/FTU/Measure_Bending.htm)

**Style3D**
- The Physical Property panel covers thickness, weight, bending stiffness and stretch.
  - It offers a **General model** (all fabrics) and a **Nonlinear model** (knits and silk, more accurate with measured data).
  - It references a "Style3D Fabric Physical Property Tester Operation Manual". — [Style3D Studio help: Physical Property](https://help.style3d.com/studio/en/c74f/3365/ce60/664f)
- Style3D marketing claims bending length measured to 0.01 mm, tensile force up to 500 N, and laser sensors for warp, weft and bias. These are unverified vendor claims. — [Style3D blog](https://www.style3d.com/blog/wp-json/wp/v2/posts/3477)

**Tukatech**
- Tukatech describes a "feel factor" calculated from bend and surface friction in the warp, weft and shear directions. No TUKA3D parameter specification was found. — [Tukatech: fabric feel factor](https://tukatech.com/fabric-feel-factor/)

**Validation**
- A study found digital-vs-real prototype deformation differences of **up to 6% (SD 8%)** across tensile, shear, bending, weight and thickness parameters. — [PMC12349057](https://pmc.ncbi.nlm.nih.gov/articles/PMC12349057/)
- Shear and buckling results vary by test system (KES-F, FAST, LUFHES). — [Wang Y, Leeds PhD 2016](https://etheses.whiterose.ac.uk/id/eprint/16070/) [historical]

**GarmentCodeData materials**
- Stretch stiffness is fixed and high; only **bending varies, across three softness levels**. — [arXiv 2405.17609](https://arxiv.org/html/2405.17609v3)

### Inferences
- A minimal web fabric schema could be: `{density g/m², thickness mm, stretchWeft, stretchWarp, shear, bendWeft, bendWarp, bendBias?, bucklingRatio 0–1, bucklingStiffness, friction 0.05–0.95, damping}`. Optional nonlinear stress–strain curves could be added per direction, taken from tester force–extension plots.
- **U3M** (Browzwear's open format) is the most plausible import target for measured fabric data. CLO's .zfab is closed.
- Converting tester units into solver stiffness needs calibration:
  - cantilever bending length c gives flexural rigidity G = W·c³ (the Peirce formula, a canonical textile-testing result not fetched here);
  - force–extension slope gives stretch stiffness.

### Gaps
- No public mapping was found from CLO's 0–100 UI sliders to SI units. The FAB/U3M physical-property schema and Style3D tester procedures were also not retrieved.
- Nothing documents what CLO's "internal damping" does numerically.

---

## Q5. How are strain, stress, fit and pressure maps defined?

### Takeaway
CLO's **Strain Map** reports stretch as a % of rest length, with 100% meaning no strain. The **Stress Map** reports force per unit area in **kPa** on a 0 (blue) to 100 kPa (red) scale. A low-strain/high-stress combination indicates discomfort. The fit map's formula is not publicly documented.

### Cited Findings
- **Stress Map (Alt+6)**: "force per unit area in kPa" applied to the garment, coloured **blue = 0.00 kPa to red = 100 kPa**. — [CLO fit-map document](https://support.clo3d.com/hc/en-us/article_attachments/360083925513)
- **Strain Map (%)**:
  - the range from **100% (no strain)** to a user-defined maximum is split into **8 colour segments**;
  - Global mode uses the same scale for all fabrics;
  - Fabric mode sets the maximum to each fabric's stretch limit, calculated automatically from its physical properties. — [CLO fit-map document](https://support.clo3d.com/hc/en-us/article_attachments/360083925513); [CLO support article](https://support.clo3d.com/hc/en-us/articles/56500755006617)
- CLO's interpretation guidance: low strain (blue/green) combined with high stress (red/orange) means the wearer would be uncomfortable. — [CLO fit-map document](https://support.clo3d.com/hc/en-us/article_attachments/360083925513)
- CLO's Fit Map is shown only as example renders; its computation is not explained. — [CLO fit-map document](https://support.clo3d.com/hc/en-us/article_attachments/360083925513)

### Inferences
- **Strain per triangle.** Compute the deformation gradient F = [x₁−x₀, x₂−x₀]·[u₁−u₀, u₂−u₀]⁻¹ from rest UVs (pattern space, mm) to world positions. Report max(|Fₖ|) along warp and weft, or the principal stretch √(eigmax(FᵀF)), × 100%. Per-edge (current length ÷ rest length) × 100% is a cheaper approximation. This matches CLO's "100% = no strain" convention.
- **Stress (kPa).** Membrane stress = (constitutive force per unit length, N/m) ÷ fabric thickness (m), giving Pa ÷ 1000 = kPa. For a spring/XPBD model, use constraint force λ/dt² divided by (edge rest length × thickness).
- **Pressure on the body (kPa).** Sum the contact or collision-projection forces on each body vertex and divide by that vertex's area (Voronoi or one-third of adjacent triangle area).

  These formulas are derived by the researcher, not taken from vendor documentation.

### Gaps
- No vendor documentation gives exact formulas, including how CLO aggregates strain (principal vs. warp/weft) or how its kPa value is derived. Browzwear, Optitex and Style3D fit-map definitions were not found.
- No published validation of CLO kPa values against physical pressure sensors was found.

---

## Q6. Academic and open-source projects that reproduce pattern→3D sewing (licences, browser suitability)

### Takeaway
**GarmentCode + GarmentCodeData** (MIT code, Warp-based XPBD simulator) is the most complete open pattern→drape pipeline. Its simulator fork carries **NVIDIA licence restrictions** that need checking, while upstream Warp is now Apache-2.0. Other projects (Sewformer, NeuralTailor, DressCode, GarmentDiffusion) are ML pattern *generators* that depend on GarmentCode-style specs and simulators. None run a simulator in the browser as-is, but their JSON specs and OBJ outputs can feed a web XPBD solver.

### Cited Findings
- **GarmentCode** (Korosteleva et al.) is **MIT-licensed**. It contains:
  - **PyGarment**, a pattern DSL with base types Edge, Panel, Component and Interface, plus edge factories;
  - example garment programs, a configurator GUI, data-generation scripts and JSON representation classes;
  - body measurement presets from GarmentMeasurements;
  - legacy Maya + **Qualoth** tooling. — [GitHub: maria-korosteleva/GarmentCode](https://github.com/maria-korosteleva/GarmentCode)
- **NvidiaWarp-GarmentCode** is a fork of Warp v1.0.0-beta.6 with the cloth improvements, used by PyGarment v2.0.0+. Its README states the **NVIDIA Source Code License, non-commercial use only**. One mirror notes that later Warp revisions allow commercial use and that the fork follows NVIDIA's licensing decision. Upstream **NVIDIA Warp is now Apache-2.0**. **Conflict:** the fork's own licence text should be checked before any commercial use. — [fork mirror](https://github-users.yhajoa.workers.dev/maria-korosteleva/NvidiaWarp-GarmentCode); [NVIDIA/warp](https://github.com/NVIDIA/warp); [NVIDIA forum: Warp now Apache 2.0](https://forums.developer.nvidia.com/t/just-released-nvidia-warp-is-now-open-source-under-apache-2-0/333004)
- **GarmentCodeData** dataset: **115,000** data points from 5,000 body shapes plus a neutral body, with 3 materials. The paper is CC BY-SA 4.0. — [arXiv 2405.17609](https://arxiv.org/html/2405.17609v3)
- **Sewformer** (Liu et al., ACM TOG 2023) recovers sewing patterns from images with a two-level Transformer. Code, data and models are at sewformer.github.io (licence unconfirmed). — [Sewformer site](https://sewformer.github.io); [arXiv 2311.04218](https://arxiv.org/pdf/2311.04218)
- **NeuralTailor** (Korosteleva & Lee, 2022) [historical] predicts panels and stitches from point clouds. Code licence not confirmed in this session. — (no URL retrieved; see Gaps)
- **DressCode** (He et al., 2024) uses SewingGPT for text-to-sewing-pattern generation. The paper is **CC BY-NC-ND 4.0**; the code licence is unconfirmed. — [arXiv 2401.16465](https://arxiv.org/html/2401.16465v4); [project](https://IHe-KaiI.github.io/DressCode/)
- **GarmentDiffusion** (2025) is a multimodal diffusion transformer that generates 3D sewing patterns. — [arXiv 2504.21476](https://arxiv.org/html/2504.21476v4)
- **GarmentLab** (2024) is a unified garment simulation and benchmark that builds on these assets. — [arXiv 2411.01200](https://arxiv.org/html/2411.01200v2)
- A Hugging Face Space hosts GarmentCode together with the Warp fork, showing it can be served as a web demo with server-side Python/GPU, not in the browser. — [HF Space qbhf2/GarmentCode](https://huggingface.co/spaces/qbhf2/GarmentCode/blob/main/NvidiaWarp-GarmentCode/docs/index.rst)
- Style3D Research's 2026 papers TailorCoPilot (UIST), DressWild (NeurIPS) and Automatic Sewing Pattern Layout (SIGGRAPH Asia) are listed, but they were not read and no code was found. — [wanghmin.github.io](https://wanghmin.github.io/)

### Inferences
- **Recommended path for a small team:**
  1. adopt the GarmentCode JSON pattern spec (MIT) as the internal pattern model;
  2. port its panel placement and box-mesh stitching logic to TypeScript;
  3. run XPBD in WebGPU, adapting jspdown/cloth or a custom solver, with distance/stretch, dihedral bending, sewing-merge, body-SDF collision with a 3 mm offset, and hashed self-collision;
  4. use GarmentCodeData drapes (CC BY-SA? the data licence needs checking) as offline ground truth to tune parameters.
- Avoid shipping the NvidiaWarp-GarmentCode fork commercially until its licence is clarified. Since upstream Warp is Apache-2.0, re-implementing the cloth extensions from the paper is the cleaner route.

### Gaps
- Code licences for Sewformer, NeuralTailor and DressCode, and the dataset licence for GarmentCodeData, were not verified; their LICENSE files should be checked.
- No open project was found that already does full pattern → sew → drape **in the browser**.
- Blender cloth-sewing workflows (Blender's "sewing springs" option, Apache/GPL tooling) were not researched in this session for lack of budget.
