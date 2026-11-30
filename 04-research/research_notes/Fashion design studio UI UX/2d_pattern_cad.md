# 2D Pattern-Making CAD: UI and Drafting Workflows (AccuMark PDS, Modaris, Optitex PDS, TUKAcad, Seamly2D/Valentina)

> Scope note: Vendor manuals for AccuMark, Modaris and Optitex are mostly behind customer portals. help.optitex.com now 301-redirects to a login page (my.optitex.com), the AccuMark v16 "What's New" PDFs could not be text-extracted in this session, and the O'Reilly Modaris book returns 403. Findings for the commercial tools therefore come largely from search-result abstracts of official help pages, book chapter abstracts and student handouts. The Seamly2D wiki was readable in full and is the best-documented source. Items marked "Inference" or listed under "Gaps" are not source-verified.

## 1. Drafting paradigms: freehand/direct vs parametric/formula-based, and precise input

### Takeaway
Commercial systems (AccuMark, Modaris, Optitex, TUKAcad) are mainly **direct-manipulation** editors. You work on existing pieces with point, line and piece functions and type exact values into a prompt or dialog. Seamly2D/Valentina is **fully parametric and history-based**. Every point is made by a named tool from earlier points plus a formula (length, angle, radius) that can reference measurements and variables, so a pattern regenerates when the measurements change.

