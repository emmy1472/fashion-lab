# Realistic, measurement-adjustable 3D mannequins and avatars for a commercial three.js fashion app

Research date: 2026-11-24. Budget-limited pass (about 16 tool calls). Several vendor pages (meshcapade.com) returned HTTP 403, so some pricing comes from search snippets and is flagged.

## 1. Parametric body models: licences, mesh size, browser/measurement suitability

### Takeaway
The only parametric body model found that is both high quality and clearly free for commercial use is **NAVER's Anny** (Apache-2.0 code, CC0 MakeHuman/MPFB2-derived assets; released November 2025). The SMPL family (SMPL, SMPL-X, STAR, SUPR, MANO) is free only for non-commercial research. Commercial use needs a paid licence, which Meshcapade sold. **Epic Games acquired Meshcapade in February 2026**, so check the current commercial-licensing route before budgeting. MakeHuman/MPFB2 core assets are CC0 and can be used commercially.

### Cited Findings
**Anny (NAVER LABS Europe)**
- Anny is described as "free and open-source" under Apache 2.0. No registration or gated download. — [NAVER LABS Europe blog](https://europe.naverlabs.com/blog/anny-a-free-to-use-3d-human-parametric-model-for-all-ages/)
- Built on the open-source MakeHuman base mesh, with no 3D scans. Base mesh has "over 13,000 vertices", 564 artist-defined blendshapes tied to interpretable phenotypes (age, gender, height, weight, muscle, plus local features such as head fat and foot width), and a skeletal rig of 163 bones using blend skinning. Calibrated to WHO population statistics, covering infants to elders. — [NAVER blog](https://europe.naverlabs.com/blog/anny-a-free-to-use-3d-human-parametric-model-for-all-ages/); [arXiv 2511.03589](https://arxiv.org/html/2511.03589v2)
- Per-component licences in the repo:
  - Code: Apache-2.0 (Copyright 2025 NAVER Corp).
  - `data/mpfb2` (MakeHuman assets adapted from MPFB2): CC0 1.0.
  - `data/faceunits01`: CC0.
  - `data/soma`: Apache-2.0.
  - **The `smplx` topology is "non-commercial only".** Avoid that topology and the optional `smpl` extras in a commercial product.
  - Topology options: `anny` (triangulated, the default), `anny-quads`, `anny-full`, `makehuman`, `smplx`, `smpl`, `soma`.
  - Default rig has 104 bones. `rig="makehuman"` gives 163 bones.
  - Written in PyTorch. The quickstart exports PLY through trimesh. The README does not mention GLB/OBJ export or built-in tape-measure functions.
  - Source: [github.com/naver/anny](https://github.com/naver/anny)

**SMPL family (Max Planck / Meshcapade)**
- SMPL's free licence covers non-commercial research only. For commercial use the FAQ says to contact sales@meshcapade.com. — [SMPL FAQ](https://smpl.is.tue.mpg.de/faq.html); [SMPL licence](https://smpl.is.tue.mpg.de/license.html)
- SMPL-X has its own model licence page. — [SMPL-X model license](https://smpl-x.is.tue.mpg.de/modellicense.html)
- STAR uses a "Software Copyright License for non-commercial scientific research purposes" (PS:License 1.0). Commercial enquiries go to ps-license@tue.mpg.de. — [STAR GitHub](https://github.com/ahmedosman/STAR); [MPI page](https://is.mpg.de/code/star-a-sparse-trained-articulated-human-body-regressor)
- MANO's licence prohibits commercial use without a separate licence. — [MANO LICENSE copy](https://huggingface.co/Kleinhe/CAMD/blob/main/body_models/mano/LICENSE.txt)
- Meshcapade pricing, from search snippets only (pages returned 403). Treat with caution because the sources conflict:
  - Commercial: €2,000/yr (Micro) and €10,000/yr (SME), Enterprise on request.
  - R&D: €600/yr (Micro) and €3,000/yr (SME).
  - Another snippet gives "commercial use | €1,500 / year" for the smallest tier.
  - The SMPL licensing page reportedly separates R&D from commercial licences and says the commercial licence **does not cover** product development, integration into commercial tools, customer-facing use, or redistribution without further terms.
  - Sources: [Meshcapade avatar tech](https://meshcapade.com/assets/avatar-tech); [Meshcapade body models](https://meshcapade.com/assets/body-models); [Meshcapade SMPL licence notion](https://meshcapade.notion.site/The-SMPL-Model-Licenses-2144560e54388085af5eff111fcdf266)
- **Epic Games acquired Meshcapade, announced around February 18–20, 2026.** The team joined Epic's AI Research group, and the technology is aimed at Unreal Engine and MetaHuman. — [80.lv](https://80.lv/articles/ai-motion-capture-startup-meshcapade-now-part-of-epic-games); [MediaPost](https://www.mediapost.com/publications/article/412940/epic-games-acquires-firm-that-makes-3d-humans.html); [EurekAlert](https://www.eurekalert.org/news-releases/1117236); [heise](https://heise.de/-11182302)
- One aggregator says the Meshcapade online services, including the "Me" avatar editor, shut down on April 18, 2026. This is a single source and is unverified. — [aixploria](https://www.aixploria.com/?p=29682)

**MakeHuman / MPFB2**
- "All core assets are shared under Creative Commons, CC0": no payment, copyright notice or attribution required. MPFB code is GPL and MakeHuman code is AGPL. The site's news also says community services are shutting down and the community is moving to Discord. — [MakeHuman licence page](https://static.makehumancommunity.org/about/license.html)
- The official FAQ says exported models are CC0 and can be sold. A September 2020 licence clarification made the terms more permissive: "Exports only consist of things which were CC0 to start with." — [FAQ: Can I sell models](https://static.makehumancommunity.org/oldsite/faq/can_i_sell_models_created_with_makehuman.html); [FAQ: 2020 change](https://static.makehumancommunity.org/oldsite/faq/what_changed_regarding_the_license_in_2020.html)
- CC0 does **not** cover user-contributed assets downloaded from community repositories. Some of those are CC-BY and need attribution. — [FAQ: CC-BY assets](https://static.makehumancommunity.org/oldsite/faq/what_do_i_need_to_do_when_i_use_a_ccby_asset.html)
- Before 2020 the licence was murkier, and forum discussion from that period questioned it. — [OSI license-discuss 2017](https://lists.opensource.org/pipermail/license-discuss_lists.opensource.org/2017-October/019976.html)

**Measurement-to-shape tooling**
- **SMPL-Anthropometry** (DavidBoja, MIT licence) *measures* SMPL/SMPL-X bodies from betas or vertices. It does not invert measurements into a shape. — [GitHub](https://www.github.com/DavidBoja/SMPL-Anthropometry/blob/master/measure.py)
- **SHAPY** includes "Attribute to Shape", which predicts SMPL-X shape parameters from height, chest, waist and hip measurements, plus a "Virtual Measurements" tool. Its code is tied to SMPL-X, so it inherits SMPL-X's non-commercial terms. — [github.com/muelea/shapy](https://www.github.com/muelea/shapy)
- **AnthroNet** (Unity) conditions SMPL-X regression on height, weight, chest, waist and hip circumference. — [arXiv 2309.03812](https://arxiv.org/pdf/2309.03812v1)
- "Learning Anthropometry from Rendered Humans" learns a measurement-to-shape-coefficient mapping. — [arXiv 2101.02515](https://www.arxiv.org/pdf/2101.02515)

### Inferences
- The cleanest commercial path is Anny, or the raw MPFB2 CC0 assets, using `anny` or `makehuman` topology only:
  1. Generate a base mesh plus a selected subset of blendshapes in Python.
  2. Export them to GLB as morph targets.
  3. In three.js, drive `mesh.morphTargetInfluences` from a measurement-to-weight solver.
- The solver can be a small linear or ridge regression fitted offline. Sample random phenotype weights, measure the meshes (by porting SMPL-Anthropometry-style tape paths to Anny topology), then fit measurements to weights.
- Shipping all 564 blendshapes at about 13k vertices is about 564 × 13k × 3 floats, roughly 88 MB uncompressed. A practical web build would ship about 10–30 PCA'd shape bases instead.
- SMPL-family models need a paid licence, and their commercial terms reportedly exclude customer-facing integration without further negotiation. Combined with the Epic acquisition, they are high-risk for a small commercial web app.
- For the boutique look (faceless egg head, gloss white or matte black), a parametric body can be stylised: replace the head with a smooth ellipsoid and apply a uniform MeshPhysicalMaterial. Realistic proportions then come from the model and the abstract look from the material and head.

### Gaps
- **GHUM/GHUML (Google):** no licence source found in this pass.
- **SUPR:** no licence page fetched. It is presumed the same as the SMPL family, but that is unverified.
- **Human Generator (Blender add-on), Character Creator (Reallusion), Daz:** no EULA pages fetched. Their export and redistribution terms for real-time web use are unverified.
- **"BodyM" and "Virtual Caliper":** no sources found in this pass.
- **Exact SMPL vertex count:** the commonly cited 6,890 is not stated on the FAQ page fetched.
- **Meshcapade pricing:** exact current pricing and whether Epic still sells SMPL licences could not be verified because the pages returned 403.

## 2. Ready-made mannequin and dress-form assets

### Takeaway
Free assets with clear commercial-friendly licences are scarce. The best finds are a CC0 itch.io prototyping mannequin and a CC-BY 4.0 historical dress form on Sketchfab. Most boutique-quality mannequins are paid royalty-free assets on CGTrader, TurboSquid or RenderHub, which allow commercial use in a product. Paid assets are fixed meshes, not measurement-adjustable.

### Cited Findings
- **"Mannequin (1900s): M size"** on Sketchfab:
  - Licence: **CC BY 4.0**.
  - 11.7k triangles, 5.9k vertices.
  - Created with a parametric dress-form method; bust 81.4 cm, waist 51.4 cm, hip 92.4 cm.
  - Authors: Aleksei Moskvin and Mariia Moskvina (SPbSUITD).
  - Download formats are not listed on the page.
  - [Sketchfab](https://sketchfab.com/3d-models/mannequin-1900s-m-size-edce03ca9ee8410b8e0485504597389b)
- **"Prototyping Mannequin"** on itch.io: **CC0**, glTF plus Blender source, no rig, 9.6k triangles, two material slots, pay-what-you-want. — [itch.io](https://burning-barb.itch.io/mannequin)
- **Sketchfab "Garden mannequin":** CC BY-NC-SA, so it **cannot be used commercially**. — [Sketchfab](https://sketchfab.com/3d-models/garden-mannequin-889fe770781a45b3bdeaf1b146e3bbce)
- **A Fabricademy mannequin on Sketchfab:** CC BY-NC, non-commercial. — [Sketchfab](https://sketchfab.com/3d-models/mannequinn-design-de1cd83644204c1589a15da4335878ec)
- **Sketchfab "Tailor's mannequin":** sold on Fab, not a free download. — [Sketchfab](https://sketchfab.com/3d-models/tailors-mannequin-813019c9903e4566a42c046033530ede)
- **Sketchfab "BlenderRig male base mannequin set":** found, but its licence was not checked. — [Sketchfab](https://sketchfab.com/3d-models/blenderrig-male-base-mannequin-set-for-sculpting-7d5af830c31a4d00bb4b0aef726f573b)
- **CGTrader:**
  - "Mannequin Dress Form Collection": $29.99, Royalty Free licence. — [CGTrader](https://www.cgtrader.com/3d-models/various/various-models/mannequin-dress-form-collection)
  - Also "Dress form sewing mannequin", "Mannequin Female – Sewing Dummy", and "Mannequin fashion female". — [CGTrader dress form](https://www.cgtrader.com/3d-models/household/other/dress-form-sewing-mannequin); [Sewing dummy](https://cgtrader.com/3d-models/character/clothing/mannequin-female-sewing-dummy); [Fashion female](https://www.cgtrader.com/3d-models/character/woman/mannequin-fashion-female)
  - A free "low poly dress form" has a Custom Licence (no-AI clause). — [CGTrader](https://www.cgtrader.com/free-3d-print-models/fashion/other/low-poly-dress-form)
- **TurboSquid:** "Female Mannequin Black", "Female Flexible Half Body Mannequin Headless with Wooden Base" and "Female half body dummy" are sold under the Standard licence, with an optional Enhanced tier. — [Female Mannequin Black](https://www.turbosquid.com/3d-models/female-mannequin-black-3d-2588181); [Half body with wooden base](https://www.turbosquid.com/3d-models/female-flexible-half-body-mannequin-headless-with-wooden-base-3d-1855648); [Half body dummy](https://www.turbosquid.com/3d-models/3d-female-half-body-dummy-1392665)
- **RenderHub "Dress Form Mannequin":** Extended Use Licence, which permits commercial use. — [RenderHub](https://www.renderhub.com/weeray/mannequin-1)
- **Free3D "Mannequin female v3":** found; licence not checked. — [Free3D](https://free3d.com/3d-model/mannequin-female-v3-1198.html)
- **CLO avatars:**
  - A CLO staff reply in the community forum says personal use is fine, but commercial use "such as ecommerce, advertising or marketing" is "not allowed without payment of the royalty fee or proper attribution". This is an informal source. — [CLO community](https://support.clo3d.com/hc/en-us/community/posts/6988135297689-Is-the-avatar-in-clo-commercially-available)
  - Another community reply says the rigged CLO avatar IP is "geared to their software environment" and used under restrictions. — [CLO community](https://support.clo3d.com/hc/en-us/community/posts/40264818354457-Show-Avatar-Measure-on-Converted-Rigged-Avatar)
- **Browzwear avatars:**
  - VStitcher 2025.3 added licence-based encryption so that only authorised clients can use licensed avatars.
  - Alvanon forms need a permission file tied to the company's cloud licence.
  - This points to Browzwear avatars not being exportable for third-party web apps.
  - [Browzwear help](https://help.browzwear.com/en/articles/13252016-vstitcher-2025-3-release-notes)

### Inferences
- Do not plan on exporting CLO or Browzwear avatars into a commercial web app. Both vendors restrict avatars to their own ecosystems.
- Use the CC-BY dress form with an attribution line in the credits. It could also serve as a template for a parametric dress-form generator, since its authors built it parametrically from bust, waist and hip.
- **Poly Haven:** its whole catalogue is CC0, per its general policy. That is not cited here, and no mannequin was confirmed there.

### Gaps
- **Fab (Epic):** no Fab listing or Fab licence page was found. Its Standard licence terms for real-time web redistribution of a GLB are unverified.
- **Polycounts and formats** for the TurboSquid and CGTrader items were not retrieved.
- **Sketchfab CC0 search:** no CC0 boutique-style faceless mannequin on Sketchfab was confirmed.
- **Asset pirating risk:** delivering any GLB to the browser exposes the file. Check whether paid "Standard"/"Royalty Free" licences allow real-time apps that ship the asset to clients. Most do with restrictions on extractability, but that was not verified here.

## 3. Avatar platforms (status 2025–2026)

### Takeaway
**Ready Player Me is discontinued.** Netflix acquired it in December 2025, and services shut down on January 31, 2026. **Meshcapade was acquired by Epic in February 2026**, and its "Me" service is reportedly shut down. **Union Avatars appears to be offline.** Avaturn and in3D, both owned by Goodsize Inc., are still active, but Avaturn's SDK is priced at about $800/month.

### Cited Findings
- **Ready Player Me:**
  - Netflix acquired it (announced December 19, 2025); terms undisclosed.
  - Services, including the avatar creator and PlayerZero, wound down on January 31, 2026.
  - About 20 staff joined Netflix.
  - [TechCrunch](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/); [Road to VR](https://roadtovr.com/netflix-acquires-xr-avatar-startup-ready-player-me/); [PocketGamer.biz](https://www.pocketgamer.biz/netflix-acquires-avatar-creation-platform-ready-player-me)
  - Previously exported GLBs still work, but the creator, PlayerZero and developer APIs are offline. This comes from a competitor's blog. — [Avatar SDK blog, Aug 2026](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- **Union Avatars:** offline since about July 2026, with the domain parked and no public shutdown notice. Competitor source. — [Avatar SDK blog](https://avatarsdk.com/blog/2026/07/07/union-avatars-shut-down/)
- **Avaturn:**
  - Active, with selfie-to-3D avatars and Unity, Unreal and Web SDKs. Same company (Goodsize Inc.) as in3D. — [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
  - Pricing: PRO $800/month for 1,000 avatars plus $0.15 per extra; API/SDK only on PRO or above; no free plan. These are aggregator figures and conflict: GoodFirms lists 6,000 avatars per month. — [Toolradar](https://toolradar.com/tools/avaturn/pricing); [CostBench](https://www.costbench.com/software/ai-3d-generation/avaturn/); [GoodFirms](https://www.goodfirms.co/software/avaturn)
- **in3D:** a phone-scan avatar product under Goodsize Inc. — [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- **MetaPerson (Avatar SDK):** active; first avatar free; Pro $800/month for 1,000 avatars. This is the blog author's own product. — [Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- **MetaHuman (Epic):** free but tied to Unreal Engine. — same source
- **Browzwear × Meshcapade:** VStitcher had an integration for animation-ready avatars built from body measurements and scans (before the acquisition). — [Browzwear blog](https://browzwear.com/blog/vizualize-your-designs-on-animation-ready-avatars-from-body-measurements-and-scans-with-meshcapades-vstitcher-integration-2)

### Inferences
- Selfie or game avatar platforms such as Avaturn and MetaPerson target likeness, not measurement-accurate tailoring bodies, and their pricing is heavy for a mannequin use case.
- Given the 2025–2026 consolidation (RPM to Netflix, Meshcapade to Epic, Union Avatars gone), owning the body model in-house with Anny or MPFB2 CC0 reduces vendor risk.

### Gaps
- **3DLOOK and Bold Metrics:** no current-status or licensing data returned in this pass. They are known as measurement and fit APIs, but that is unverified here.
- **Meshcapade "Me" API shutdown:** the April 18, 2026 date comes from a single aggregator and is unconfirmed.

## 4. Making the mannequin measurement-adjustable in three.js; how CLO and Browzwear expose controls

### Takeaway
Professional tools use scan-trained statistical models. You set a few key measurements, and the unset ones auto-adjust to the most plausible body. The web equivalent is GLB morph targets (blendshapes) driven by a regression from measurements to blend weights, plus optional bone scaling for limb lengths.

### Cited Findings
- **CLO Avatar Editor:**
  - It has four sections: Avatar Size, Measurements, Arrangement and Fitting Suit.
  - "Powered by thousands of real body scan data", so "even measurements not assigned by users automatically adjust to the most realistic body shape".
  - Custom tape measures can be added.
  - Size files are not fully compatible between versions 2024.1 and 2024.0.
  - [CLO: Adjust Avatar Size](https://support.clo3d.com/hc/en-us/articles/33854094900633-Adjust-Avatar-Size); [CLO article 360013257553](https://support.clo3d.com/hc/en-us/articles/360013257553)
- **Browzwear VStitcher:**
  - Parametric avatars have customisable measurements; changing one shifts the others that the user has not set.
  - A 3D measuring tape stores measurements per avatar, exportable as a VSM file.
  - Release 2026.3.0 added a centralised POM table with formulas and CSV export.
  - [Browzwear help: 3D measuring tape](https://help.browzwear.com/en/articles/13837531-using-the-3d-measuring-tape); [Browzwear help](https://help.browzwear.com/hc/en-us/articles/51610461004057); [VStitcher 2025.3 notes](https://help.browzwear.com/en/articles/13252016-vstitcher-2025-3-release-notes)
- **Regression approaches:** the SHAPY, AnthroNet and "Learning Anthropometry" papers each regress body-shape coefficients from height, chest, waist and hip (sources in section 1). This is the same pattern a browser solver would use.

### Inferences
These are engineering recommendations, not sourced facts:
1. **Morph targets.** Export the Anny or MPFB2 base mesh with about 10–30 shape morph targets: either PCA over sampled Anny phenotypes, or direct MakeHuman modifiers such as height, chest, waist, hips, shoulder width and leg length. Pass them as glTF morph targets; three.js exposes them as `morphTargetInfluences`.
2. **Measurement solver.** Precompute a matrix A that maps morph weights to measurements by measuring each target, using girth paths (vertex loops) at the bust, waist and hip and geodesic or straight lengths for height, inseam and shoulder. At runtime, solve a small regularised least-squares problem: weights = argmin ‖A·w − m‖² + λ‖w‖². This is cheap in JavaScript and reproduces CLO's behaviour where unset measurements fall back to plausible values (the prior).
3. **Skeletal scaling** handles height and inseam well (scale the spine, femur and tibia bones), but distorts girths and creates seam artefacts. Use it only for lengths, and morphs for circumferences.
4. **Region-based deformation** (radial scaling about a body axis within weighted bands for the bust, waist and hip) is the simplest fallback for a fixed CC-BY or paid mannequin mesh without blendshapes. It is crude but works well for an abstract mannequin or dress form.
5. **Dress forms:** a headless, armless torso can be generated from the parametric body by deleting limbs and capping. It can also be built parametrically from bust, waist and hip, like the Moskvin dress form. Mount it on a separate stand GLB.

### Gaps
- No official three.js documentation or example was fetched in this pass to cite the morph-target API, so the API notes above come from general knowledge.
- Whether CLO or Browzwear licence their avatar statistical models to third parties is unknown.
