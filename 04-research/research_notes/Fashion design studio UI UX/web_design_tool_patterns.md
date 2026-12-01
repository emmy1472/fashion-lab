# Interface Patterns of Modern Browser-Based Design & CAD Tools (for Fashion-Lab)

Scope: Figma, Canva, Adobe Express, Onshape, Spline, tldraw/Excalidraw, plus NN/g and accessibility guidance. Research done November 2026. Sources are mostly 2024–2025 primary vendor docs and blogs. Where I state a convention from general practitioner knowledge rather than a fetched source, it sits under Inferences and is labelled as such.

## 1. Layout conventions (panels, toolbars, canvas-first, small screens)

### Takeaway
The proven layout is fixed, resizable side panels: navigation/layers on the left and a contextual properties panel on the right, with a compact tool dock and a "minimize UI" escape hatch. Figma's UI3 beta tested floating panels and dropped them because they cramped the canvas and slowed users down. Floating chrome is now kept only for the toolbar and for distraction-free modes.

### Cited Findings
- Figma's UI3 beta floated the navigation and properties panels. For the full rollout Figma returned them to **fixed, resizable panels**. Beta feedback said floating panels "cramped the canvas", let designs peek out distractingly, and moved rulers further from the design. KC Oh: "The nail in the coffin was learning that they slowed people down." The guiding principle was "Speed is a feature." — [Figma blog: Our approach to designing UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- Floating UI survives only in specific modes: Figma Design's **Minimize UI**, Figma Slides grid view, and FigJam by default. **Toolbars float at the bottom of all Figma products.** — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- Minimize UI replaced the older all-or-nothing "Hide UI". It collapses the side panels but keeps tools one step away, and was designed for small and split screens (remote and hybrid work). — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- The UI3 left navigation panel is a linear hierarchy: file name, then branch, then project, then pages and layers. — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- The UI3 properties panel is **contextual**: options depend on the selection, for example component controls appear when a component is selected. After launch, Figma expanded constraints by default and made Auto Layout always show pixel values and resize mode, which reversed some hiding. — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- Figma's help centre says moving design tools to the bottom "frees up more working space on the canvas" and adds AI capabilities through the new Actions menu. — [Figma Help: Navigating UI3 (via search snippet)](https://help.figma.com/hc/articles/23954856027159)
- Users pushed back on the bottom toolbar: it fights top-to-bottom and left-to-right workflows, can block canvas content, and floating-panel spacing negates some of the space gained. They asked for dockable, movable and independently hideable regions. (Anecdotal forum feedback, 2024–25.) — [Figma Forum: UI3 feedback](https://forum.figma.com/t/ui3-feedback/77610/10); [index8](https://forum.figma.com/share-your-feedback-26/ui3-feedback-3058/index8.html)
- Spline's 3D editor layout: sidebar tabs, an **outliner** (nested, searchable object list), stage tabs (Preview | Edit | Code), a tool dock ("+" to add, a Transform tool), share/export controls, right-side **property panels** and the viewport. With nothing selected, the property panels show scene settings (background, lights, fog, sky, shadows). Selecting an object swaps in that object's properties. — [Spline docs: Understanding Spline's UI](https://docs.spline.design/basics/understanding-splines-ui)
- Spline's 2D editor (Hana) uses the same shell: pages and layers, a toolbar down the **left** of the canvas (select, frame, shape, 3D shape, text, comment, vector tools, with Play at the bottom to preview), a properties panel and the canvas. — [Spline docs (search snippet)](https://docs.spline.design/basics/understanding-splines-ui)
- Canva's redesigned ("glow up") editor turned the fixed toolbar under the header into a **quick actions toolbar** that suggests edits based on the selected element. Selecting an image surfaces crop, filters and effects. Choosing a tool opens an **edit panel** whose options depend on the selected element. — [Canva Help: glow-up editor (search snippet; page returned 403 to fetch)](https://www.canva.com/help/glow-up/)
- Adobe Express on the web moved to a "centralised Edit page panel and **fixed** contextual toolbar", with in-editor video guidance behind an icon. — [Adobe Express web release notes](https://helpx.adobe.com/be_en/express/web/whats-new/new-features/release-notes.html)

### Inferences
- For Fashion-Lab: keep a **fixed, resizable left panel** (pieces, layers, assets) and a **fixed right inspector**. Put a compact tool dock on the canvas edge, either at the bottom in Figma style or as a left vertical strip in Spline/Hana style. Provide one "Minimize UI" toggle (Figma uses Shift+\ — practitioner knowledge, not verified in a fetched source) instead of letting floating panels cover the pattern or 3D view.
- With the 2D pattern canvas and 3D view side by side, a resizable splitter between them plus per-view "maximize" is consistent with the "fixed but resizable" lesson. Floating 3D previews over the 2D pattern would repeat the UI3 beta mistake.
- An empty-selection inspector should show document or scene settings (fabric defaults, avatar size, units), as Spline shows scene settings. That way the right panel is never blank.
- Both Canva and Adobe Express moved toward a **fixed** contextual toolbar, not one that only floats near the object. That suggests a fixed selection-aware strip, with an optional small floating bar near the selection, is the safe default for approachability.

### Gaps
- I found no official breakpoints or small-screen panel-collapse rules for Figma, Canva or Onshape. Canva's mobile flow (floating toolbar, long-press to reach the main toolbar) was only partly visible.
- I couldn't confirm whether Figma has since added a toolbar-position option. The help-centre UI3 page returned 404 when fetched.

## 2. Tool organization (toolbar, shortcuts, contextual bars, command palette, menus)

### Takeaway
Leaders pair a small primary tool set and single-key shortcuts with a selection-driven contextual toolbar or panel and a searchable command/actions menu (Figma: Cmd/Ctrl+K). Express and Illustrator converge on a "contextual task bar" that suggests the next most relevant actions.

### Cited Findings
- Figma's **Actions menu** opens with **Cmd+K (Mac) / Ctrl+K (Windows)** or from an icon in the bottom toolbar. It combines AI tools, common productivity actions, asset search, and plugins and widgets in one searchable surface. — [Figma Help: Use quick actions](https://help.figma.com/hc/en-us/articles/23570416033943-Use-quick-actions)
- Before UI3, Quick Actions used Cmd/Ctrl+/ with a Cmd/Ctrl+P alias. Reassigning Cmd+K, which used to insert a link (now Shift+Cmd+U), annoyed users. A November 2025 request asked for customizable shortcuts. — [Figma Forum: Quick actions list](https://forum.figma.com/t/quick-actions-list/43308/2); [Figma Forum: return Cmd+K for links](https://forum.figma.com/t/in-ui3-return-to-cmd-k-shortcut-for-adding-links/78622); [Figma Forum: Cmd+K for file opening](https://forum.figma.com/suggest-a-feature-11/cmd-k-for-file-opening-46998)
- UI3 lessons on hiding controls: an icon-button for blend modes slowed users because they had to wait for a tooltip. The final design shows an inline dropdown whenever a non-default mode is set. A "Clip content" dropdown went back to a checkbox because the dropdown added a click. — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- Figma reworked its **sliders** for new contexts: numeric values for video scrubbing, notches for variable fonts, and hue and opacity previews for colour. — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- Illustrator's Contextual Task Bar is "a floating bar on the canvas that provides the most relevant next actions for the object or tool you select". In Photoshop Elements the bar can be hidden or pinned and opens a Quick Actions panel. — [Adobe Illustrator: contextual task bar](https://helpx.adobe.com/illustrator/using/contextual-task-bar.html); [Photoshop Elements: Contextual Task Bar](https://helpx.adobe.com/photoshop-elements/desktop/workspace-and-environment/contextual-task-bar.html)
- Adobe Express lets users **preview** "Commonly Done Together" Quick Actions live before applying them. — [Adobe Express web release notes](https://helpx.adobe.com/be_en/express/web/whats-new/new-features/release-notes.html)
- tldraw ships a "context toolbar" example (a toolbar anchored to the selection) as a standard SDK pattern. — [tldraw examples: Context toolbar](https://tldraw.dev/examples/context-toolbar)
- NN/g guideline 2: "Help users adopt more efficient methods." Embed in-context cues that suggest faster ways, for example an ArcMap tooltip that suggests drag-and-drop. — [NN/g: 8 Design Guidelines for Complex Applications (Kaplan, 2020)](https://www.nngroup.com/articles/complex-application-design/)

### Inferences
- A Fashion-Lab primary toolbar of about 6–8 tools fits the observed pattern: Select (V), Hand (H/Space), Draw/Pen for pattern lines (P), Rectangle/Shape (R), Seam/Stitch, Notch/Dart, Text/Annotate, Measure. Each tool should show its shortcut in its tooltip, which also covers NN/g's "teach efficient methods". The single-letter shortcut convention (V, P, R, T, H; Shift+1 fit, Shift+2 selection) is practitioner knowledge of Figma; I didn't verify it in a fetched source.
- A Cmd/Ctrl+K command palette should search actions, tools, assets (fabrics, blocks) and settings. Don't let it override a browser- or OS-critical shortcut, and pick the binding early to avoid Figma's churn.
- Avoid hiding frequent controls (fabric, seam allowance, grainline) behind icon-only buttons. Figma's blend-mode lesson says to show the current non-default value inline.
- A selection-aware contextual bar for pattern pieces (mirror, add seam allowance, flip grain, duplicate, send to 3D/drape) can act as the "next most relevant actions" bar, in the style of Illustrator and Express.

### Gaps
- I didn't retrieve an authoritative tool-list or shortcut table for Canva, Express, Onshape or Excalidraw.
- I found no sourced data on right-click menu conventions for these tools beyond generic examples.

## 3. Canvas interaction (pan/zoom, selection, snapping, nudging, numeric input)

### Takeaway
Conventions are stable across tools: wheel/trackpad pan-or-zoom (user-selectable), discrete zoom steps, zoom-to-fit and zoom-to-selection, box/marquee plus shift-click selection, arrow-key nudging with a Shift "big nudge" (Figma: 1 and 10), and optional pixel/grid snapping. CAD tools add drag-to-probe constraint feedback.

### Cited Findings
- tldraw camera: `wheelBehavior` can be `'pan' | 'zoom' | 'none'`, and a **user input-mode preference overrides it ("trackpad" pans, "mouse" zooms)**. `panSpeed` and `zoomSpeed` are sensitivity multipliers. — [tldraw: Camera system](https://tldraw.dev/sdk-features/camera)
- tldraw uses **discrete zoom steps**, for example `[0.1, 0.25, 0.5, 1, 2, 4, 8]`. The first and last values are the min and max zoom. There are `zoomToFit()`, `zoomToSelection()` and `resetZoom()` (which toggles between initial zoom and 100%). — [tldraw: Camera system](https://tldraw.dev/sdk-features/camera)
- tldraw "quick zoom": with the zoom tool active, hold Shift and the camera zooms out to show the page with a brush for the landing area. Release to land there, or press Escape to cancel. User input interrupts camera animations, and momentum ("slideCamera") is available. Camera constraints support bounds, padding and fit modes ('fit-x', 'fit-min', 'fit-max'). — [tldraw: Camera system](https://tldraw.dev/sdk-features/camera)
- Konva's infinite-canvas reference: scroll zooms **relative to the cursor**, dragging empty space pans, and dragging shapes moves them. — [Konva: Infinite Canvas](https://konvajs.org/docs/sandbox/Infinite_Canvas.html)
- Figma nudging: small nudge defaults to **1** and big nudge (Shift+arrow) to **10**, in resolution-independent points, configurable under Preferences → Nudge amount (account-level, not per file). — [Figma Help: Adjust alignment, rotation, position and dimensions](https://help.figma.com/hc/en-us/articles/360039956914-Adjust-alignment-rotation-position-and-dimensions); [Figma Forum: Nudge amount per file](https://forum.figma.com/t/nudge-amount-per-file/41712)
- Figma **Snap to pixel grid** is a preference that aligns objects to an underlying grid even when the grid is hidden. **Smart selection** adjusts arrangement and spacing across a multi-selection, allowing up to 1px rounding when pixel snapping is on. — [Figma Help (search snippet)](https://help.figma.com/hc/en-us/articles/360039956914-Adjust-alignment-rotation-position-and-dimensions); [Figma Help: smart selection](https://help.figma.com/hc/en-us/articles/360040450233)
- Onshape selection: click an entity or **drag a selection box** around or across entities. Selected entities highlight. Range-select in lists with click then Shift+click. — [Onshape Help: Selection](https://cad.onshape.com/help/Content/selection.htm); [Onshape Tech Tip: window select](https://www.onshape.com/en/resource-center/tech-tips/tech-tip-how-to-use-window-select)
- Onshape sketch status colours: **blue = under-constrained, black = fully constrained, red = over-constrained/problem**. Under-constrained (blue/red) points take selection priority over overlapping black points. Users are advised to **drag blue geometry** to see what is still free. — [Onshape Help: Troubleshooting Sketch Geometry](https://cad.onshape.com/help/Content/troubleshooting.htm); [Onshape forum](https://forum.onshape.com/discussion/27276/sketches-not-fully-defined-and-i-admittedly-dont-understand-constraints-yet)

### Inferences
- Fashion-Lab's 2D pattern canvas should offer cursor-anchored wheel zoom and Space-drag / middle-drag panning. Space-drag is a convention I found documented only in a third-party library ([ue-too board](https://ue-too.github.io/documentation/board)), but it is universal in Figma, Illustrator and others from practitioner knowledge. Add pinch zoom, a mouse/trackpad preference like tldraw's, and zoom-to-fit / zoom-to-selection.
- Use **real-world units** for nudging (for example 1 mm, and 10 mm with Shift) instead of pixels. Expose the value in preferences as Figma does. Snap to notches, seam endpoints, grainline and grid.
- Onshape's blue/black/red status maps well onto pattern-drafting validation. For example, colour seams whose paired lengths mismatch, or pieces lacking grainline or seam allowance. "Drag to probe" is a learnable affordance.

### Gaps
- I found no official, fetched documentation of smart guides (distance and alignment guides while dragging) or minimap conventions in Figma, Canva or tldraw. Figma has no minimap; that is practitioner knowledge.
- I didn't verify Excalidraw's gesture table from an official source.

## 4. Feedback and state (undo, autosave, versions, long operations, validation)

### Takeaway
Browser tools autosave continuously and expose version history with automatic checkpoints, including on disconnect or crash. Long or heavy work should never block the canvas. CAD tools surface model validity live (colour status plus a step-through diagnostics list).

### Cited Findings
- Figma adds a **version-history checkpoint every 30 minutes**. Free/Starter and drafts see 30 days of history; paid teams see the full history. — [Figma Help: version history](https://help.figma.com/hc/en-us/articles/360038006754)
- Figma also adds **autosave checkpoints when the connection drops or Figma crashes**, with a separate "unsaved changes" flow. — [Figma Help mirror: View a file's version history](https://figma-signup.helpjuice.com/files-and-projects/view-a-file-s-version-history)
- The Onshape **Profile inspector** (sketch diagnostics) lists issues. Clicking an issue highlights it in the sketch, Previous/Next buttons cycle through issues, and resolved issues disappear from the list. — [Onshape Help: Troubleshooting Sketch Geometry](https://cad.onshape.com/help/Content/troubleshooting.htm)
- NN/g guideline 1, "Promote learning by doing": let users experiment without losing work, for example with real-time previews of changes. Guideline 4: let users record notes to resume after interruptions. — [NN/g: complex applications](https://www.nngroup.com/articles/complex-application-design/)
- Figma's WebGPU work avoided adding compatibility tests to the load path, because they could add hundreds of milliseconds. Tests run **without blocking load**, and failures trigger a dynamic fallback. — [Figma blog: Rendering powered by WebGPU](https://www.figma.com/blog/figma-rendering-powered-by-webgpu/)
- Adobe Express lets users preview Quick Actions live before committing. — [Adobe Express release notes](https://helpx.adobe.com/be_en/express/web/whats-new/new-features/release-notes.html)

### Inferences
- Fashion-Lab should show a persistent "Saved / Saving… / Offline – changes queued" indicator in the header. It should create automatic named checkpoints on a timer and before destructive or AI operations, and offer a version-history side panel with restore.
- Cloth drape or simulation should run in a worker with a non-modal progress badge (the repo already has a `DrapeStatusBadge.tsx`). Users should be able to keep editing 2D and cancel. Show the last good drape until the new one arrives.
- Pattern validation (seam pairs, closed outlines, grainline present) should follow Onshape: colour status on the canvas plus a clickable issues list that zooms to each problem.

### Gaps
- I didn't retrieve Figma's "unsaved changes"/offline help article or any engineering post on undo-stack design in multiplayer. Undo/redo specifics are unsourced here.
- I found no sourced empty-state guidance from these vendors.

## 5. Onboarding and progressive disclosure

### Takeaway
The evidence favours learning by doing (templates, live previews, in-context hints) and contextual or staged disclosure over long tours. Templates let users explore before committing, even logged out in Express. Hide advanced options until relevant, but don't hide frequently used controls behind extra clicks.

### Cited Findings
- Adobe Express lets visitors **explore templates while logged out** using a focused mode in the editor (December 2025), and offers video guidance from an icon inside the editor. — [Adobe Express release notes](https://helpx.adobe.com/be_en/express/web/whats-new/new-features/release-notes.html)
- NN/g complex-app guidelines (Kaplan, 8 Nov 2020): (1) learning by doing; (2) in-context cues for more efficient methods; (3) flexible, non-linear pathways (wizards with a sequence map you can jump around); (6) "Reduce clutter without reducing capability", using staged disclosure so options appear only when relevant; (7) easy access to secondary information without leaving the main screen (hover details). — [NN/g: 8 Design Guidelines for Complex Applications](https://www.nngroup.com/articles/complex-application-design/)
- NN/g distinguishes progressive disclosure (advanced options deferred) from staged disclosure (linear steps, as in wizards). Staged disclosure fails when steps are interdependent and users must go back and forth. — [NN/g: Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- Figma UI3 counterexample: over-hiding (blend modes behind an icon, clip content in a dropdown) slowed experts, so Figma reverted to inline controls. Post-launch, constraints were made expanded by default. — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- Figma ran UI3 as an opt-in beta with a gradual rollout so people had time to adapt. — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)

### Inferences
- Fashion-Lab onboarding should start with a **template/sample gallery** of starter garments such as a basic tee, A-line skirt or shirt block. Each opens directly into an editable 2D pattern with a pre-draped 3D view, so the first action is editing, not setup.
- Garment-construction flows (block, then seams, then fabric, then drape) are interdependent. Per NN/g, use a non-linear step map or checklist instead of a strict wizard.
- Use contextual hints: a tooltip with a shortcut, a "Did you know: Shift+drag constrains" cue after repeated slow actions, and a "?"/shortcut cheat-sheet overlay. Prefer these over a long modal tour. The sources above don't directly evaluate guided tours.

### Gaps
- I found no sourced data on the effectiveness of first-run product tours in Figma or Canva, or on their shortcut cheat-sheet implementations. Canva's help pages blocked fetches with a 403.

## 6. Performance and perceived speed for heavy browser canvases

### Takeaway
Figma moved its renderer to WebGPU in 2025, keeping WebGL as a live fallback. It never blocked load on capability tests, measured by device class, and batched GPU work. WebGPU now ships in all major browsers, so a progressive WebGPU path with a WebGL fallback is current best practice.

### Cited Findings
- Figma's renderer now uses **WebGPU**, with a **dynamic mid-session fallback to WebGL** modelled on context-loss recovery. Devices are blocklisted by their average fallback rate, because fallback causes a visible hitch. Pre-launch compatibility tests run asynchronously and don't block load. — [Figma blog: Rendering powered by WebGPU (Oct 2025)](https://www.figma.com/blog/figma-rendering-powered-by-webgpu/)
- Figma's techniques: pass draw resources explicitly instead of through global state; batch uniform uploads (encodeDraw/submit); cache bind groups; group draws into fewer render passes; translate GLSL to WGSL with naga so shaders aren't maintained twice. Planned next: compute shaders (for example blur), MSAA and RenderBundles. — [Figma blog: WebGPU](https://www.figma.com/blog/figma-rendering-powered-by-webgpu/)
- Measurement: benchmarks across Windows, Mac and ChromeOS against a WebGL baseline. Results were gains on some device classes and neutral on others, with no regressions. The rollout was monitored at each percentage step by GPU, OS and browser. — [Figma blog: WebGPU](https://www.figma.com/blog/figma-rendering-powered-by-webgpu/)
- WebGPU is officially supported in Chrome, Edge, Firefox and Safari (web.dev, 25 Nov 2025). — [web.dev: WebGPU is now supported in major browsers](https://web.dev/blog/webgpu-supported-major-browsers)
- Figma's UI3 team used performance metrics alongside adoption and feedback, and treated "speed is a feature". — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)

### Inferences
- For three.js: three's WebGPURenderer, which falls back to WebGL2, mirrors Figma's approach. Feature-detect asynchronously after first paint, keep the WebGL path, and log fallbacks per device.
- Keep cloth simulation and pattern triangulation off the main thread in workers. Render a low-detail garment mesh while dragging or orbiting and refine it on idle (level of detail). Apply 2D edits optimistically and update the 3D view when the worker returns.

### Gaps
- I found no sourced figures for workers or LOD in Figma, Canva or Onshape. Onshape's server-side geometry kernel and streaming were not researched.

## 7. Accessibility for canvas apps

### Takeaway
Canvas apps reach usable accessibility through four mechanisms: keyboard selection and traversal of objects in a defined reading order; a visually hidden live region announcing selections; a way to turn off app shortcuts that clash with screen readers; and honouring prefers-reduced-motion. Figma (2025) added keyboard placement, selection and panning. Visible labels should match aria-labels.

### Cited Findings
- tldraw: with a shape selected, **Tab / Shift+Tab** move selection in **reading order** (shapes grouped into rows by vertical position, then sorted left to right). **Ctrl/Cmd+Arrow** selects the nearest shape in that direction, and Ctrl/Cmd+Shift+Up/Down goes to a group's child or parent. Locked shapes stay reachable. — [tldraw: Accessibility](https://tldraw.dev/sdk-features/accessibility)
- tldraw announces selections through a **visually hidden live region**: "[description], [shape type]. [position] of [total]", with the count for multi-select. Custom shapes supply text via `getAriaDescriptor()` or `getText()`. Priority is polite or assertive. — [tldraw: Accessibility](https://tldraw.dev/sdk-features/accessibility)
- tldraw focus management: tabbing into the editor shows a **"Move focus to canvas"** button that selects the first shape and zooms to it. — [tldraw: Accessibility](https://tldraw.dev/sdk-features/accessibility)
- tldraw lets users **disable app keyboard shortcuts** (Preferences → Accessibility) to avoid clashes with assistive tech, while Tab and arrow selection keep working. Reduced motion: `animationSpeed` follows the OS `prefers-reduced-motion` by default and can be toggled. — [tldraw: Accessibility](https://tldraw.dev/sdk-features/accessibility)
- Figma (4 Aug 2025): arrow keys pan the canvas (Shift for faster); new shortcuts give finer zoom and access to the move and hand tools; most objects can be **inserted by keyboard** (frames with a crosshair-guided view, Enter places text at the centre); a **keyboard box-selection** tool moves a pink cursor with the arrows and selects with Enter; the screen reader reads actions aloud. The work was built with an alpha group of keyboard and screen-reader users. — [Figma blog: Who says design needs a mouse?](https://www.figma.com/blog/introducing-keyboard-accessibility-features/)
- Figma UI3 dropped "optional, minimal labels" because they hurt accessibility. Visible labels now match aria-labels. — [Figma blog: UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)
- Canva provides a screen-reader editor help page, which suggests a dedicated SR mode. I didn't fetch the details. — [Canva Help: screen reader editor](https://www.canva.com/help/screen-reader-editor/)

### Inferences
- Fashion-Lab should treat pattern pieces as tldraw treats shapes: Tab-traversable in a spatial reading order, announced as "Front bodice, pattern piece, 2 of 7", with arrow-key nudging in mm, a "Move focus to canvas" skip control, and an option to disable single-letter shortcuts.
- The 3D view should honour reduced motion: no auto-rotate, and instant camera moves instead of animated ones.
- Inspector numeric fields are the accessible path for precise edits. Every canvas action should have an inspector or keyboard equivalent.

### Gaps
- I didn't fetch W3C/WAI guidance specific to `<canvas>` (for example fallback content or ARIA application-role patterns). The report writer should treat that as unresearched here.
- tldraw's "WCAG 2.2 AA" claim is a vendor claim; I found no independent audit.

## 8. Multi-view sync (2D and 3D, list and canvas)

### Takeaway
CAD tools link views through **cross-highlighting**: selecting in the graphics area highlights the related features in the list, and the reverse. Spline swaps the property panel to whatever is selected. Selection is a single shared state rendered by every view.

### Cited Findings
- Onshape: selecting a part, surface or curve in the parts list **cross-highlights the features** used to create it. Selecting a face or part in the graphics area also cross-highlights the associated features. This doesn't apply to composite parts. The Feature list holds every sketch and feature, plus the parts at the bottom. — [Onshape Help: Feature list](https://cad.onshape.com/help/Content/feature_list.htm); [Onshape Help: Features and parts lists](https://cad.onshape.com/help/Content/PartStudio/features_and_parts_lists.htm)
- Onshape selected entities highlight in the graphics area, and lists support Shift+click range selection. — [Onshape Help: Selection](https://cad.onshape.com/help/Content/selection.htm)
- Spline: selecting an object in the viewport swaps the property panels to that object. The outliner lists every object, nested and searchable. The docs don't spell out outliner-to-viewport highlight behaviour. — [Spline docs: Understanding Spline's UI](https://docs.spline.design/basics/understanding-splines-ui)
- NN/g guideline 5: coordinate transitions among multiple tools and workspaces. Guideline 7: show secondary information without leaving the main screen. — [NN/g: complex applications](https://www.nngroup.com/articles/complex-application-design/)

### Inferences
- Fashion-Lab should keep a single selection store shared by the layers panel, the 2D pattern canvas, the 3D garment and the inspector. Selecting a pattern piece in 2D highlights the matching mesh region in 3D, and the reverse. Hovering a seam in either view highlights its paired seam in both, as in Onshape's cross-highlighting.
- Edits in the inspector or the 2D canvas should update the 3D view live, with a low-detail interim drape and a later refinement. When the 3D view is out of date, label it as stale instead of showing a mismatched state silently.

### Gaps
- I found no official documentation of Onshape's sketch-to-3D live update UX or Spline's 2D-to-3D (Hana) linkage beyond what is above.
- I found no fashion-specific comparables (CLO3D, Browzwear) in this research scope.