### Cited Findings
- Seamly2D point tools each take named base points plus numeric/formula fields. Examples: *Length and Angle* (base point, length, angle), *On Line* (first point, second point, length), *On Perpendicular* (two points, length, rotation, where 180° flips the side), *On Bisector* (three points, length), *Length to Line*, *Intersect Arc and Line* (centre, two line points, radius), *Intersect Axis and Triangle*, *Intersect XY*, *Intersect Line and Perpendicular*, *Intersect Line and Axis* (with angle). — [Seamly2D wiki: Tools:Points](https://wiki.seamly.io/wiki/UserManual:Tools:Points)
- Seamly2D's Length, Angle, Radius and Rotation fields accept "either a fixed value or a formula" for "adaptive/calculated values". — [Seamly2D wiki: Tools:Points](https://wiki.seamly.io/wiki/UserManual:Tools:Points)
- Seamly2D interaction model: click a node, move the mouse in a direction, click again to create the point. Values are then refined in an Options dialog (right-click) or the docked **Property Editor**. Multi-point tools need ordered clicks (e.g. On Bisector: click three nodes, press Enter, then enter the distance). — [Seamly2D wiki: Tools:Points](https://wiki.seamly.io/wiki/UserManual:Tools:Points)
- Seamly2D tools use two-key mnemonic shortcuts: L,A (Length and Angle), O,L (On Line), Shift+O/Shift+L (Midpoint), O,P (Perpendicular), O,B (Bisector), P,S (Length to Line), A,L (Arc and Line), X,T, X,Y, L,P, L,X. — [Seamly2D wiki: Tools:Points](https://wiki.seamly.io/wiki/UserManual:Tools:Points)
- Users repurpose tools by editing their formulas. Midpoint (default "/2") can divide a line by any divisor, and changing division to multiplication extends the line. — [Seamly forum: divide a line](https://forum.seamly.io/t/how-to-divide-a-line-into-multiple-points-picture-included/6608)
- Seamly2D "increments" were renamed **variables**. They are per-pattern custom values usable in any formula, and a variable can only refer to variables above it in the table. Evaluation order is measurements first, then variables, then each piece in order. — [Seamly wiki: Variables](https://wiki.seamly.io/wiki/UserManual:Variables); [Seamly forum: Increments](https://forum.seamly.io/t/increments/4025)
- Variables are global, so the lengths of curves drafted later are not known at variable scope. A maintainer said increments "were intended to be used as constants". — [Seamly forum: line lengths in increments](https://forum.seamly.io/t/is-it-expected-behavior-to-not-have-access-to-line-lengths-in-the-increments/2286)
- Seamly2D has a **Formula Wizard** that lists available variables (measurements, variables, line lengths, angles). It validates the formula live and shows the computed result shortly after each edit. — [Seamly wiki: Formula creation](https://wiki.seamly.io/wiki/UserManual:Formula_creation)
- Variables can be exported to CSV, and users ask how to re-import them for the next pattern, which points to demand for reusable increment sets. — [Seamly forum: import increments csv](https://forum.seamly.io/t/import-increments-csv/3023)
- A known pitfall is a point that does not land where its formula implies; the advice is to trust the formula over the drawn placement. — [Seamly forum: point not in correct place](https://forum.seamly.io/t/point-not-in-the-correct-place/16221)
- AccuMark PDS takes precise input through a **User Input Box** (command/prompt area with "Popup" and "Prompt Validation" topics) and the Status Bar. Function names include Point Intersect, Delete Point, Reduce Points, Total Piece Points, Align 2 Points, Move Point, Move Point Horiz/Vert, Add Points Line, and Add Points Ln Dist. — [PDS 2000 User Guide TOC (Scribd)](https://www.scribd.com/document/122925259/Pds-2000-User-Guide); [Lectra/Gerber training book TOC (visuallibrary)](https://ce.visuallibrary.net/ubpb/download/pdf/478168)

### Inferences
- Fashion-Lab should support both modes. The default is direct manipulation (drag point, type value) because that is how most industry pattern makers work. An optional "constructed" mode would store each point as {tool, parents, formula} for regenerating from measurements.
- Seamly's formula field plus live result preview is a strong pattern to copy: every numeric field accepts expressions (`#bust/4 + 1`) and shows the evaluated value inline.
- Two-letter mnemonic shortcuts (O,L / L,A) are learnable and work in the browser without clashing with browser Ctrl shortcuts.

### Gaps
- I could not verify AccuMark's exact prompt-sequence behaviour (e.g., typing distances at the User Input Box versus clicking), Modaris's numeric input dialogs, or Optitex's "Properties" values entry, because the primary docs were inaccessible.

## 2. Core tool set and its grouping

### Takeaway
All tools group functions by object or trade task: points, lines/curves, darts/pleats, seams/finishing, piece operations (mirror, split, merge), sizes/grading, and measure/walk. Modaris uses numbered F-key "trade function" menus. Optitex uses named toolboxes (e.g. "Darts & Pleats", "Seam"). AccuMark uses ribbon tabs (since v9) over older drop-down menus. Seamly2D uses toolbox groups (Points, Lines, Curves, Arcs, Operations, Piece).

### Cited Findings
- **Modaris** puts its functions in a right-hand toolbox of **F-key menus** ("trade functions"). A book chapter covers F1–F3 and another covers F4–F8. F4 = finishing, seam allowances, corners and grain lines. F7 = sizes (naming, adding, changing size ranges). F6 is grouped with F9/F10, and F8 with F12. — [Pattern Cutting for Clothing Using CAD (O'Reilly) ch. F4–F8](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B9780857092311500078.htm); [ch. lower toolbar & keyboard](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B9780857092311500091.htm)
- Modaris per a student handout: F1 = Bézier and straight line tools (neck, armhole, shoulder). F3 = parallel lines, Reshape, Delete. F4 = split pieces with seams, add seam allowance. F5 = symmetry/unfold (e.g. **Sym2Pts** to unfold). — [LectraModaris handout (Scribd)](https://www.scribd.com/document/668708365/LectraModaris) (student document; verify against official docs)
- Modaris dart/pleat functions include pleats (knife, box, variable, tapered), darts, fullness, asymmetric folds, and dart manipulation (pivoting, distributing, combining darts). — [Modaris advanced piece menu handout (Scribd)](https://www.scribd.com/document/408643102/Chapter-3-Advanced-Piece-Menu-Function)
- **Optitex PDS** groups tools into toolboxes such as "Darts and Pleats" and "Seam", with Dart Properties and a Notch Tool. The Notch Tool adds notches to a contour, and notches also define stripe-matching adjust points in the Marker. — [Optitex: Toolbox Darts and Pleats](https://help.optitex.com/1382687/Content/Optitex_2D/2D_Toolbox_Darts_%20Pleats.htm); [Optitex: Dart Properties](https://help.optitex.com/1382687/Content/Optitex_2D/Dart_Properties.htm); [Optitex: Notch Tool](https://help.optitex.com/1382687/Content/Optitex_2D/Notch_Tool.htm) (pages now redirect to login; content from search abstracts)
- Optitex Seam toolbox has **Match Seam** (compare and replicate a seamed segment, with Walk option) and **Replicate Seam**. Other help topics: **Compare Length**, **Matching Seams For Comparison**, **Change Notch Gradings**. — [Optitex: Match Seam](https://help.optitex.com/1382687/Content/Optitex_2D/Match_Seam_Tool.htm); [Compare Length](https://help.optitex.com/1382687/Content/Optitex_2D/Compare_Length.htm); [Matching Seams](https://help.optitex.com/1382687/Content/Optitex_2D/Matching_Seams_For_Comparison.htm); [Change Notch Gradings](https://help.optitex.com/1382687/Content/Optitex_2D/Change_Notch_Gradings.htm)
- **Seamly2D Piece toolbox**: *Add New Pattern Piece* (select points/curves clockwise around the outline, a prerequisite for all piece features), *Node Tool* (add missed nodes), *Internal Path* (pocket markings, darts), *Anchor Point* (attach grainline and labels), *Unite 2 Pieces* (join along a segment, rotates but does not flip), *Export Pieces*. — [Seamly wiki: Detail](https://wiki.seamly.io/wiki/UserManual:Detail)
- Seamly piece Options dialog has tabs: Main path (ordered node list; right-click a point to set **Notch / Excluded / Delete**; right-click a curve to **Reverse / Exclude / Delete**; direction icons; "Forbid flipping"; "Hide main path"), Seam allowance, Internal Paths (name, linetype solid/dashed/dotted, "cut on fabric" for slits), Pins, Labels (Piece Label Data, Labels), Grainline, and Notches (shape, method, size; single/paired/triple). — [Seamly wiki: Detail](https://wiki.seamly.io/wiki/UserManual:Detail)
- Seamly seam allowance: an Automatic Width default (also set in Preferences), per-node **Before/After** widths (default `CurrentSeamAllowance`; set 0 for a fold line or a hem width at a hem), and a "Built in" option when the draft already includes SA. Notches only show when a seamline exists. — [Seamly wiki: Detail](https://wiki.seamly.io/wiki/UserManual:Detail); [Seamly forum: notches not added](https://forum.seamly.io/t/notches-not-being-added-to-pattern-piece/17427)
- Valentina internal paths have no SA and a thinner dashed line. One that touches the seamline must extend through the SA to the cut line. — [Valentina issue #509](https://bitbucket.org/dismine/valentina/issues/509/improve-feature-support-internal-paths-in)
- Seamly has no dedicated buttonhole/multi-point spacing tool yet (planned "Buttonhole Tool"); users use Midpoint with a custom divisor instead. — [Seamly forum: divide line](https://forum.seamly.io/t/how-to-divide-a-line-into-multiple-points-picture-included/6608)
- An AccuMark "Points/Lines" tool family exists: Add Points Line, Add Points Ln Dist, Move Point, Move Point Horiz/Vert, Align 2 Points, Reduce Points, Point Intersect. — [training book TOC](https://ce.visuallibrary.net/ubpb/download/pdf/478168)

### Inferences
- A minimum professional tool set for Fashion-Lab, grouped as the incumbents group it:
  - **Point**: on line / along line / intersect / perpendicular / bisector / divide (N equal).
  - **Line/curve**: line, Bézier/spline, parallel/offset, reshape.
  - **Dart/pleat**: create, rotate/pivot, distribute/combine, close-and-true, knife/box/tapered pleats.
  - **Seam/finishing**: SA with per-segment width and corner type, notches, grainline, internal lines, drill holes and buttonholes.
  - **Piece**: mirror/fold/unfold, split, merge, slash-and-spread/fullness.
  - **Measure/walk**: measure length, compare length, walk.
  - **Sizes**: rule table, nest display.
- Seamly's per-node "Before/After" SA width maps cleanly onto a segment-based SA model in the GDM contract.

### Gaps
- I could not verify the exact AccuMark ribbon tab names in V16 (e.g. "Point", "Notch", "Line", "Piece", "Measure" menus are recalled from older versions but not confirmed here), TUKAcad's full tool list, or the Optitex slash/spread (fullness) tool names.

## 3. Selection and editing: points vs segments vs pieces, snapping, measuring

### Takeaway
Seamly selects by clicking labelled points in tool-defined order and edits through a Property Editor. Commercial tools use a "verb-then-noun" model: pick a function, then follow prompts to select piece, point or line. Readouts appear in a prompt or status bar, and lengths are compared with dedicated measure/compare tools.

### Cited Findings
- Seamly: the easiest way to place a distance along a line is to click the label of the first point and then of the second, in the direction to measure from. The point is a reference point with an editable label. — [Seamly wiki: Points (older rev)](https://wiki.seamly.io/wiki/UserManual:Tools:Points?oldid=4194)
- Seamly piece outlines are defined by node order. Nodes must go clockwise, curves showing a counter-clockwise arrow must be reversed, and nodes can be reordered by drag or arrow buttons. — [Seamly wiki: Detail](https://wiki.seamly.io/wiki/UserManual:Detail)
- Modaris has a lower toolbar of on/off display toggles for "the most essential display options", linked to upper drop-down menus (13 menus) and the F-key functions. An intro chapter covers keyboard+mouse+screen together, zooming and moving the view. — [O'Reilly: upper toolbar](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B978085709231150008X.htm); [lower toolbar](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B9780857092311500091.htm); [intro to keyboard, mouse, screen](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B9780857092311500029.htm)
- TUKAcad has a "Compare Segment Length" function (TUKATip). — [Tukatech TUKATip category (search result)](https://tukatech.com/category/tukatip/)
- Optitex has a "Compare Length" help topic. — [Optitex: Compare Length](https://help.optitex.com/1382687/Content/Optitex_2D/Compare_Length.htm)

### Inferences
- Use a function-first workflow with an inline prompt ("Select first point…", "Enter length:"), plus direct handles for quick tweaks. Show live length and angle readouts near the cursor and in a status bar.
- Points must be individually selectable (with visible labels, as in Seamly). Segments are the unit for SA, walking and length comparison.

### Gaps
- No verified source on snapping/ortho behaviour or constraint keys (e.g. Shift for horizontal/vertical) in AccuMark, Modaris or Optitex. AccuMark's "Move Point Horiz/Vert" suggests constraint is a separate function rather than a modifier key.

## 4. Seam relationships: walking, truing, mismatches

### Takeaway
Walking (rolling one piece's seam along another on screen) is a first-class feature in all commercial tools. Users check notch placement and length differences, then true-up. Optitex adds stored seam pairs (Match/Replicate Seam). Seamly has no walk tool; users compare curve lengths by formula.

### Cited Findings
- AccuMark: "walk pattern pieces on screen using either internal or finished edge to ensure notch placement and proper sewing." — [AccuMark V12.2 product sheet](https://pdf.directindustry.com/pdf/gerber-technology-lectra-company/en-accumark-v122-product-sheet/55072-953774.html)
- Optitex walk options: **Piece > Walk > Walk options (Ctrl+W)**. Settings include "Skip Darts", "Set Notch On Point" (whether dart width is walked when Skip Darts is off), skipping open pleats, and whether the walking piece's position is restored afterwards (by default a dialog asks). — [Optitex: Walk Options](https://help.optitex.com/1382687/Content/Optitex_2D/Walk_Options.htm)
- Optitex Match Seam compares and replicates seamed segments and includes Walk. Example use: walking a lapel onto the front to confirm no extra SA. — [Optitex: Match Seam](https://help.optitex.com/1382687/Content/Optitex_2D/Match_Seam_Tool.htm)
- Seamly practice: a curve's length is its walk distance. For a sleeve cap, place a point on the cap at the same distance from the underarm as on the armhole. — [Seamly forum: walking patterns to input notches](https://forum.seamly.io/t/walking-patterns-to-input-notches/15411)
- Seams are matched on stitching lines, not cut lines. — [Ithaca Maven: notches and seam lines](https://ithacamaven.substack.com/p/notches-and-seam-lines)
- TUKAcad: manual adjustment may be needed when a grading discrepancy stops the pattern lining up. — [Tukatech: Manually adjust CAD pattern grading](https://tukatech.com/news/manually-adjust-pattern-grading)

### Inferences
- Fashion-Lab should store seam pairs explicitly (edge A ↔ edge B, with direction and ease amount) and offer:
  - an animated walk with notch transfer;
  - a persistent mismatch badge (Δ length, in mm, per size);
  - "skip darts/pleats" options as in Optitex.
- Seam pairs also feed the 3D sewing in the platform, so a single pairing should drive both walking and 3D stitching.

### Gaps
- The visual representation of mismatches (colour, numeric labels) in AccuMark, Modaris and Optitex could not be confirmed from accessible sources.

## 5. Grading: rule tables, nests, size display

### Takeaway
Commercial tools grade by assigning grade rules (x/y deltas per size break) to cardinal points from a rule table/library, then display the result as a nested stack of sizes. Modaris keeps sizes in a dedicated F7 menu. Seamly grades parametrically via multisize measurement tables.

### Cited Findings
- AccuMark: grade rule tables are set up and applied to points on pieces during digitizing or in PDS. — [MarkerMaking Users AE (Scribd)](https://www.scribd.com/document/336707442/MarkerMaking-Users-AE-pdf)
- Modaris F7 is "all about sizes": naming, adding and changing size ranges. — [O'Reilly ch. F4–F8](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B9780857092311500078.htm)
- TUKAcad **Global Grade Rules** copy grading from piece to piece. The grading library supports single-point and multi-point rules. — [Tukatech: Global Grade Rules](https://tukatech.com/global-grade-rules/)
- TUKAcad **Angle Grading** grades pieces cut on a sharp angle without an alternate grainline. — [Tukatech: Angle Grading](https://tukatech.com/?p=13569)
- TUKAcad supports custom grade rules and automatic half-size grading. — [SoftwareOne TUKAcad listing](https://platform.softwareone.com/product/tukacad/PCP-7120-9608)
- Optitex has a "Change Notch Gradings" function, so notches carry their own grading. — [Optitex: Change Notch Gradings](https://help.optitex.com/1382687/Content/Optitex_2D/Change_Notch_Gradings.htm)
- Seamly: formulas are not available inside multisize measurement tables, so users put derived values in Variables. Size-based formulas are "really handy" with multisize tables. — [Seamly forum: Increments](https://forum.seamly.io/t/increments/4025); [Seamly forum: formulas multisize](https://forum.seamly.io/t/formulas-multisize/4109)
- Tukatech teaches grading as: study specifications, derive rules, then grade (pants, bodice, sleeve lessons). — [Tukatech Academy](https://academy.tukatech.com/courses/author/1483805)

### Inferences
- Fashion-Lab grading UI:
  - a rule table (rule # → dx, dy per size break);
  - a rule badge on each cardinal point;
  - nest display with a base-size highlight and per-size colour;
  - a size-run selector to show/hide sizes;
  - "copy grading" between pieces, following TUKAcad's Global Grade Rules.

### Gaps
- I could not verify the exact AccuMark rule-table editor UI, the grade nest colouring conventions, or Modaris's size-display toggles.

## 6. Window layout

### Takeaway
The common layout is a large drawing canvas, a tool palette (ribbon, F-key toolbox or toolboxes), a piece list/icon menu, a properties panel, and a prompt/status area. AccuMark is notable for its User Input Box prompt; Seamly for its docked Property Editor.

### Cited Findings
- AccuMark PDS screen elements: Docking Tool Bars, Menus (9 drop-downs in older versions), User Input Box, Status Bar, and a Piece/Icon Menu (display it; get piece info from it). — [PDS 2000 User Guide (Scribd)](https://www.scribd.com/document/122925259/Pds-2000-User-Guide)
- AccuMark 9.0 replaced drop-down menus with a **ribbon** grouping related commands into tabs. V16 (2023) continued a "New Interface Design". — [Texdata: AccuMark 9.0](https://www.texdata.com/news/Software/7625.AccuMark-9-0-delivers-enhanced-user-interface--time-saving-functionality-and-cutting-room-integration.html); [AccuMark v16.0 What's New](https://go.lectra.com/rs/448-ANF-726/images/AccuMark-v16.0-WhatsNew_PE-en.pdf); [AccuMark V16.1 What's New](https://www.lectra.com/sites/default/files/2023-11/AccuMark-V16.1-WhatsNew_PE-en.pdf)
- Modaris layout: 13 drop-down menus across the top, a lower bar of display toggles, and a right-hand F-key toolbox. — [O'Reilly: upper toolbar](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B978085709231150008X.htm); [lower toolbar](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B9780857092311500091.htm)
- Seamly: a Property Editor plus right-click Options dialogs. The workflow separates drafting from Piece mode (Options per piece) and layout export (Save Layout dialog). — [Seamly wiki: Points](https://wiki.seamly.io/wiki/UserManual:Tools:Points); [Seamly wiki: Detail](https://wiki.seamly.io/wiki/UserManual:Detail)

### Inferences
- For Fashion-Lab:
  - left: tool palette grouped as in section 2;
  - right: piece browser (thumbnails) above the property inspector;
  - bottom: a prompt/status strip showing the current tool step, cursor coordinates, selected segment length, and Δ to its paired seam.

### Gaps
- Optitex and TUKAcad window layouts could not be verified from accessible sources.

## 7. Productivity: shortcuts, repeat, customisation, undo, import/export

### Takeaway
Keyboard-first operation (Modaris F-keys, Seamly mnemonic chords, Optitex Ctrl shortcuts) and industry interchange formats (DXF-AAMA/ASTM) are what professionals expect. Evidence on macros and repeat-last-tool was thin.

### Cited Findings
- Modaris: keyboard commands are attached to the upper drop-down menus, and functions are reached by F-keys. — [O'Reilly: lower toolbar & keyboard commands](https://www.oreilly.com/library/view/pattern-cutting-for/9780857092311/xhtml/B9780857092311500091.htm)
- Optitex: Ctrl+W opens Walk options. — [Optitex: Walk Options](https://help.optitex.com/1382687/Content/Optitex_2D/Walk_Options.htm)
- Seamly: two-key tool shortcuts (see section 1). Export Pieces/Save Layout defaults to .svg, with DXF options ("Binary form", "Text as paths"). Margins and Paper format appear unimplemented. — [Seamly wiki: Detail](https://wiki.seamly.io/wiki/UserManual:Detail)
- Seamly layout settings: show/hide grainlines (length, colour, weight) and "Show second notch on Seam Line". — [Seamly configuration](https://wiki.seamly.io/wiki/User_Manual:_Seamly2D_Configuration?oldid=4129)
- AccuMark: digitizing via a Digitizing Menu and Digitizing Cursor, with grade rules applied during digitizing. — [OrderEntry Users AE (Scribd)](https://www.scribd.com/document/122925617/OrderEntry-Users-AE); [MarkerMaking Users AE](https://www.scribd.com/document/336707442/MarkerMaking-Users-AE-pdf)

### Inferences
- Implement:
  - single-key or two-key tool chords;
  - Space/Enter = repeat last tool (a CAD convention; unverified here for these products);
  - full undo/redo history;
  - DXF-AAMA/ASTM import and export as a must-have for credibility.

### Gaps
- No verified sources on user-defined toolbars, macros, or repeat-last-tool in AccuMark, Modaris, Optitex or TUKAcad.
- No verified source on Seamly DXF-AAMA export specifics. From memory (unverified), Seamly/Valentina offer DXF AAMA/ASTM flavours in layout export.

## 8. Novice-friendliness vs expert orientation; criticisms

### Takeaway
All of these tools are expert-oriented. Seamly2D/Valentina is described as having a "brutal" learning curve, and commercial tools rely on vendor training and numbered or prompt-driven function menus. Users who stay with the parametric approach find it teaches drafting logic.

### Cited Findings
- Seamly2D's learning curve is "brutal, like any advanced tool", but mastering it pays off. — [Neoteo: Seamly2D](https://www.neoteo.com/en/seamly2d-how-to-design-sewing-patterns)
- Free-software roundup: there is a learning curve for those unfamiliar with graphic design. — [Silver Bobbin: best free pattern making software](https://silverbobbin.com/best-free-pattern-making-software/)
- A Seamly user with no formal training said Valentina's way of working teaches skills faster. — [Seamly forum: top ten patternmaking software](https://forum.seamly.io/t/top-ten-patternmaking-software/495?page=2)
- Seamly wiki authors note unclear or non-functional options ("Forbid flipping" effect unconfirmed; "Custom" SA section had no visible effect; Margins greyed out). — [Seamly wiki: Detail](https://wiki.seamly.io/wiki/UserManual:Detail)
- Seamly forum reports formula-dependent variables failing, because they were designed as constants. — [Seamly forum](https://forum.seamly.io/t/is-it-expected-behavior-to-not-have-access-to-line-lengths-in-the-increments/2286)
- Generic "best of 2026" listicles (WifiTalents, ZipDo, Worldmetrics) give vague criticisms with little evidence and should be weighted low. — [ZipDo](https://zipdo.co/best/patternmaking-software/); [Worldmetrics](https://worldmetrics.org/best/clothing-pattern-making-software/)

### Inferences
- Fashion-Lab can win on discoverability without slowing experts down:
  - searchable command palette with names that match the incumbents ("Walk", "Sym2Pts / Mirror", "Add Points Line");
  - visible shortcut hints;
  - step prompts;
  - immediate numeric feedback.

### Gaps
- No accessible G2/Capterra review text for AccuMark, Modaris or Optitex UI criticism was gathered. A Capterra TUKAcad page exists ([Capterra UK](https://www.capterra.co.uk/software/89223/tukacad)) but was not fetched.
