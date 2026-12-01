# Rendering Realism: Garments and Mannequins in three.js (r186), Product-Photography Style

Scope note: these notes are from about 20 searches and fetches, finished 2026-11-24. Some vendor pages and GitHub pages returned HTTP 503, so a few areas rely on secondary sources. Each section's Gaps list says where that happened.

## 1. Fabric materials (MeshPhysicalMaterial, sheen, anisotropy, transmission, textures, CLO/Browzwear export)

### Takeaway
Use `MeshPhysicalMaterial` with the sheen layer (Charlie sheen, which maps to glTF `KHR_materials_sheen`) for knits, cotton and velvet. Use anisotropy for satin and silk. Use transmission with `thickness: 0` (thin-walled) for sheer fabrics. Always give the material an environment map. Each physical feature adds per-pixel cost, so enable only what a given fabric needs. Free fabric PBR textures from ambientCG and Poly Haven are CC0. The CLO and Browzwear interchange format for fabrics is U3M/U3MA, developed by Vizoo and Browzwear.

### Cited Findings
- **Sheen.** In three.js, `sheen` is "the intensity of the sheen layer, from 0.0 to 1.0" (default 0). `sheenColor` is "the sheen tint" (default black). `sheenRoughness` ranges 0–1 (default 1). — [three.js MeshPhysicalMaterial docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- **KHR_materials_sheen** adds a sheen layer for cloth and velvet-like surfaces on top of glTF metal-roughness:
  - Its distribution and visibility terms follow the "Charlie" sheen of Conty & Kulla (2017).
  - If `sheenColorFactor` is zero, the whole sheen layer is disabled.
  - `sheenRoughnessFactor` defaults to 0, and r = sheenRoughness² is used for perceptual linearity.
  - `sheenColorTexture` is sRGB. The sheen roughness texture uses the alpha channel.
  - The base layer is scaled by `sheen_albedo_scaling` to avoid energy gain.
  - Sheen roughness is independent of material roughness, so a fabric can combine a high base roughness with a low sheen roughness (the spec's "Cushion" figure).
  - The spec's example velvet uses `sheenColorFactor` [0.9, 0.9, 0.9].
  - Source: [KHR_materials_sheen spec](https://raw.githubusercontent.com/KhronosGroup/glTF/main/extensions/2.0/Khronos/KHR_materials_sheen/README.md)
- **Default mismatch.** three.js defaults `sheenRoughness` to 1, but the glTF spec defaults `sheenRoughnessFactor` to 0. Set the value explicitly instead of relying on either default. — [three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html); [KHR_materials_sheen](https://raw.githubusercontent.com/KhronosGroup/glTF/main/extensions/2.0/Khronos/KHR_materials_sheen/README.md)
- **Sample asset.** Khronos publishes a CC0 "SheenCloth" sample fabric model that uses the sheen extension. — [Khronos glTF Assets: SheenCloth](https://github.khronos.org/glTF-Assets/model/SheenCloth)
- **Sheen example.** three.js ships a `webgl_loader_gltf_sheen` example, which forum answers cite as the reference for sheen. A 2021 thread said the earlier sheen implementation was unfinished, and it has since been reworked. — [three.js forum](https://discourse.threejs.org/t/meshphysicalmaterial-s-sheen/31901)
- **Anisotropy (satin, silk, brushed sheen).**
  - `anisotropy` is the strength from 0–1.
  - In `anisotropyMap`, the R and G channels hold the direction in tangent/bitangent space ([-1, 1]) and B holds the strength. The map must use `colorSpace = NoColorSpace`.
  - `anisotropyRotation` is in radians, counter-clockwise from the tangent.
  - Anisotropy needs tangents, either from UVs or exported with the model. That is an inference from the tangent-space definition.
  - Source: [three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- **Transmission (sheer fabrics: chiffon, organza, mesh).**
  - `transmission` ranges 0–1. "When transmission is non-zero, opacity should be set to 1."
  - "If the value [thickness] is 0 the material is thin-walled. Otherwise the material is a volume boundary."
  - `attenuationColor` and `attenuationDistance` tint the light passing through. `ior` ranges 1.0–2.333 (default 1.5).
  - Source: [three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- **specularIntensity** scales specular for non-metals. At 0 the material "is effectively Lambertian", which is useful for very matte cotton or wool. — [three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- **Performance.** "MeshPhysicalMaterial has a higher performance cost, per pixel, than other three.js materials … Most effects are disabled by default, and add cost as they are enabled." Also: "For best results, always specify an environment map when using this material." — [three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- **r181 PBR change.** In r181, indirect specular for PBR materials was improved and energy conservation got better. Rough materials (roughness > 0.5) now render a bit brighter. This matters for matte fabrics, so re-check exposure after upgrading. — [three.js Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- **r187 deprecation.** `iridescenceThicknessRange` is deprecated in r187. — [three.js Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- **Texture licences.**
  - ambientCG assets are CC0 1.0. Commercial use is allowed, and attribution is not required but appreciated. — [ambientCG licence](https://docs.ambientcg.com/license/)
  - Poly Haven assets (HDRIs and textures) are CC0: "You can use our assets for any purpose … You do not need to give credit." — [Poly Haven licence](https://polyhaven.com/license)
- **U3M format.**
  - U3M is an open-source format from Browzwear and Vizoo, established in 2018. It holds physical-property data and texture maps in a single file. — [Browzwear: About U3M](https://browzwear.com/about-u3m)
  - Browzwear can export materials as U3MA (a zipped archive) or as a plain .u3m folder, which gives easier access to the textures. Versions 2020.2.1 and later write U3M v1.1, which added raw physics data (stretch, bend, thickness) from Browzwear's Fabric Analyzer. — [Browzwear help: U3M](https://help.browzwear.com/en/articles/13065606-u3m); [PRWeb: U3M 1.1](https://www.prweb.com/releases/vizoo-announces-the-release-of-u3m-version-1-1-with-fabric-raw-measurement-data-to-support-the-standardization-of-digital-materials-826283487.html)
- **Vizoo xTex** is Vizoo's tool for reading and writing U3M. — [just-style](https://www.just-style.com/news/vizoo-update-to-further-integrate-3d-into-material-process/)
- **CLO.** CLO's native fabric format is .zfab, which holds physics and textures (from a user forum, not official). A CLO + Vizoo plug-in announced in 2026 brings U3M/xTex materials into CLO. — [CLO support forum](https://support.clo3d.com/hc/en-us/community/posts/1500000030541-U3M-integration); [CLO Newsroom](https://clo3d.com/en/resources/notices/1361)

### Inferences
- **Recipe: cotton or jersey knit.**
  - `MeshPhysicalMaterial`: `roughness` 0.8–1.0, `sheen` 0.3–0.6, `sheenRoughness` 0.5–0.8, `sheenColor` a slightly lighter tint of the base colour.
  - A tiled knit normal map at `normalScale` 0.3–1.0, with `wrapS`/`wrapT` = RepeatWrapping and repeat sized to the real stitch scale, plus `anisotropy` (texture filtering) at max to avoid blurring at grazing angles.
- **Recipe: denim.** Twill normal map, roughness map, and low sheen (about 0.1–0.2). The diagonal weave depends on a correct UV orientation per pattern piece.
- **Recipe: satin or silk.** Low roughness (0.25–0.4), `anisotropy` 0.5–0.9, with `anisotropyRotation` aligned to the warp direction of the pattern-piece UVs.
- **Recipe: velvet.** Dark base colour, `sheen` 1, a bright `sheenColor`, and `sheenRoughness` around 0.3–0.5.
- **Recipe: sheer fabrics.** `transmission` 0.5–0.9, `thickness: 0` (thin-walled), `side: DoubleSide`, `opacity: 1`. Transmission is the costliest option, so restrict it to sheer pieces.
- **Double-sided cloth.**
  - Single-layer garment meshes need `side: DoubleSide`.
  - A visibly different inside face is better done as a second, slightly offset mesh, or as a shell solidified at export (CLO/Browzwear "thickness" export), than with a single DoubleSide material. That way the lining gets its own material and shadows are less prone to acne.
- **Importing U3M.** U3M/U3MA packages are a practical import format for fabric textures (diffuse, normal, roughness and similar maps plus physics). A web importer could unzip the U3MA and map its textures onto `MeshPhysicalMaterial`.

### Gaps
- The full U3M JSON schema (map names and how they map to glTF PBR) was not fetched. Check the Vizoo/Browzwear U3M spec on GitHub.
- No official three.js documentation was found on whether the WebGL transmission pre-pass costs a full extra scene render.
- Not verified: whether CLO exports U3M natively (as opposed to importing via the plug-in), and how Substance (.sbsar) fabrics are baked for web.
- No authoritative numeric fabric presets were found. The recipe values above are starting points, not sourced figures.

## 2. Mannequin materials (gloss white fibreglass vs matte black)

### Takeaway
A gloss retail mannequin is a dielectric base with a clearcoat layer. Matte mannequins come from high roughness with no clearcoat. Both depend on an HDRI or studio environment for their look, because the reflections are what reads as "fibreglass".

### Cited Findings
- **Clearcoat.** `clearcoat` (0–1) "enable[s] multilayer materials that have a thin translucent layer over the base layer". `clearcoatRoughness` ranges 0–1 (default 0). — [three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- **Environment map.** Always specify one for physical materials. — [three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- **Tone mapping and white.** PBR Neutral keeps the base colour 1:1 below a threshold, so a white mannequin can reach true white. ACES "reserves output range" and matte whites do not reach pure white. — [modelviewer.dev Tone Mapping Considerations](https://modelviewer.dev/examples/tone-mapping)

### Inferences
- **Gloss white fibreglass.**
  - Base: `color` around #f2f2f0, `roughness` 0.35–0.5, `metalness` 0, `clearcoat` 1, `clearcoatRoughness` 0.05–0.15.
  - Pair it with a studio HDRI whose softboxes produce long, clean highlight strips.
- **Matte black.** `color` around #1a1a1a (avoid pure black, or the form will be lost), `roughness` 0.7–0.9, `clearcoat` 0. Optionally add a slight sheen (0.1–0.2) for a flocked or velvet finish.
- **Default to mid-grey or white.** A matte grey or white mannequin competes least with garment colour, and ghost or invisible mannequin views are common in apparel e-commerce. This is general practice, not sourced.

### Gaps
- No vendor-documented presets for mannequin materials were found.

## 3. Lighting, shadows, AO, tone mapping and colour management

### Takeaway
- **Image-based lighting:** a neutral studio HDRI (Poly Haven, CC0) or three.js `RoomEnvironment`, processed through PMREM.
- **Tone mapping:** `NeutralToneMapping` (Khronos PBR Neutral) for colour accuracy. Avoid ACES and AgX for product colour.
- **Shadows:** one shadow-casting directional "key" light, or a contact-shadow ground plane. In r182+, `PCFShadowMap` replaces `PCFSoftShadowMap`.
- **Area lights:** `RectAreaLight` gives softbox highlights but cannot cast shadows.
- **AO:** N8AO or GTAO as screen-space AO, set subtle.

### Cited Findings
- **Shadow API changes.**
  - r181→r182: "`PCFSoftShadowMap` with `WebGLRenderer` is now deprecated. Use `PCFShadowMap` which is now soft as well."
  - r185→r186: "`PCFSoftShadowMap` with `WebGPURenderer` has been removed."
  - r182→r183: "It might be necessary to remove or decrease shadow bias values that were previously necessary to mitigate shadow acne."
  - Source: [three.js Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- **Shadow regressions after upgrading.** Forum users reported shadow pixelation and wrong point-light shadows after moving to r182. One case was traced to `shadow.bias`. — [forum: pixelation r182](https://discourse.threejs.org/t/shadow-pixelation-issue-in-three-js-0-182-0/88746); [forum: point light shadows r182](https://discourse.threejs.org/t/upgrading-to-r182-incorrect-point-light-shadows/88891)
- **VSM on WebGPU.** Artifacts with VSMShadowMap on WebGPURenderer were reported. — [forum](https://discourse.threejs.org/t/shadow-artifacts-with-webgpurenderer-vsmshadowmap/89017.md)
- **RoomEnvironment.** In r182→r183, "the scene position of RoomEnvironment has been updated". PMREMs generated from it light scenes differently, so re-tune exposure after upgrading. — [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- **RectAreaLight.**
  - It cannot cast shadows. — [three.js editor PR #28187](https://www.github.com/mrdoob/three.js/pull/28187); [forum](https://discourse.threejs.org/t/apply-casting-shadow-from-reacarealight/75855)
  - It works only with MeshStandardMaterial and MeshPhysicalMaterial. — [forum](https://discourse.threejs.org/t/rectarealight-not-working/2070)
  - It needs `RectAreaLightUniformsLib.init()` on WebGL. On WebGPU, use `RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init())`. — [@types/three r184 d.ts](https://cdn.jsdelivr.net/npm/@types/three@0.184.1/src/lights/RectAreaLight.d.ts)
- **Tone mapping options.**
  - ACES compresses highlights but "matte whites don't reach pure white", and "canary yellow, bright greens and blues are all impossible to output". AgX shares the "significant loss of saturation".
  - PBR Neutral is 1:1 below a threshold and then compresses highlights toward white without hue shift, so "the baseColor assigned in the glTF shows through faithfully" under neutral lighting.
  - "No tone mapping" causes flat shading on matte objects and hue skews on shiny ones.
  - Source: [modelviewer.dev Tone Mapping Considerations (Emmett Lalish)](https://modelviewer.dev/examples/tone-mapping)
- **Khronos PBR Neutral spec.**
  - It was released in May 2024 for e-commerce colour consistency, as about 13 lines of GLSL that can be inverted analytically.
  - Khronos recommends filmic mappers (ACES/AgX) for strongly HDR scenes or artistic looks.
  - It was adopted by Filament, Babylon.js, model-viewer, three.js and Blender.
  - Sources: [Jon Peddie Research](https://www.jonpeddie.com/news/khronos-releases-tone-mapper-specifications/); [gamedev.net](https://gamedev.net/news/khronos-pbr-neutral-tone-mapper-released-for-true-to-life-color-rendering-of-3d-objects-r2733); [Blender PR](https://projects.blender.org/blender/blender/pulls/118936)
- **When these arrived in three.js.**
  - AgX landed around r160. — [three.js PR #27413](https://github.com/mrdoob/three.js/pull/27413); [pmndrs ToneMappingMode](https://pmndrs.github.io/postprocessing/public/docs/file/src/enums/ToneMappingMode.js.html)
  - `NeutralToneMapping` is present in r166 but absent in r161, so it landed somewhere in r162–r166. — [unpkg three@0.166.1 ToneMappingNode](https://app.unpkg.com/three@0.166.1/files/examples/jsm/nodes/display/ToneMappingNode.js); [unpkg three@0.161.0](https://app.unpkg.com/three@0.161.0/files/examples/jsm/nodes/display/ToneMappingNode.js)
- **Colour accuracy method.**
  - Artists verify colours in the textures, and marketing adjusts the lighting.
  - A white furnace test checks that rendered colour matches baseColor.
  - Watch for a D50 vs D65 white-point mismatch between scanned and marketing colours.
  - Source: [modelviewer.dev Tone Mapping Considerations](https://modelviewer.dev/examples/tone-mapping)
- **Colour management API renames.** In r176→r177, `ColorManagement.fromWorkingColorSpace()` was renamed to `workingToColorSpace()` and `toWorkingColorSpace()` to `colorSpaceToWorking()`. — [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- **Tone mapping with post-processing.** Since r155, inline `renderer.toneMapping` only applies when rendering to screen. With EffectComposer, tone mapping and colour-space conversion go through `OutputPass`. — [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- **HDRI licence and format.**
  - Poly Haven HDRIs are CC0. — [Poly Haven licence](https://polyhaven.com/license)
  - model-viewer recommends HDR-range images for lighting. UltraHDR JPEGs are 10–30x smaller than .hdr, but .hdr is still preferred for realistic lighting. Environment maps are clamped internally to 1024×512. — [modelviewer.dev lighting & env](https://modelviewer.dev/examples/lightingandenv/)
- **Contact shadows.** drei `ContactShadows` is "a contact shadow implementation, facing upwards" and is based on the three.js contact-shadow example. It is "rather expensive", so use `frames={1}` for static objects. — [drei ContactShadows docs](https://drei.docs.pmnd.rs/staging/contact-shadows)
- **N8AO.**
  - Screen-space AO focused on temporal stability. It requires WebGL2 and is not WebGPU-compatible.
  - `N8AOPass` replaces `RenderPass` in three.js EffectComposer. `N8AOPostPass` goes after `RenderPass` in pmndrs postprocessing.
  - MSAA does not work with it, so use SMAA.
  - Key settings:
    - `aoRadius` in world units, about one to two orders of magnitude below scene scale.
    - `intensity`: about 2 is subtle; the default 5 is strong.
    - `halfRes` gives a 2–4x speedup.
    - `accumulate` averages over still frames.
    - Quality modes range from Performance (8 samples) to Ultra (64).
  - Gamma auto-detection can fail. If the image looks washed out, set it to false.
  - Source: [N8AO GitHub](https://github.com/N8python/n8ao)
- **GTAO changes.**
  - r184→r185: `GTAONode` "computes now a more physically correct ambient occlusion", which is darker and wider, so lower `radius` and `scale`.
  - r185→r186: `distanceExponent` and `distanceFallOff` are deprecated and have no effect.
  - r155→r156: `SSAOPass` requires a prior `RenderPass`.
  - Source: [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- **Neutral tone mapping and AO.** A forum thread reports AO appearing wrong with the Khronos Neutral tone mapper (r166). — [forum](https://discourse.threejs.org/t/ambient-occlusion-wrong-with-khronos-neutral-tone-mapper/68192)

### Inferences
- **Recommended r186 WebGL recipe.**
  - Renderer: `outputColorSpace = SRGBColorSpace`, `toneMapping = NeutralToneMapping`, `toneMappingExposure` around 1.0.
  - `scene.environment = pmrem.fromEquirectangular(studioHDR)` (a Poly Haven studio HDRI), or `pmrem.fromScene(new RoomEnvironment())` as a zero-download fallback.
  - `environmentIntensity` 0.8–1.2. Use a plain light-grey or white `scene.background`, not the HDRI.
  - One `DirectionalLight` key light with `castShadow`, a 2048 shadow map on desktop (1024 on mobile), `PCFShadowMap` (not PCFSoft), `shadow.radius` for softness, and small bias / normalBias.
  - Ground: either a `ShadowMaterial` floor or a contact-shadow plane rendered once.
- **Studio highlights.** Add 1–2 `RectAreaLight` strips (not shadow-casting) for the long softbox highlights typical of studio photography.
- **Texture colour spaces.** Colour textures (baseColor, sheenColor) must be `SRGBColorSpace`. Normal, roughness, AO and anisotropy maps must be `NoColorSpace`/linear.
- **Baked AO.** Baked AO maps (exported from CLO, Browzwear or Blender) are cheaper and more stable than SSAO for garment folds. Use SSAO/N8AO only as a subtle extra layer.

### Gaps
- No curated list of specific Poly Haven "studio" HDRIs suited to apparel was verified.
- The exact release of `NeutralToneMapping` in three.js (r162 vs later) was not confirmed.
- No official three.js documentation on VSM quality versus the new soft PCF in r182+ was found.

## 4. Post-processing (EffectComposer / pmndrs: AO, AA, bloom, DOF)

### Takeaway
Keep the post stack minimal: render, then AO (N8AO or GTAO), then SMAA, then OutputPass for tone mapping and sRGB. Skip bloom, and use depth of field only for hero shots. Screen-space AO breaks MSAA, so an AO chain needs SMAA, or TAA in the WebGPU pipeline.

### Cited Findings
- **N8AO anti-aliasing.** It needs SMAA instead of hardware MSAA, and its pmndrs variant goes after `RenderPass`. — [N8AO GitHub](https://github.com/N8python/n8ao)
- **OutputPass.** It handles tone mapping and colour-space conversion when using a composer. — [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- **pmndrs tone mapping.** pmndrs postprocessing has its own ToneMappingMode enum (including AGX, which needs r160+). — [pmndrs ToneMappingMode](https://pmndrs.github.io/postprocessing/public/docs/file/src/enums/ToneMappingMode.js.html)
- **Why not bloom.** PBR Neutral deliberately desaturates bright highlights toward white, as camera sensors do. Product colour fidelity is the goal, not glow. — [modelviewer.dev tone mapping](https://modelviewer.dev/examples/tone-mapping)
- **API churn.** `MeshPostProcessingMaterial` was removed in r183. GTAONode's AO moved to the `r` channel only in r181. — [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)

### Inferences
- **Bloom.** Avoid it: it adds glow that real product photography does not have, and it shifts perceived colour.
- **Depth of field.** Use only a shallow DOF on detail close-ups (fabric macro shots). Leave it off for full-body views so the garment stays sharp.
- **Static views.** For idle screens, render on demand and let N8AO's `accumulate` converge. This gives near-offline AO at no ongoing cost.

### Gaps
- The pmndrs postprocessing docs were not fetched for current SMAA, TAA and DepthOfField APIs, or for WebGPU compatibility.

## 5. How commercial viewers present apparel (model-viewer, Shopify, Vntana, Threekit, CLO-SET, Style3D, Khronos 3D Commerce)

### Takeaway
Google's `<model-viewer>` sets the reference conventions:
- A neutral, evenly lit default environment
- Khronos PBR Neutral tone mapping by default since v4
- A soft ground shadow with intensity and softness controls

Shopify asks for GLB files of about 4 MB or less. Apparel-specific polycount budgets are not published by most vendors.

### Cited Findings
- **model-viewer defaults.**
  - The default lighting is "designed as a neutral lighting environment that is evenly lit on all sides", and colours render at nearly their baseColor RGB values.
  - `environment-image="legacy"` is "primarily for frontward viewing".
  - Khronos PBR Neutral is the default tone mapper as of v4.0. ACES was the default before.
  - For a fair comparison, Neutral exposure 1 corresponds to ACES exposure 0.77.
  - Shadows are controlled by `shadow-intensity` and `shadow-softness`.
  - Source: [modelviewer.dev lighting & env](https://modelviewer.dev/examples/lightingandenv/)
- **model-viewer tone-mapping options.** The options listed are auto, aces, agx, commerce, neutral, reinhard, cineon, linear and none. This comes from a third-party mirror of the docs, so verify it. — [tessl.io mirror of model-viewer docs](https://tessl.io/registry/tessl/npm-google--model-viewer/4.1.0/files/docs/environment.md)
- **Shopify.**
  - GLB/USDZ files should typically be 4 MB or less. Models over 15 MB are auto-optimised.
  - Polycount should be "as low as possible while maintaining all the details".
  - Sources: [Shopify 3D model standards checklist](https://help.shopify.com/partners/resources/creating-3d-models/3d-model-standards-checklist); [Shopify: creating 3D models](https://help.shopify.com/en/partners/resources/creating-3d-models)
- **Google.** Google's 3D ads guide has no hard polycount limit but asks to keep models below about 12,000 polygons. — [Google Display & Video 360 3D assets guide](https://support.google.com/displayvideo/answer/9794085)
- **Khronos 3D Commerce guidelines.** The asset creation guidelines draft (via a summary) recommends 3 MB as the maximum file size for desktop and mobile 3D web views, and for single-item mobile AR. The primary page returned HTTP 503 and could not be verified directly. — [Khronos 3DC Asset Creation Guidelines: Publishing Targets](https://github.com/mlimper/3DC-Asset-Creation/blob/main/asset-creation-guidelines/full-version/sec99_PublishingTargets/PublishingTargets.md)
- **Footwear spec.** One spec recommends 15k quads / 30k triangles per shoe. — [power.xyz 3D asset specs](https://power.xyz/resources/support/doc/3d-asset-specs/)
- **VNTANA.**
  - An embeddable web viewer (iFrame or JS component) with AR. Its optimisation software converts high-fidelity models to web formats, and it integrates with Browzwear.
  - Sources: [Browzwear partners: VNTANA](https://browzwear.com/partners/vntana); [VNTANA Shopify app](https://apps.shopify.com/vntana-platform); [VNTANA viewer npm README](https://cdn.jsdelivr.net/npm/@vntana/viewer@2.3.0/README.md); [Khronos: VNTANA](https://www.khronos.org/developers/linkto/vntana-making-3d-fast-and-easy-at-scale)
- **Threekit.** Apparel configuration, with V-Ray (Chaos) used for photoreal renders. — [Threekit clothing & shoes](https://www.threekit.com/industry/clothing-and-shoes); [Chaos blog](https://www.chaos.com/blog/how-threekit-and-v-ray-app-sdk-are-refashioning-online-shops)
- **CLO-SET.** An embeddable 3D viewer, a 3D Web Tech Pack, high-quality image export and a cloud render farm. — [CLO-SET features](https://style.clo-set.com/service/features)
- **Style3D.** Its blog advises testing load time and frame rate in reference viewers such as `<model-viewer>`. It also covers fabric-texture blurring (mipmapping and anisotropic filtering) in web viewers. This is a vendor blog, and one statistic in it could not be verified. — [Style3D blog](https://www.style3d.com/blog/?p=16782)

### Inferences
- **Mirror model-viewer's conventions.** Use a neutral, all-round even environment, PBR Neutral, a soft grounded shadow and a light background. That matches what shoppers already see on Shopify and Google surfaces.
- **Two-tier rendering.** Commercial apparel platforms (Threekit with V-Ray, CLO-SET's render farm) use offline path tracing for hero stills and real-time viewers for interaction. A browser app could do the same: real-time for editing, plus an optional high-quality still mode, such as accumulated AO and shadows or a path-tracer addon.
- **Budget for apparel GLBs.** Target about 3–4 MB and roughly 30–100k triangles per garment (simulated cloth needs more vertices than hard goods). Use KTX2 textures and Draco or Meshopt compression. This is inferred from the Shopify and Khronos numbers above, since no apparel-specific source was found.

### Gaps
- No public documentation of the Vntana, Threekit, Emersya, Browzwear VStitcher web or Style3D cloud rendering pipelines (tone mapping, sheen use, polycounts) was found.
- No authoritative apparel polycount figures were found.

## 6. Performance budgets on mid-range laptops and phones

### Takeaway
The main costs are per-pixel physical-material features (especially transmission), screen-space AO and shadow-map resolution. Scale them per device with half-resolution AO, smaller shadow maps, on-demand rendering and compressed textures.

### Cited Findings
- **MeshPhysicalMaterial cost.** Higher per-pixel cost, and each enabled feature adds more. — [three.js docs](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)
- **N8AO performance.**
  - `halfRes` gives a 2–4x speedup.
  - Changing quality settings recompiles shaders, so set them at startup.
  - Transparency support renders transparent objects twice.
  - `accumulate` is disabled during camera motion.
  - Source: [N8AO GitHub](https://github.com/N8python/n8ao)
- **Contact shadows.** They are expensive, so use `frames={1}` for static scenes. — [drei ContactShadows](https://drei.docs.pmnd.rs/staging/contact-shadows)
- **Environment maps.** model-viewer clamps them to 1024×512 internally, a sign that larger maps are not needed for lighting. UltraHDR is 10–30x smaller than .hdr. — [modelviewer.dev lighting & env](https://modelviewer.dev/examples/lightingandenv/)
- **File-size targets.** Shopify: ≤ 4 MB. Khronos 3DC draft: 3 MB. Vendor blogs: under 10 MB on desktop and under 5 MB on mobile. — [Shopify checklist](https://help.shopify.com/partners/resources/creating-3d-models/3d-model-standards-checklist); [3DC guidelines](https://github.com/mlimper/3DC-Asset-Creation/blob/main/asset-creation-guidelines/full-version/sec99_PublishingTargets/PublishingTargets.md); [Coohom (vendor blog)](https://www.coohom.com/article/risks-of-poorly-optimized-3d-models-in-online-product-pages)
- **WebGPU AO.** N8AO is WebGL2-only. On WebGPURenderer, the GTAONode path is the built-in option, and its parameters changed in r185–r186. — [N8AO GitHub](https://github.com/N8python/n8ao); [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)

### Inferences
- **Suggested tiers.**
  - **Phone:** DPR capped at 1.5. 1024 shadow map, or baked or contact shadow only. No SSAO, so rely on baked AO. Transmission off, so sheer fabrics fall back to alpha blending. 1K–2K KTX2 textures.
  - **Mid-range laptop:** DPR up to 2. 2048 shadow map. N8AO at halfRes in "Medium" quality. SMAA. Sheen and anisotropy on.
  - **Desktop:** full-resolution AO, transmission on, and AO accumulation when idle.
- **Render on demand.** For a product viewer this is the single biggest battery and thermal win on laptops and phones.

### Gaps
- No measured frame-time data for MeshPhysicalMaterial sheen, anisotropy or transmission on specific mid-range GPUs was found.
