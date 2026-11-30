# UI/UX of Leading 3D Fashion CAD Studios (CLO3D, Marvelous Designer, Style3D Studio, Browzwear VStitcher/Lotta)

Research note on method and sources: the official CLO and Marvelous Designer manuals (support.clo3d.com and support.marvelousdesigner.com, both Zendesk) returned HTTP 403 when fetched directly. The Style3D help centre pages for "Instruction of 2D/3D Window" are video pages with no body text. So the CLO and MD findings come from search-result extracts of the official pages, official release notes, a CLO shortcut-guide PDF mirrored on SlideShare, and educator or tutorial pages. Browzwear help-centre articles and Style3D text pages could be fetched directly. Unless stated otherwise, everything below is taken from the cited sources and is not recalled from memory.

## 1. Screen layout: windows, panels, docking, workspaces/modes

### Takeaway
All four products use the same basic layout: a **3D Garment window and a 2D Pattern window side by side** (CLO and MD split the screen roughly in half), a **toolbar in each window**, a **library/asset browser**, an **Object Browser** listing scene items, and a **context-sensitive Property Editor**. Each product also has a top-level **mode/workspace switcher** that swaps toolsets for a stage of the job: CLO's mode selector at top right (Simulation, Colorway, Modular, etc.), Browzwear's Workspace selector at top left (Animation, Colorways, Fold & Hang, 3D Review), and Style3D's ribbon tabs (File/Home/Assets/Tools). 2025–2026 releases moved toward customizable, savable layouts and toolbars.

