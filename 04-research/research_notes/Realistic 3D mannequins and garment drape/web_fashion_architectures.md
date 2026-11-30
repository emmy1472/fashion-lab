# Web-based 3D garment, virtual try-on and 3D showroom architectures (2025-2026)

Scope note: research done 2026-11-24 with a 15-call budget. Many vendor pages were not reached; uncovered items are listed under Gaps rather than filled in from memory. Several sources are search-result summaries of vendor and aggregator pages; treat vendor and aggregator claims as such.

## 1. Where does each platform compute drape (browser, server/desktop baked to GLB/USDZ, or image-based)? Public APIs/SDKs and pricing

### Takeaway
No production fashion platform found runs pattern-to-garment cloth simulation in the web browser. Professional DPC tools (CLO, Browzwear, Style3D, Tukatech) simulate on desktop or GPU servers. Their web layers (CLO-SET, Style3D Cloud, Stylezone) show pre-converted or baked meshes, and the developer APIs either manage files (CLO-SET) or script the desktop app (Browzwear). Consumer try-on has moved to image-based generative AI (Google Vertex AI try-on, diffusion VTON models). 3D showrooms and configurators (Obsess, Emersya, Vntana) display pre-made optimized GLB assets.

### Cited Findings
**CLO / CLO-SET**
- The CLO-SET API is described as a programming interface for file management and data retrieval. It uploads and downloads files to and from Workrooms and retrieves file info, using a login token as a Bearer token at `https://www.clo-set.com/` — [CLO-SET API docs](https://style.clo-set.com/docs/closetapi)
- Uploaded ZPRJ/ZPAC/AVT files are converted server-side into the compact format used by the CLO-SET 3D Viewer. This takes about 10-20 s, with the same wait through the API. The page does not mention simulation, GLB conversion or pricing — [CLO-SET API docs](https://style.clo-set.com/docs/closetapi)
- So the web viewer shows a garment already simulated in desktop CLO. The API does not drape.
- GLB export from CLO loses knit textures. Knit textures are "only viewable in CLO", and the exported GLB shows untextured fabric in Blender or Babylon sandbox — [CLO Help Center community](https://support.clo3d.com/hc/en-us/community/posts/39221825767321-How-to-export-knit-as-glb)

**Browzwear (VStitcher / Lotta / Stylezone)**
- The Browzwear API is a set of C functions ported automatically to Python and C#. Plugins are folders with a `plugin.json` manifest and run inside VStitcher/Lotta 2021.2.0 or newer. Python calls go through the `BwApi` module and must run on the main thread — [Browzwear: Understanding VStitcher API](https://help.browzwear.com/en/articles/13066096-understanding-vstitcher-api); [Creating Python plugin](https://help.browzwear.com/en/articles/13066097-creating-python-plugin)
- Installers ship with Python 3.7.8, and external packages are pip-installed into the plugin folder — [Browzwear: Deployment](https://help.browzwear.com/en/articles/13066102-deployment)
- VStitcher-CLI "enables automated, headless garment processing" (rendering, asset export, colorways/materials). Simulation states are part of the workflow, but the page does not describe server hardware, DXF import or GLB export — [Browzwear: VStitcher Engine vs CLI](https://help.browzwear.com/en/articles/13553151-how-to-start-working-with-vstitcher-engine-vs-cli)
- API access is limited to authorized users through support. No public pricing was found — [browzwear.com/api](https://browzwear.com/api)
- A third-party rendering integration (Trapdoor) is built on the Browzwear API — [Browzwear blog](https://browzwear.com/blog/trapdoor-vstitcher-integration); [PRWeb](https://www.prweb.com/releases/trapdoor-creative-integrates-with-browzwear-to-revolutionize-rendering-811513981.html)
- Agency tips on working with the Browzwear API — [Theodo blog](https://blog.theodo.com/2023/04/browzwear-tips-and-tricks)
- When converting from Browzwear for other tools, excluding the avatar cuts polycount and file size, while garment thickness or "inside" settings raise polycount — [Adobe Substance/Sunrise guide](https://helpx.adobe.com/sunrise/meshes/convert-to-supported/browzwear.html)

**Style3D**
- The Style3D SDK simulation engine is built on CUDA and runs only on Nvidia GPUs. The help page has a "Download and Apply for an Account" section, so access is gated — [Style3D Simulator help: Configuration Requirement](https://help.style3d.com/simulator/en/3121)
- Style3D Cloud offers multi-user editing "powered by patented GPU-based cloth simulation" with cloud rendering (vendor marketing) — [Style3D Cloud](https://www.style3d.com/products/cloud)
- Style3D Studio (desktop) imports DXF patterns. Known issues include deformed pieces, fixed by unchecking "Optimize All Curve Points", and "Pattern is too large!" errors caused by seam-allowance problems — [Style3D help: DXF import](https://help.style3d.com/studio/en/4152/9309/cbc7); [Style3D help](https://help.style3d.com/studio/en/4152/9309/1023)
- Studio exports GLB and OBJ from the GUI — [Style3D help: OBJ import/export](https://help.style3d.com/studio/en/c2c8/6cc0/60d0/fae0); [Style3D help](https://help.style3d.com/studio/en/4152/534e/ff11/bc27)
- A third-party directory claims a public API for "Style3D AI". This is unverified on official pages — [Stork.ai](https://www.stork.ai/en/style3d-ai)

**Tukatech TUKA3D**
- TUKA3D is professional 3D design and virtual sampling software. Its "SMARTqueue" add-on offloads draping, rendering and exporting to a "mini render farm", which is server/batch simulation — [Tukatech: SMARTqueue](https://tukatech.com/news/tukatech-unveils-tuka3d-smartqueue); [TUKA3D](https://tukatech.com/tuka3d/)
- Tukatech has a "pattern-based virtual fitting room" where shoppers try clothing on personalised 3D avatars — [just-style](https://www.just-style.com/newsletters/tukatech-fashion-virtual-shopping)
- TUKAcad 2026 is advertised "from $19/mo" in the site banner — [tukatech.com](https://tukatech.com/tuka3d/)

**Bandicoot**
- Bandicoot Imaging's INDIKON 3D is a cloud fabric-digitisation system, not a garment simulator — [The Mills Fabrica](https://www.themillsfabrica.com/?p=54731)

**Vntana (3D asset CMS and optimisation)**
- The optimisation engine is sold on AWS Marketplace with usage-based pricing. It accepts 30+ 3D formats and converts them to web and AR formats — [AWS Marketplace](https://aws.amazon.com/marketplace/pp/prodview-ooio3bidshgy4)
- The Shopify app is free to install with usage-based charges — [Shopify App Store](https://apps.shopify.com/vntana-platform)
- TrustRadius lists editions from $500 to $3,000. An aggregator lists a free tier plus paid tiers from $15/mo. These sources conflict — [TrustRadius](https://www.trustradius.com/products/vntana-automated-3d-cms-for-3d-and-ar-e-commerce/pricing); [Toolradar](https://toolradar.com/tools/vntana)
- Vntana has a Blender plugin for enterprise asset management — [PRWeb](https://www.prweb.com/releases/vntana-eliminates-manual-3d-workflows-with-blender-plugin-for-enterprise-3d-visualization-and-asset-management-302753520.html)

**Showrooms and configurators**
- Obsess builds browser-based 3D virtual stores for mobile and desktop with checkout, and has built 300+ stores (including Ralph Lauren, Tommy Hilfiger, Dior and Diesel). Infinite Reality acquired it in January 2025. "Ava by Obsess" is its self-serve store builder — [CB Insights](https://www.cbinsights.com/company/obsess); [Retail Dive](https://www.retaildive.com/news/ava-by-obsess-metaverse-virtual-store-builder/646987); [Shopify app](https://apps.shopify.com/obsessvr-experience); [TextilWirtschaft](https://www.textilwirtschaft.de/fashion-management/trend-virtuelle-laeden-show-im-showroom-136166)
- Emersya (Montpellier) provides 3D/AR viewers and configurators embedded on 1,000+ retailer sites — [CB Insights compare](https://www.cbinsights.com/compare/emersya-vs-obsess)

**Fit and size recommendation (no garment drape)**
- 3DLOOK YourFit matches body measurements against product data. Shopify tiers: Trend Setter $999/mo (size recommendation only), Muse $1,500/mo, and a $1,750/mo tier adding try-on (25 variants), each with a $1,000 onboarding fee. Non-Shopify stores integrate by widget or API — [Shopify App Store](https://apps.shopify.com/yourfit-by-3dlook); [Shopify (nb locale)](https://apps.shopify.com/yourfit-by-3dlook?locale=nb); [3DLOOK](https://3dlook.ai/yourfit/)

**Image-based try-on**
- Google Vertex AI offers a Virtual Try-On model (`virtual-try-on-preview-08-04`, `virtual-try-on-001`) with a limit of 50 requests/min/project. Pricing sits under Imagen on the Vertex pricing page — [Google Cloud docs](https://cloud.google.com/vertex-ai/generative-ai/docs/models/imagen/virtual-try-on-preview-08-04?hl=en); [Virtual Try-On API ref](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/model-reference/virtual-try-on-api?hl=en); [Virtual Try-On 001](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/imagen/virtual-try-on-001)
- Third-party listings put `virtual-try-on-001` at $0.06/image and say it is scheduled for deprecation on 2027-03-15. This is not verified on Google's page — [Maxim Bifrost model library](https://www.getmaxim.ai/bifrost/model-library/compare/vertex_ai/virtual-try-on-001); [cloudprice.net](https://cloudprice.net/models/google-virtual-try-on-1)
- Google Labs Doppl (launched June 2025) was a consumer try-on app supporting tops, bottoms and dresses. Google is shutting it down on 30 April 2026 because try-on "now runs on product listings and image results across Google" — [Google blog](https://blog.google/technology/google-labs/doppl/); [Google Labs support](https://support.google.com/labs/answer/16537062?hl=en); [TechCrunch](https://techcrunch.com/2025/06/26/google-launches-doppl-a-new-app-that-lets-you-visualize-how-an-outfit-might-look-on-you)
- IDM-VTON code and checkpoints are CC BY-NC-SA 4.0 (non-commercial) — [GitHub yisol/IDM-VTON](https://github.com/yisol/IDM-VTON); [HF model card](https://huggingface.co:443/yisol/IDM-VTON/blob/main/README.md)
- The OOTDiffusion HF model card lists CC BY-NC-SA 4.0. A commercial-licence inquiry on HF had no visible answer — [HF OOTDiffusion](https://huggingface.co:443/levihsu/OOTDiffusion/blob/main/README.md); [HF discussion #25](https://huggingface.co/levihsu/OOTDiffusion/discussions/25)
- CatVTON is CC BY-NC-SA 4.0, verified via an HF mirror rather than the upstream repo — [HF camenduru/CatVTON](https://huggingface.co/camenduru/CatVTON/blob/main/README.md)
- FASHN says most popular open VTON models carry non-commercial CC licences and that commercial licences must be negotiated (vendor blog from a competing API provider) — [FASHN blog](https://fashn.ai/blog/so-you-want-to-build-a-virtual-try-on-app-a-developers-guide-to-not-getting)

**Discontinued or changed products**
- Ready Player Me was acquired by Netflix (Dec 2025) and announced it would wind down its services, including its online avatar creator, on 31 Jan 2026. After that its API/SDKs stop working — [TechCrunch](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/); [Genies (competitor)](https://genies.com/blog/ready-player-me-shutdown). A competitor post (Avatar SDK, Aug 2026) gives a different timeline — [Avatar SDK](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)
- Google Doppl shuts down on 30 Apr 2026 (see above).

### Inferences
- The industry pattern is "simulate offline, ship a baked mesh." No vendor exposes in-browser pattern-to-drape simulation. A Next.js + three.js app that drafts patterns is either the simulator itself or must send patterns to a GPU/desktop worker.
- In practice, the professional APIs (Browzwear CLI/plugins, the gated Style3D SDK, CLO-SET's file API) automate a licensed desktop or GPU install. They are not pay-per-call SaaS draping. All are gated behind sales or enterprise access.
- The common open-source diffusion VTON models are non-commercial. A commercial app needs a paid API (Google Vertex, FASHN, etc.) or a negotiated licence.

### Gaps
- Not reached: Optitex/EFI web or API status, Threekit pricing/architecture, Zakeke 3D pricing, Treedis, Sizer, Bold Metrics, Revery.ai, Zeekit (believed to be Walmart-acquired in 2021, unverified here), Style3D Studio "web" edition, CLO-SET V2 endpoint list, and the CLO API (the desktop Python/C++ plugin SDK). Each needs a direct vendor-page check.
- Official Google Vertex try-on price not verified. Vntana pricing sources conflict.

## 2. Is there an API/SDK that accepts 2D pattern pieces (DXF-AAMA/ASTM) and returns a draped 3D garment?

### Takeaway
Not as a public cloud API. DXF import followed by simulation and GLB export exists in desktop tools (Style3D Studio documented here). It can be automated through scriptable desktop or engine SDKs: Browzwear's Python API and VStitcher-CLI, Style3D's gated CUDA SDK, and Tukatech SMARTqueue batch draping. All of these need a vendor licence and a GPU machine you run yourself. No self-serve "POST DXF → GET GLB" service was found.

### Cited Findings
- Style3D Studio imports DXF patterns and exports GLB, but documentation covers only the GUI. DXF "flavour" matters, and generic CAD DXF may be misread — [Style3D help: DXF import](https://help.style3d.com/studio/en/4152/9309/cbc7); [Style3D help: third-party garment files](https://help.style3d.com/studio/en/4152/f7e8/c8bb)
- The Style3D SDK simulation engine (CUDA/Nvidia only) requires applying for an account — [Style3D help](https://help.style3d.com/simulator/en/3121)
- Browzwear VStitcher-CLI provides headless garment processing and asset export. Its Sample Plugin covers "geometry, patterns and layout operations", but DXF import and GLB export through the CLI were not confirmed in docs — [Browzwear help](https://help.browzwear.com/en/articles/13553151-how-to-start-working-with-vstitcher-engine-vs-cli); [VStitcher CLI tips](https://help.browzwear.com/en/articles/13553182-vstitcher-cli-tips-tricks)
- The CLO-SET API handles file upload/download and conversion to the viewer format only. It does not simulate — [CLO-SET API](https://style.clo-set.com/docs/closetapi)
- Tukatech SMARTqueue batches draping and exporting on a "mini render farm" — [Tukatech](https://tukatech.com/news/tukatech-unveils-tuka3d-smartqueue)

### Inferences
- For a small team, the realistic options are:
  - (a) build simulation themselves, in-browser (WebGPU/WASM XPBD on a low-res mesh) or on a server, using open tools such as Blender cloth or a GPU solver behind a job queue;
  - (b) license a desktop DPC tool and script it (Browzwear Python/CLI, Style3D SDK) on a Windows/Nvidia worker, with enterprise pricing and terms that may forbid SaaS resale;
  - (c) skip 3D for consumer try-on and use a 2D image-based API.
- The app's existing DXF-AAMA export is a sensible interchange format, since Style3D and the other DPC tools import DXF.

### Gaps
- Not checked: the CLO desktop API (plugin SDK) and whether CLO offers server/headless licensing; the Seamly2D → Blender pipelines; Optitex's API.

## 3. How are multiple sizes and avatars handled?

### Takeaway
None of the sources reached document the multi-size strategy in detail. The evidence points to per-size, per-avatar offline simulation and export (batch "render farm" draping, headless CLI). Image-based try-on avoids the problem by conditioning on a user photo.

### Cited Findings
- Tukatech's batch queue handles draping, rendering and exporting jobs, which suits pre-simulating many size/avatar combinations — [Tukatech](https://tukatech.com/news/tukatech-unveils-tuka3d-smartqueue)
- Browzwear VStitcher-CLI automates headless processing, including colorways and asset export — [Browzwear help](https://help.browzwear.com/en/articles/13553151-how-to-start-working-with-vstitcher-engine-vs-cli)
- Tukatech's virtual fitting room is pattern-based on personalised avatars — [just-style](https://www.just-style.com/newsletters/tukatech-fashion-virtual-shopping)
- 3DLOOK separates size recommendation (measurements vs product data) from visual try-on — [3DLOOK](https://3dlook.ai/yourfit/)

### Inferences
- For a T-shirt drafting app, a likely architecture is to pre-drape a small grid (sizes × a few avatar shapes) per pattern on a server, or to simulate quickly in-browser at low resolution on demand. Morph-target blending between pre-draped sizes is plausible but undocumented by these vendors.

### Gaps
- No vendor documentation found on morph targets or on-demand re-simulation per shopper.

## 4. Example production numbers (GLB size, polycount, time-to-drape, GPU)

### Takeaway
Few hard numbers are public. The available numbers are a CLO-SET conversion time of 10-20 s, a Style3D mobile threshold of about 5 MB per product with 2K textures, a Shopify target of about 4 MB, and CUDA/Nvidia GPUs required by the Style3D SDK.

### Cited Findings
- CLO-SET converts zprj to the web-viewer format in about 10-20 s — [CLO-SET API](https://style.clo-set.com/docs/closetapi)
- Style3D (vendor blog) says 2K textures with normal and roughness maps suffice for apparel e-commerce, and cites about 5 MB per product as a mobile threshold reached through compression and decimation — [Style3D blog](https://www.style3d.com/blog/?p=16782)
- Shopify targets about 4 MB total for 3D models at the lowest polycount that keeps detail — [Shopify](https://www.shopify.in/blog/3d-models-video)
- The Style3D SDK needs an Nvidia CUDA GPU — [Style3D help](https://help.style3d.com/simulator/en/3121)
- For comparison (footwear, not apparel), one spec recommends about 30k triangles per shoe — [Power.xyz](https://power.xyz/resources/support/doc/3d-asset-specs/)

### Inferences
- A budget of about 5 MB GLB with Draco/meshopt geometry, KTX2 2K textures and on the order of tens of thousands of triangles per garment matches these figures.

### Gaps
- No vendor-published time-to-drape or server GPU specs for production try-on were found.

## 5. Open/standard formats (glTF/GLB, USDZ, U3M, DXF-AAMA/ASTM, ISO 8559-1, ISO 18825, 3D Retail Coalition)

### Takeaway
glTF/GLB is the web delivery standard. The 3D Retail/Commerce guidance comes from Khronos's 3D Commerce group, which gives principles (smallest file size, PBR, KTX textures) rather than apparel-specific numeric limits. DXF is the pattern interchange format that DPC tools import.

### Cited Findings
- Khronos 3D Commerce real-time asset guidelines v1.0 say to build at the smallest file size without noticeable quality loss. Textures and materials usually dominate file size more than geometry, and PBR is recommended — [3DC Asset Creation guidelines (GitHub)](https://github.com/mlimper/3DC-Asset-Creation/blob/main/asset-creation-guidelines/RealtimeAssetCreationGuidelines.md); [Khronos 3D Commerce](https://www.khronos.org/gltf/3dcommerce/)
- KTX textures reduce file size and GPU memory — [Khronos glTF](https://www.khronos.org/Gltf)
- DXF pattern imports are flavour-sensitive in Style3D — [Style3D help](https://help.style3d.com/studio/en/4152/9309/cbc7)
- CLO's GLB export loses some material types (knit) — [CLO community](https://support.clo3d.com/hc/en-us/community/posts/39221825767321-How-to-export-knit-as-glb)

### Inferences
- Use GLB (with KHR_draco or meshopt and KHR_texture_basisu) as the app's delivery format, and keep DXF-AAMA/ASTM as pattern I/O. Considering U3M for fabrics is reasonable, but it is unverified here.

### Gaps
- Not verified in this pass: U3M/U3MA (Vizoo/Swatchbook) spec, ISO 8559-1 and ISO 18825 details, USDZ conversion pipelines, and the 3D Retail Coalition's own publications.