### Cited Findings
**CLO3D / Marvelous Designer (same vendor, same layout heritage)**
- The interface is built around a 3D Garment window ("arranging and draping garments") and a 2D Pattern window ("Create, edit, and add elements like patterns, sewing, and topstitches"). — [CLO interface overview via search extract; SlideShare CLO manual](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255)
- An MD course describes the default screen as "divided by half where we have the 2D pattern window and the 3D pattern window." — [Lynda/LinkedIn Learning, MD interface intro](https://origin-www.lynda.com/Marvelous-Designer-tutorials/Introduction-software-interface/2825488/2400436-4.html)
- The 2D toolbar, 3D toolbar and a vertical **View Toggle toolbar** (display toggles such as sewing lines, seam allowance, grainline, annotations, rulers, arrangement points) are the main screen elements. — [CLO manual excerpt via search, SlideShare](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255); [CLO Help "Show 2D Sewing"](https://support.clo3d.com/hc/en-us/articles/360011148874)
- **Object Browser** lists the items used in the garment (fabrics, buttons, etc.). The **Property Editor** edits the properties of the current selection, and its contents change with what is selected. The **Library** gives access to default avatars and commonly used folders. — [CLO Creator's Field Guide Spring 2022 (Scribd copy)](https://www.scribd.com/document/782797635/CFG-Spring-2022)
- Default placement per an educator: Object Browser at the far right, Property Editor at the bottom right. Clicking an object shows its details in the Property Editor. — [LemonLeePatternMaking, Intro to CLO 3D (Skillshare)](https://www.skillshare.com/en/classes/intro-to-clo-3d-garment-pattern-making-in-3d/1419685909)
- The CLO Property Editor article covers what appears for patterns, sewing lines, fabrics, buttons, avatars and simulation settings. CLO has a "Window Layout" section under Configurations. — [CLO Help Configurations](https://support.clo3d.com/hc/en-us/sections/115000089187-Configurations); [CLO Help article 115004877468](https://support.clo3d.com/hc/en-us/articles/115004877468)
- The **Library** window opens from the "LIBRARY" tab at the upper left and closes with a "←" at its upper right. The **mode selector** sits at the upper right and is switched to "SIMULATION" for draping. — [styly.cc CLO beginner tutorial](https://styly.cc/tips/clo_awai_simulation1/)
- CLO has seven modes, including Colorway and Modular. Modular is the mode for combining and transforming Modular Configurator block patterns. — [styly.cc CLO intro](https://styly.cc/tips/clo_awai_install/)
- CLO 2025.0 redesigned the Library Window. 2025.2 made the Library Window dockable ("Dock the Library Window to freely customize your workspace"). 2025.0 started saving 3D/2D display settings with the project file. — [CLO "New in 2025.1" / Newsroom notices via search](https://support.clo3d.com/hc/en-us/articles/48549969594905); [CLO Newsroom](https://clo3d.com/en/resources/notices/1158)
- CLO 2026.x added **menu search**, an improved **context menu**, **toolbar customization**, a **Pattern Information window** (key properties plus a per-pattern revision history) and a **2D Grading Review** window that compares sizes side by side. — [CLO "New in 2026.0"](https://support.clo3d.com/hc/en-us/articles/59635504938777)
- MD 2025.0 UI overhaul: Object Browser changed to a **tab format**. A Graphic Style Browser was added. The Sculpt window was merged into the 3D window. Users can save and load **custom UI layouts**. Windows open from Main Menu ▶ Window, and any window can be switched to another type from a dropdown at its top centre. Workspace views show up to **four windows**. **Alt+W** toggles full screen for the selected window. — [MD "UI Changes (Ver 2025.0)"](https://support.marvelousdesigner.com/hc/en-us/articles/47358126161177-UI-Changes-Ver-2025-0) (via search extract)
- MD 2026.1 added options to customize the position and visibility of tools in the 2D and 3D toolbars. — [CG Channel, MD 2026.1](https://www.cgchannel.com/2026/08/clo-virtual-fashion-releases-marvelous-designer-2026-1/)
- Right-clicking in either the 3D or 2D window opens a context pop-up menu for what is under the cursor (3D background, avatar, pattern, line/point, seam line). — [CLO manual excerpt via search](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255)

**Style3D Studio**
- The interface consists of a **Toolbar** ("contains all editing tools in the software"), which has four tabs: **File, Home, Assets, Tools**; a **2D Window**; a **3D Window**; an **Object Browser** ("manage all files within the 3D scene"); a **Property Editor** (property values of the selection); a **Status Bar** (current function plus operation prompts); and a **Calculator**: global numeric input fields accept arithmetic expressions. — [Style3D Studio Help: User Interface](https://help.style3d.com/studio/en/c4905/c74f)
- The official video index lists separate lessons for "Home Bar_Select&Move", "Home Bar_Edit Curve to Fix Pin", "Home Bar_Edit Avatar & Garment Measure", "Assets Bar", "Tools Bar", "Object Browser", "Property Editor", "2D Window" and "3D Window". This confirms a ribbon-style toolbar (Home / Assets / Tools) above the 2D and 3D windows. — [Style3D Help: Instructions of Software](https://help.style3d.com/studio/en/1a3c/80083)
- The first-project guide calls the tab "Start" rather than "Home" (a naming inconsistency between versions). The **Simulate** button sits above the 3D window. Avatars are swapped from the **Resource Library**. — [Style3D Help: Complete Workflow for the First Project](https://help.style3d.com/studio/en/83553/2a61e)
- Help Q&A pages exist for "How to display only 3D/2D windows", icon-only menu bars, light mode, and restoring the default layout. These suggest a configurable, dockable layout. — [Style3D Help Q&A](https://help.style3d.com/studio/en/4152/4cb0)

**Browzwear VStitcher / Lotta**
- The **Workspace selector** is at the far left of the **Main toolbar** and shows the active workspace. Workspaces include **Animation**, **Colorways**, **Fold & Hang** and **3D Review**. Each changes the toolbar icons. — [Browzwear Help: Main toolbar](https://help.browzwear.com/hc/en-us/articles/5095643311769)
- Main toolbar, left to right (as documented): Open (with a recent-files dropdown), Save, Undo/Redo/**History** (jump back to any point in the action list; from 2024.2, action names appear next to Undo/Redo in the Edit menu), **Integrated Search** of the help centre (Ctrl/Cmd+I), Render dropdown (Render, Create Tech Pack, Print to File), Upload to Stylezone, **Tools** (Select, Texture, Stitch, Assign, Insert, Pen — each with a "Horizontal Contextual Menu"), Annotations pane (with an unread badge), **Arrange mode**, **Size selector**, **Snapshot selector**, **Colorways selector**, **Prepare mode**, **Simulation**, and 3D styling tools. — [Browzwear Help: Main toolbar](https://help.browzwear.com/hc/en-us/articles/5095643311769)
- The orientation course covers the main menu, main toolbar, 2D and 3D windows, **resource tabs** and the home workspace. — [Browzwear University orientation course](https://university.browzwear.com/orientation-course)
- **3D Review workspace** (since 2021.3.1) shows multiple 3D windows side by side to compare sizes, avatars and snapshots. It is VStitcher-only and not in Lotta. — [Browzwear Help via search](https://help.browzwear.com/hc/en-us/articles/4921647265561)
- 3D window: **Tab** with the mouse over the 3D window maximizes it (Tab again restores). The window can be detached from the main UI. A **navigation toolbar** sits on the right side (Left, Right, Up, Down, Zoom in/out, Reset view). A **3D window toolbar** across the top has tension map, pressure map, 3D measuring tape, **Fast mode** (temporarily sets all pieces' grid size to 1 for faster simulation), Arrange, V-Ray preview, avatar pose dropdown, front/right/back/left view buttons plus a custom-views dropdown, and detach/reattach. Navigation can be Browzwear-style or **Maya-style** (Alt-based), set in Preferences. **Focus mode** is entered by right-clicking the avatar or garment. — [Browzwear Help: 3D window](https://help.browzwear.com/hc/en-us/articles/4921641889945)
- Light or dark UI is chosen in Preferences, and the app must restart to apply it. — [Browzwear Help via search](https://help.browzwear.com/hc/en-us/articles/4921537644441)

### Inferences
- The shared convention is a dual 2D|3D canvas as the main workspace, a selection-driven inspector on the right, a scene tree (Object Browser), and an asset library that can be collapsed. Fashion-Lab's studio should keep both canvases visible at once by default, with a hotkey to maximize either one (MD Alt+W, Browzwear Tab).
- Stage-based modes or workspaces (draping, colorways, animation, grading or review) are the main way these apps keep toolbars small. Each mode swaps the toolbar contents instead of adding more toolbars.
- The 2025–2026 trend across CLO and MD is toolbar customization, menu search and savable layouts. Power users expect these.

### Gaps
- I could not fetch the full official list of CLO modes. The commonly cited set (Simulation, Animation, Modular, Printing/Print Layout, Grading, UV Editor, Colorway, etc.) is confirmed here only for Simulation, Colorway and Modular, plus a "seven modes" count. The exact default split ratios (pixel or percent) are not documented in any fetched source.
- Exact default positions of Style3D's Object Browser and Property Editor were not stated in text (only shown in screenshots).

## 2. Tool organization (2D pattern window and 3D window)

### Takeaway
CLO and MD put **pattern drafting, editing and sewing tools in the 2D toolbar** and **draping and manipulation tools (select/move, pin, simulate, arrangement points) in the 3D toolbar**. Related tools are grouped into flyout sub-menus under one icon. Each core tool has a single-letter hotkey. Browzwear instead uses one main toolbar of six tool families (Select, Texture, Stitch, Assign, Insert, Pen), each with a horizontal contextual sub-toolbar. Style3D uses ribbon tabs.

### Cited Findings
- **CLO default shortcut map** (from a CLO shortcut guide PDF):
  - **2D Pattern:** Transform Pattern **A**, Edit Pattern **Z**, Edit Curve Point **V**, Add Point / Split Line **X**, Trace **I**.
  - **Drafting:** Polygon **H**, Rectangle **S**, Circle **E**, Internal Polygon/Line **G**, Internal Circle **R**.
  - **Sewing:** Edit Sewing **B**, Segment Sewing **N**, Free Sewing **M**.
  - **Draping (3D):** Select/Move **Q**, Pin **W** (hold W and click a pattern in 3D), Show/Hide Avatar **Shift+A**, Show/Hide Arrangement Points **Shift+F**, Show/Hide 3D Pattern **Shift+Q**, Show/Hide All 3D Patterns **Shift+W**, Reset 3D Arrangement (Selected) **Ctrl+F**.
  - **Copy:** Mirror Paste **Ctrl+D**, Symmetric Pattern (with Sewing) **Ctrl+C then Ctrl+R**.
  - **Other:** Undo Ctrl+Z, Redo Ctrl+Y, Show/Hide Library **Y**, Freeze/Unfreeze **Ctrl+K**, Strengthen/Unstrengthen **Ctrl+H**.

  — [CLO Shortcut Guide PDF (SlideShare mirror)](https://www.slideshare.net/slideshow/clo3d-shortcutguidepdf/266025230)
- Tool hotkeys show on hover tooltips and can be rebound under Settings ▶ User Settings ▶ Shortcuts (including separate Context Menu ▶ 3D Garment / 2D Pattern sections). — [CLO community: Setting shortcut key for some tools](https://support.clo3d.com/hc/ko/community/posts/4408508317721-Setting-shortcut-key-for-some-tools)
- **Transform Pattern (A)** selects, moves, scales and rotates whole pieces in 2D. Segments and points cannot be selected with it; **Edit Pattern** is required for those. Clicking Edit Pattern opens a sub-menu of other 2D tools (flyout grouping). The **Edit POM** tool is in the 2D toolbar for parametric patterns. — [CLO manual and community via search](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255)
- CLO 2025.1 **Seamless Blocking** (sections a pattern into fabric zones without cutting) sits under the 2D toolbar's **Internal Polygon** tool group. 2025.1 also added 2D Snapshot styling of segments and 1–5 decimal places. 2025.2 added **notch grading** (view and edit notches per graded size) and precise numeric graphic placement. — [CLO New in 2025.1](https://support.clo3d.com/hc/en-us/articles/48549969594905); [CLO Newsroom](https://clo3d.com/en/resources/notices/1158)
- The **Segment Sewing** tool has a modifier shortcut for creating **M:N** sewing lines (several segments to several segments). It is documented as a 3D tool as well as a 2D tool. — [CLO Help: [3D Tool] Segment Sewing](https://support.clo3d.com/hc/en-us/articles/360001771047--3D-Tool-Segment-Sewing)
- MD 2025.0 added **Auto Sewing**. 2025.1 added a beta **Pattern Drafter** in the 2D menu that generates a shirt pattern from body measurements, keywords or flat sketches. 2025.2 added a **Pleat tool** (knife, box, accordion pleats, adjustable without recomputing earlier steps). 2026.0 added a **3D Pencil** in the 3D toolbar: draw pattern outlines directly on the avatar; activating it opens a Sketch dialog and switches to the front view. 2026.1 added a Brush Pinching option and an experimental **Seamline Rip** tool. — [MD 2025 New Feature List](https://support.marvelousdesigner.com/hc/en-us/articles/47358120307353-Marvelous-Designer-2025-0-2025-1-2025-2-New-Feature-List); [Digital Production MD 2025.1](https://digitalproduction.com/2025/08/21/marvelous-designer-2025-1-draw-wash-repeat/); [CGPress MD 2025.2](https://cgpress.org/archives/marvelous-designer-2025-2-introduces-improved-animation-controls-trim-conversion-fbx-export-metahuman-support-and-a-new-pleat-tool.html); [Digital Production MD 2026.0](https://digitalproduction.com/2026/04/15/marvelous-designer-2026-0-adds-3d-pencil-and-lacing/); [Digital Production MD 2026.1](https://digitalproduction.com/2026/08/25/marvelous-designer-2026-1-rips-seams/)
- **Style3D** has four sewing modes: **Line Sewing, Free Sewing, Polyline Sewing, Polyline Free Sewing** (beginners mainly use the first two). Right-clicking a sewing line offers **Reverse Sewing Line**. Hold **Shift** to select multiple segments. — [Style3D: Complete Workflow for the First Project](https://help.style3d.com/studio/en/83553/2a61e)
- Style3D Home bar tool groups (from lesson titles): Select & Move; Edit Curve … Fix Pin; Edit Avatar & Garment Measure. Separate Assets and Tools bars. The Pattern section covers grouping pieces, aligning pieces for tidy 2D layout, display order, and **locking** pieces. — [Style3D: Instructions of Software](https://help.style3d.com/studio/en/1a3c/80083); [Style3D Help: Pattern](https://help.style3d.com/studio/en/d2d78/7ae53)
- **Browzwear** tool families: Select, Texture, Stitch, Assign, Insert, Pen, each with a "Horizontal Contextual Menu" of sub-tools. **Stitch** sews with single or multi-stitching. **Texture** drags materials within a piece; seam materials can be dragged along the seam in the 2D or 3D window. 3D stitching uses the same technique as 2D stitching, but you click edges in the 3D window. — [Browzwear Help: Main toolbar](https://help.browzwear.com/hc/en-us/articles/5095643311769); [Browzwear Help via search](https://help.browzwear.com/hc/en-us/articles/4921626456857)
- VStitcher 2025.3.0 introduced **Auto Arrange & Stitch** (beta), and 2026.2.1 extended Auto Stitch with ruler support. — [VStitcher 2025.3.0 Release Notes](https://help.browzwear.com/en/articles/13252016-vstitcher-2025-3-0-release-notes); [VStitcher 2026.2.1 Release Notes](https://help.browzwear.com/en/articles/16992808-vstitcher-2026-2-1-release-notes)

### Inferences
- CLO's single-letter hotkey layout is mnemonic and positional. The left-hand keys Q/W/A/Z/X/V/B/N/M cover select/pin/transform/edit/split/curve/sewing, so the right hand stays on the mouse. Fashion-Lab should copy this convention (or offer a CLO-compatible keymap) because many professional users come trained on CLO.
- Splitting "Transform Pattern" (whole piece) from "Edit Pattern" (points/segments) is a core convention that avoids selection ambiguity.
- Auto-sewing and auto-arrange are now offered by all vendors (MD 2025.0, VStitcher 2025.3). Manual segment sewing remains the precise fallback.

### Gaps
- No fetched source listed the complete CLO 2D toolbar flyout groupings (for example, which tools sit under Edit Pattern versus Polygon), or the exact names of offset/notch/fold/dart tools in current versions.
- Shortcut sources are a mirrored PDF of uncertain version. Bindings may differ in 2025–2026 builds.

## 3. 2D↔3D synchronization and feedback loop

### Takeaway
Editing in 2D updates the 3D garment. In CLO and MD this happens live and continuously while simulation is on. Simulation is a global **on/off toggle bound to Space** in CLO, MD and Style3D, shown by the icon state (CLO: grey = off, blue = on). Sewing lines and selections appear in both windows. Some 2D operations turn simulation off and require re-simulating.

### Cited Findings
- Pressing **Space** toggles simulation on and off in CLO. The Simulation icon is grey when off and blue when on. Some 2D edits automatically switch simulation off, so you have to re-simulate. Edits in the pattern window carry through to 3D, and the 3D view refreshes continuously as a pattern is adjusted. — [Tutorial sources aggregated via search, incl. Skillshare Quick Start Guide to CLO3D](https://www.skillshare.com/en/classes/quick-start-guide-to-clo3d/640021283) (secondary sources)
- "All sewing functions are performed and edited in the 2D Pattern window." Sewing lines are displayed in both 2D and 3D. — [CLO manual excerpt via search](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255)
- A CLO community thread reports that "3D state lost after using the 2D reset pattern along grainline." Certain 2D operations reset the 3D arrangement or drape. — [CLO community](https://support.clo3d.com/hc/en-us/community/posts/10019010039193-3D-state-lost-after-using-the-2D-reset-pattern-along-grainline)
- Style3D: click **Simulate** above the 3D window or press **Spacebar**. Click Simulate again to stop once the garment settles. Use 15–20 mm particle spacing for quick previews, then 5–10 mm with **Precise Simulation** for realistic wrinkles. If meshes penetrate, pause, drag the piece outward and restart. — [Style3D First Project](https://help.style3d.com/studio/en/83553/2a61e)
- Browzwear separates the stages explicitly: **Arrange mode** must come before **Prepare mode**, which checks piece placement and stitching accuracy; then **Simulation** starts or ends the 3D sim, with an "undress" option after simulation. **Fast mode** in the 3D toolbar sets grid size to 1 for faster simulation. — [Browzwear Help: Main toolbar](https://help.browzwear.com/hc/en-us/articles/5095643311769); [Browzwear Help: 3D window](https://help.browzwear.com/hc/en-us/articles/4921641889945)
- CLO has Hi-Res Garment / Low-Res Garment commands (a quality toggle) and Freeze/Strengthen (Ctrl+K / Ctrl+H) to control which pieces simulate. — [CLO Shortcut Guide](https://www.slideshare.net/slideshow/clo3d-shortcutguidepdf/266025230)
- Browzwear's 3D toolbar has **Tension map** and **Pressure map** toggles for fit feedback. — [Browzwear Help: 3D window](https://help.browzwear.com/hc/en-us/articles/4921641889945)

### Inferences
- Users read the feedback loop as one persistent toggle (Space) plus a coloured icon state, combined with continuous re-draping while editing. Fashion-Lab should expose a single global "Simulate" toggle on Space with a clear on/off state, and should drape live during 2D edits.
- Two-tier quality (fast/coarse while editing, fine for final) is universal: Style3D particle distance, Browzwear Fast mode, CLO Hi/Low-Res. Making the coarse mode the default during edits keeps the loop responsive.
- Freezing pieces (CLO Ctrl+K) and Browzwear's explicit Arrange → Prepare → Simulate stages both help users avoid surprise state loss.

### Gaps
- I found no authoritative source on cross-window selection highlighting colours or seam-line colour coding (for example, CLO's per-seam colour pairs). This is widely seen in screenshots but not confirmed in fetched text.
- No quantitative latency figures for the edit-to-3D update were found.

## 4. Workflow from scratch vs from blocks/templates

### Takeaway
The canonical workflow is the same in every tool: **load avatar → get patterns (draft in 2D, import DXF, or start from a library garment or block) → place pieces using avatar arrangement points → sew → simulate → assign fabric/colorways → add trims/graphics → render/export**. Templates come as library garments (CLO/MD .zpac), CLO's **Modular Configurator** blocks, and AI or auto drafting (MD Pattern Drafter, VStitcher Auto Arrange & Stitch).

### Cited Findings
- CLO beginner flow: set the gizmo to world coordinates and switch the mode to SIMULATION → save the project → open the **Library** and double-click Avatar ▶ Female_Emma.avt → double-click Garment ▶ Female_Tshirts.zpac and confirm the "Pose and size import" dialog → adjust the view (Display ▶ Viewpoint has fixed views, **Focus zoom** on one pattern, and **Overall Expansion** to show all 2D patterns). Mouse: wheel zooms, right-drag rotates the 3D view, middle-drag pans. — [styly.cc CLO tutorial](https://styly.cc/tips/clo_awai_simulation1/)
- Arrangement points on the avatar are used to place pieces quickly and are toggled from the 3D window's View Toggle toolbar (Shift+F). — [CLO manual excerpt via search](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255); [CLO Shortcut Guide](https://www.slideshare.net/slideshow/clo3d-shortcutguidepdf/266025230)
- Style3D first project:
  1. A blank project opens with an avatar loaded.
  2. File ▶ Import ▶ Import DXF File, or drag the DXF into the 2D window. Confirm unit, seam allowance and grainline.
  3. Turn on **Show Arrangement Points**. Select a piece in 2D, then click the matching point on the avatar (front → chest, back → back, sleeve → arm).
  4. Sew by clicking the start and end points of edge A, then edge B.
  5. Press Space to simulate.
  6. Ctrl/Cmd+S saves a .sproj file with an auto thumbnail (autosave is on by default).
  7. Export OBJ/FBX/GLB/U3D-PDF, or Export DXF, or use **Tools ▶ 2D Pattern Snapshot** for PDF/PSD/PNG with dimensions and sewing lines.

  — [Style3D First Project](https://help.style3d.com/studio/en/83553/2a61e)
- CLO **Modular Configurator**: build a style by combining and modifying pattern blocks, and save new patterns back into it. Parts added from the configurator come in with their original fabric and need reassigning before colorways update. — [FutureLearn CLO advanced course summary](https://www.futurelearn.com/info/courses/fashion-technology-an-advanced-guide-to-clo-3d/0/steps/353533); [CLO community: Modular Configurator x Colorways](https://support.clo3d.com/hc/en-us/community/posts/16751729610265-Modular-Configurator-x-Colorways)
- Browzwear's staged toolbar order is itself the workflow guide: Arrange mode → Size selector → Snapshot → Colorways → Prepare mode → Simulation → 3D styling → Render/Tech Pack. — [Browzwear Help: Main toolbar](https://help.browzwear.com/hc/en-us/articles/5095643311769)
- MD 2025.1 Pattern Drafter (beta) generates a shirt pattern from measurements, keywords or flat sketches. MD 2026.0's 3D Pencil drafts outlines directly on the avatar. — [Digital Production MD 2025.1](https://digitalproduction.com/2025/08/21/marvelous-designer-2025-1-draw-wash-repeat/); [Digital Production MD 2026.0](https://digitalproduction.com/2026/04/15/marvelous-designer-2026-0-adds-3d-pencil-and-lacing/)

### Inferences
- In-app "guidance" is mostly structural: toolbar order (Browzwear), mode switching (CLO) and arrangement points. There are few wizards. A Fashion-Lab stepper (Avatar → Pattern → Arrange → Sew → Simulate → Fabric → Colorways → Render) that matches the toolbar order would make this implicit flow explicit for novices.
- Arrangement points (click piece, click body location) are the key ergonomic step between 2D and 3D and should be adopted.

### Gaps
- Trims (buttons, buttonholes, zippers) and graphic/artwork placement workflows were not covered by fetched sources, apart from CLO 2025.2 numeric graphic placement and Browzwear's "Insert" tool family.

## 5. Editing ergonomics (precision, snapping, symmetry, undo, menus, inspector)

### Takeaway
Precision comes from **numeric fields in the Property Editor and right-click dialogs**, with **expression-capable inputs** (Style3D Calculator). Symmetry comes from **Mirror Paste / Symmetric Pattern (with sewing)**, which links pieces. Undo is multi-level, with visible **History** in Browzwear. Right-click context menus are separate for pattern, line/point and seam line.

### Cited Findings
- Style3D global parameter fields accept calculator expressions. — [Style3D User Interface](https://help.style3d.com/studio/en/c4905/c74f)
- CLO: Mirror Paste Ctrl+D; Symmetric Pattern (with Sewing) Ctrl+C → Ctrl+R; separate pop-up menus for Pattern Edit, Pattern, Line/Point and Seam Line. — [CLO Shortcut Guide](https://www.slideshare.net/slideshow/clo3d-shortcutguidepdf/266025230); [CLO manual excerpt](https://www.slideshare.net/slideshow/clo3d-manualpdf/266025255)
- CLO 2025.1 lets users set display precision from 1 to 5 decimal places. 2025.0 added a grading input field that highlights failed areas. — [CLO New in 2025.1](https://support.clo3d.com/hc/en-us/articles/48549969594905); [CLO Newsroom](https://clo3d.com/en/resources/notices/1087)
- Browzwear Undo/Redo plus a **History** list that lets you jump to any step; since 2024.2 the action name is shown beside Undo/Redo. The 3D measuring tape is a toolbar toggle. — [Browzwear Help: Main toolbar](https://help.browzwear.com/hc/en-us/articles/5095643311769); [Browzwear Help: 3D window](https://help.browzwear.com/hc/en-us/articles/4921641889945)
- Style3D Home bar includes "Edit Avatar & Garment Measure" tools. — [Style3D Instructions of Software](https://help.style3d.com/studio/en/1a3c/80083)
- CLO Property Editor contents vary by selection (pattern, sewing line, fabric, button, avatar, simulation settings). — [CLO Help](https://support.clo3d.com/hc/en-us/articles/115004877468)

### Inferences
- Users of these apps expect a context-sensitive inspector, typed numeric input everywhere (ideally accepting math expressions), named undo history, and a mirror/symmetric editing mode.

### Gaps
- Specific snapping behaviour (grid/point/segment snap settings), on-canvas length/angle readouts while dragging, and the exact Property Editor field list for a selected segment were not retrievable from fetched sources.

## 6. Fabric, colorway and material UX

### Takeaway
Fabrics live in the Object Browser and are applied by drag-drop or selection. They are edited in the Property Editor. Colorways are managed in a dedicated **Colorway Editor/mode** (CLO) or **Colorways workspace and selector** (Browzwear), with linked/unlinked material chips so a change can apply to all colorways or only one.

### Cited Findings
- The CLO Colorway Editor lists the project's materials and images, which are selected and edited in the Property Editor. — [FutureLearn CLO course](https://www.futurelearn.com/info/courses/fashion-technology-an-advanced-guide-to-clo-3d/0/steps/353533)
- CLO 7.3 changed the Colorway Editor so that texture and button type became editable per colorway. Fabric chips can be **linked or unlinked** so that one change applies across all colorways or only one. — [CLO: What has changed in the Colorway Editor in CLO 7.3](https://support.clo3d.com/hc/en-us/articles/25444923187097-What-has-changed-in-the-Colorway-Editor-in-CLO-7-3)
- CLO 2025.1 **Seamless Blocking** assigns different fabrics to zones of one pattern without cutting it. — [CLO New in 2025.1](https://support.clo3d.com/hc/en-us/articles/48549969594905)
- Browzwear: a **Colorways selector** on the main toolbar creates and views colorways; there is a dedicated **Colorways Workspace**; the **Texture** tool drags materials within a piece and along seams; **3D Review** compares snapshots side by side. — [Browzwear Help: Main toolbar](https://help.browzwear.com/hc/en-us/articles/5095643311769)
- MD 2025.0 added a Graphic Style Browser tab. — [MD UI Changes 2025.0](https://support.marvelousdesigner.com/hc/en-us/articles/47358126161177-UI-Changes-Ver-2025-0)

### Inferences
- Linked/unlinked material chips per colorway are a key data-model convention: a material slot whose value varies by colorway.

### Gaps
- Side-by-side colorway comparison in CLO (for example, multi-colorway render views) and Style3D colorway UX were not confirmed from fetched sources.

## 7. Onboarding and learning aids

### Takeaway
Onboarding relies on **sample assets in the Library** (avatars plus starter garments such as Female_Tshirts.zpac, and Style3D sample DXFs), **in-app help search** (Browzwear Ctrl+I), **hover tooltips with shortcuts**, a **status bar with operation prompts** (Style3D), and extensive external video and academy content.

### Cited Findings
- CLO Library ships sample avatars and garments (e.g., Female_Emma.avt, Female_Tshirts.zpac). — [styly.cc](https://styly.cc/tips/clo_awai_simulation1/)
- Style3D first-project guide offers sample DXFs in the Studio Library. The Status Bar shows the current function and operation prompts. — [Style3D First Project](https://help.style3d.com/studio/en/83553/2a61e); [Style3D User Interface](https://help.style3d.com/studio/en/c4905/c74f)
- Browzwear **Integrated Search** opens the help centre inside VStitcher (Ctrl/Cmd+I). Browzwear University has an orientation course. The help centre warns that icons change frequently. — [Browzwear Help: Main toolbar](https://help.browzwear.com/hc/en-us/articles/5095643311769); [Browzwear University](https://university.browzwear.com/orientation-course)
- CLO offers an official manual, a tutorial playlist, public workshops, certification and CLO Academy Online. The Creator's Field Guide includes a Tool Index. — [CLO features page](https://www.clo3d.com/en/clo/features); [CLO CFG (Scribd)](https://www.scribd.com/document/782797635/CFG-Spring-2022)
- CLO 2026 added **menu search**. — [CLO New in 2026.0](https://support.clo3d.com/hc/en-us/articles/59635504938777)

### Inferences
- Fashion-Lab should ship sample projects and blocks that open with one double-click, a status-bar hint line naming the active tool and its next step, tooltips that show hotkeys, and a command/menu search palette.

### Gaps
- Interactive in-app tutorials or coach marks were not documented for any of the four products in fetched sources.
