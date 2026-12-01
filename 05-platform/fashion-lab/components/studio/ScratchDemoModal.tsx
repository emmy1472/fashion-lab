"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Scissors,
  PenTool,
  Link2,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  SkipForward,
  SkipBack,
  Layers,
  Box,
  Sliders,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { renderSVG } from "@/lib/studio/render.js";
import { DEFAULT_SCRATCH_CONFIG } from "@/lib/studio/garments.js";
import { ScratchConfig } from "./AssetsRail";
import { StudioCanvasTool } from "./CanvasStage";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onRunLiveOnCanvas?: () => void;
  onTryModule?: (moduleConfig: {
    tool: StudioCanvasTool;
    scratchPatch?: Partial<ScratchConfig>;
    patternId?: string;
  }) => void;
}

interface MasterclassChapter {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  start: number;
  end: number;
  toolBadge: string;
  caption: string;
  expertKeys: Array<{ label: string; detail: string }>;
  proTip: string;
  tryAction: {
    label: string;
    tool: StudioCanvasTool;
    scratchPatch?: Partial<ScratchConfig>;
    patternId?: string;
  };
}

const TOTAL_DURATION = 48; // 48-second comprehensive 6-module masterclass

const CHAPTERS: MasterclassChapter[] = [
  {
    id: 0,
    code: "01",
    title: "Silhouette & Sloper Architecture",
    subtitle: "Drafting Your Base Block from Scratch",
    start: 0,
    end: 8,
    toolBadge: "1. SHAPE · SLOPER BLOCK",
    caption:
      "Start by clicking 'Design from Scratch' → '1. Shape'. Morph the Neckline (Crew, V-Neck, Collar, Hood), Sleeve length, and Fit Grading on the tailor's dress form.",
    expertKeys: [
      {
        label: "Anatomical Dress Form Guides",
        detail:
          "Align your neckline and waist taper with the BUST, WAIST, and HIP tailor tapes and the left CM scale ruler.",
      },
      {
        label: "Instant Silhouette Grading",
        detail:
          "Switch between Cropped, Tailored Fit, Regular, Oversized, or A-Line Dress to grade both 2D and 3D meshes simultaneously.",
      },
      {
        label: "Collar & Hood Construction",
        detail:
          "Selecting 'Collar' or 'Hoodie' automatically constructs a 3D stand collar or draped cloth hood with drawstrings.",
      },
    ],
    proTip:
      "Always establish your base silhouette (Neckline + Sleeve + Fit) in Step 1 before slicing custom colorblock panels in Step 2.",
    tryAction: {
      label: "Practice Step 1: Shape Block",
      tool: "move",
      scratchPatch: {
        baseMode: "block",
        neckType: "stand",
        sleeveType: "long",
        explodeAmount: 0,
      },
    },
  },
  {
    id: 1,
    code: "02",
    title: "Laser Seam Cutting & Panel Splitting",
    subtitle: "Slicing Garments into Colorblock Zones",
    start: 8,
    end: 16,
    toolBadge: "2. CUT · SEAM KNIFE",
    caption:
      "Select the 'Cut' tool in the top toolbar. Use 1-click Tailor Cuts (V-Chest, Princess 3-Pc, Left/Right, Diagonal) or drag the red Laser Knife across the garment!",
    expertKeys: [
      {
        label: "Drag-to-Cut Laser Knife",
        detail:
          "With 'Cut' active, click and drag a line across any part of the garment to physically slice it into a new fabric zone.",
      },
      {
        label: "1-Click Couture Splits",
        detail:
          "Use Princess 3-Panel, V-Chest Chevron, or Diagonal Cuts for instant symmetrical tailoring.",
      },
      {
        label: "Independent Panel Coloring",
        detail:
          "Every cut creates a selectable panel in the right-hand Properties Inspector so you can color each piece separately.",
      },
    ],
    proTip:
      "Every custom knife cut is automatically clipped to the garment's exact silhouette and projected onto the 3D cloth UV map.",
    tryAction: {
      label: "Practice Step 2: Cut Panels",
      tool: "cut",
      scratchPatch: {
        baseMode: "block",
        cutSplitMode: "chevron-v",
        cutY: 325,
        explodeAmount: 0,
      },
    },
  },
  {
    id: 2,
    code: "03",
    title: "Exploded Pattern & Sewing Assembly",
    subtitle: "Inspecting Cut Pieces & Joining Seams",
    start: 16,
    end: 24,
    toolBadge: "3. JOIN · SEWING TABLE",
    caption:
      "Switch to 'Join' and click 'Separate Pieces' to lay out your flat cut pattern with 6mm seam allowances and sewing threads—then click 'Sew & Join All' to assemble!",
    expertKeys: [
      {
        label: "Exploded Flat Sloper View",
        detail:
          "Click 'Separate Pieces' to inspect individual cut blocks (Bodice, Sleeves, Collar, Cut Panels) with cyan dashed seam allowances.",
      },
      {
        label: "Live Sewing Basting Threads",
        detail:
          "Emerald and blue basting threads show exactly which armscye, collar, and bodice edges will be sewn together.",
      },
      {
        label: "Hardware & Tailoring Parts",
        detail:
          "In '3. Join', toggle + Center Zipper, + Front Pocket, + Side Panels, or + Buttons to add 3D hardware.",
      },
    ],
    proTip:
      "You can also drag across any separated seam with the 'Join' tool to add custom lockstitch seam lines while assembling the garment.",
    tryAction: {
      label: "Practice Step 3: Separate & Join",
      tool: "join",
      scratchPatch: {
        baseMode: "exploded",
        cutSplitMode: "chevron-v",
        explodeAmount: 85,
      },
    },
  },
  {
    id: 3,
    code: "04",
    title: "Symmetrical CAD Drawing & Appliqués",
    subtitle: "Sketching Stitches & Filled Fabric Shapes",
    start: 24,
    end: 32,
    toolBadge: "4. DRAW · MIRROR CAD PEN",
    caption:
      "Select 'Draw' in the toolbar. Keep 'Mirror' on to draw symmetrical topstitch seams on both sides at once, or toggle 'Filled Shape' to create custom pockets & patches!",
    expertKeys: [
      {
        label: "Real-Time Mirror Symmetry",
        detail:
          "With 'Mirror' active, every stroke you draw on the left side is mirrored across the center grainline automatically.",
      },
      {
        label: "Stitch Line vs. Filled Shape",
        detail:
          "Toggle 'Filled Shape' in the floating Draw bar to close your stroke into a solid fabric panel with double-needle topstitching.",
      },
      {
        label: "Movable Vector Sketch Layers",
        detail:
          "Every drawn seam or panel becomes a layer you can select, move, resize, rotate, or recolor anytime.",
      },
    ],
    proTip:
      "Use gold (#F59E0B) or white (#FFFFFF) Stitch Lines over dark emerald panels to create high-contrast couture topstitching.",
    tryAction: {
      label: "Practice Step 4: Mirror Draw",
      tool: "draw",
      scratchPatch: {
        baseMode: "block",
        explodeAmount: 0,
      },
    },
  },
  {
    id: 4,
    code: "05",
    title: "Textile Patterns, Colorways & Graphics",
    subtitle: "Applying Weaves, Crests & Typography",
    start: 32,
    end: 40,
    toolBadge: "5. TEXTILES & GRAPHICS",
    caption:
      "Click any garment zone with 'Select' to apply custom colors, surface patterns (Stripes, Checker, Camo, Gradient), vector crests, and custom typography.",
    expertKeys: [
      {
        label: "Direct On-Canvas Zone Picking",
        detail:
          "In 'Select' mode, click any panel directly on the garment to target it, then pick a swatch or hex color on the right.",
      },
      {
        label: "All-Over Textile Patterns",
        detail:
          "Open 'Assets → Patterns' to apply woven stripes, checker, camo, or gradients and adjust the Pattern Scale slider.",
      },
      {
        label: "Smart Bounding-Box Handles",
        detail:
          "Click any logo or text layer to drag it, pull the 4 corner handles to resize, or drag the top stem to rotate.",
      },
    ],
    proTip:
      "Use the Layers icon in the top toolbar to reorder layers (Bring Forward / Send Backward), duplicate crests, or lock finished elements.",
    tryAction: {
      label: "Practice Step 5: Patterns & Logos",
      tool: "move",
      patternId: "stripes-v",
    },
  },
  {
    id: 5,
    code: "06",
    title: "3D Cloth Drape & Factory Tech Pack",
    subtitle: "Inspecting in 3D & Exporting Production Files",
    start: 40,
    end: 48,
    toolBadge: "6. 3D DRAPE & TECH PACK",
    caption:
      "Orbit the 3D Draped Cloth model on the right (or click '3D Preview' for full-screen), toggle Studio Lighting, and click 'Export' for 300 DPI PNG, CAD SVG, or Tech Pack!",
    expertKeys: [
      {
        label: "Interactive 3D Cloth Orbit",
        detail:
          "Drag on the 3D viewport to inspect front, side, and back drape with micro-woven and ribbed fabric bump textures.",
      },
      {
        label: "Full-Screen 3D Preview Tab",
        detail:
          "Click the '3D Preview' tab at the top of the canvas to expand the 3D cloth simulation across the entire center stage.",
      },
      {
        label: "Production-Ready Exports",
        detail:
          "Click 'Export' in the top-right header to download 300 DPI Mockup PNGs, Vector CAD SVGs, or a complete Project Spec.",
      },
    ],
    proTip:
      "Press Ctrl+Z / Ctrl+Y at any time to step backward or forward through up to 50 studio actions.",
    tryAction: {
      label: "Practice Step 6: Full Studio",
      tool: "move",
    },
  },
];

export function ScratchDemoModal({
  isOpen,
  onClose,
  onRunLiveOnCanvas,
  onTryModule,
}: Props) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 1.5>(1);
  const [time, setTime] = useState(0); // 0 to 48s

  useEffect(() => {
    if (!isOpen) {
      setTime(0);
      setIsPlaying(true);
      return;
    }
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setTime((prev) => {
        const next = prev + 0.08 * speed;
        return next >= TOTAL_DURATION ? 0 : Number(next.toFixed(2));
      });
    }, 80);

    return () => clearInterval(interval);
  }, [isOpen, isPlaying, speed]);

  const activeChapter =
    CHAPTERS.find((c) => time >= c.start && time < c.end) ||
    CHAPTERS[CHAPTERS.length - 1];

  // Progress inside current 8-second module (0..1)
  const localT = Math.max(0, Math.min(1, (time - activeChapter.start) / 8));

  // Build a real, frame-accurate `project` object fed directly into the production `renderSVG` engine!
  const demoRenderState = useMemo(() => {
    // 1. Dynamic Scratch Config across the 6 modules
    const sc: any = {
      ...JSON.parse(JSON.stringify(DEFAULT_SCRATCH_CONFIG)),
      showCroquis: true,
      baseMode: "block",
      neckType: "crew",
      sleeveType: "short",
      shoulderWidth: 126,
      chestWidth: 148,
      waistWidth: 136,
      hipWidth: 148,
      garmentLength: 590,
      cutSplitMode: "none",
      cutY: 330,
      explodeAmount: 0,
      customCuts: [],
      parts: {
        sidePanel: true,
        yoke: false,
        zipper: false,
        placket: false,
        pocket: false,
        hood: false,
        hemband: true,
        cuffs: true,
        sleeveStripes: false,
      },
    };

    // Module 1 (0..8s): Morph Neckline, Sleeves & Fit
    if (activeChapter.id === 0) {
      if (localT < 0.3) {
        sc.neckType = "crew";
        sc.sleeveType = "sleeveless";
        sc.garmentLength = 460;
      } else if (localT < 0.65) {
        sc.neckType = "v";
        sc.sleeveType = "short";
        sc.waistWidth = 114;
        sc.garmentLength = 580;
      } else {
        sc.neckType = "stand";
        sc.sleeveType = "long";
        sc.shoulderWidth = 134;
        sc.waistWidth = 128;
        sc.garmentLength = 605;
        sc.parts.zipper = true;
      }
    } else {
      // Modules 2..6 build upon the tailored long-sleeve stand-collar jacket block
      sc.neckType = "stand";
      sc.sleeveType = "long";
      sc.shoulderWidth = 132;
      sc.waistWidth = 128;
      sc.garmentLength = 600;
      sc.parts.zipper = true;
    }

    // Module 2 (8..16s): Laser Seam Cutting & Panel Splitting
    if (activeChapter.id === 1) {
      if (localT < 0.35) {
        sc.cutSplitMode = "center-split";
      } else if (localT < 0.68) {
        sc.cutSplitMode = "princess";
      } else {
        sc.cutSplitMode = "chevron-v";
        sc.cutY = 330;
      }
    } else if (activeChapter.id >= 2) {
      sc.cutSplitMode = "chevron-v";
      sc.cutY = 330;
    }

    // Module 3 (16..24s): Exploded Flat Pattern & Sewing Assembly
    if (activeChapter.id === 2) {
      sc.parts.pocket = localT > 0.5;
      // Smoothly separate 0 -> 90% then sew back 90% -> 0%
      if (localT < 0.55) {
        const k = Math.min(1, localT / 0.35);
        sc.baseMode = "exploded";
        sc.explodeAmount = Math.round(90 * k);
      } else {
        const k = Math.max(0, 1 - (localT - 0.55) / 0.35);
        sc.explodeAmount = Math.round(90 * k);
        sc.baseMode = sc.explodeAmount > 10 ? "exploded" : "block";
      }
    } else if (activeChapter.id >= 3) {
      sc.parts.pocket = true;
    }

    // Module 4 (24..32s): Symmetrical CAD Drawing & Filled Pocket Panels
    const frontLayers: any[] = [];
    if (activeChapter.id >= 3) {
      const drawK =
        activeChapter.id === 3 ? Math.min(1, Math.max(0.1, localT / 0.7)) : 1;
      const endY = Math.round(250 + 185 * drawK);
      frontLayers.push({
        id: "demo-sym-seam",
        name: "Couture Seam",
        kind: "path",
        d: `M 235 250 Q 262 ${(250 + endY) / 2} 242 ${endY}`,
        mirrorD: `M 365 250 Q 338 ${(250 + endY) / 2} 358 ${endY}`,
        stroke: "#F59E0B",
        strokeWidth: 4,
        dash: "7 4",
        closedPanel: activeChapter.id === 3 && localT > 0.65,
        fillPath:
          activeChapter.id === 3 && localT > 0.65 ? "#0E6E55" : "none",
        x: 300,
        y: 350,
        scale: 1,
        rotation: 0,
        visible: true,
      });
    }

    // Module 5 & 6 (32..48s): Textile Patterns, Crests & Typography
    const bodyStyle =
      activeChapter.id === 4 && localT > 0.25 && localT < 0.75
        ? "stripes-v"
        : "solid";

    if (activeChapter.id >= 4) {
      const logoScale =
        activeChapter.id === 4
          ? 0.38 + 0.14 * Math.sin(localT * Math.PI)
          : 0.46;
      frontLayers.push(
        {
          id: "demo-crest",
          name: "Atelier Crest",
          kind: "art",
          artId: "gen-shield",
          x: 348,
          y: 258,
          scale: logoScale,
          rotation: 0,
          visible: true,
        },
        {
          id: "demo-brand",
          name: "Brand Typography",
          kind: "text",
          text: "FASHION-LAB",
          font: "Montserrat",
          size: 22,
          x: 300,
          y: 368,
          scale: 1,
          rotation: 0,
          fill: "#FFFFFF",
          visible: true,
        }
      );
    }

    const zoneColors: Record<string, string> = {
      body: "#062D24",
      cutTop:
        activeChapter.id === 4 && localT > 0.6 ? "#0E6E55" : "#10B981",
      cutL: "#10B981",
      cutR: "#10B981",
      cutBottom: "#0E6E55",
      panelL: "#10B981",
      panelR: "#10B981",
      collar: "#0E6E55",
      sleeveL: "#0A3A2F",
      sleeveR: "#0A3A2F",
      cuffL: "#10B981",
      cuffR: "#10B981",
      hemBand: "#0E6E55",
      pocket: "#0A3A2F",
      zipper: "#FFFFFF",
    };

    const zonesObj: Record<string, any> = {};
    for (const [k, col] of Object.entries(zoneColors)) {
      zonesObj[k] = {
        style: k === "body" ? bodyStyle : "solid",
        colors: [col, "#0E6E55", "#FFFFFF"],
        params: { scale: 55, width: 20, gap: 20, size: 65 },
      };
    }

    const projectFront = {
      name: "Masterclass Demo",
      garment: "custom-scratch",
      scratchConfig: sc,
      view: "front",
      zones: zonesObj,
      layers: {
        front: frontLayers,
        back: [
          {
            id: "demo-back-num",
            name: "Back Number",
            kind: "text",
            text: "01",
            font: "Anton",
            size: 96,
            x: 300,
            y: 330,
            scale: 1,
            rotation: 0,
            fill: "#FFFFFF",
            visible: true,
          },
        ],
      },
      mockup: {
        shading: true,
        texture: "knit",
      },
    };

    const frontSvg = renderSVG(projectFront, {
      view: "front",
      guides: activeChapter.id === 4,
      width: 600,
      height: 700,
    });

    const backSvg = renderSVG(
      { ...projectFront, view: "back" },
      {
        view: "back",
        width: 600,
        height: 700,
      }
    );

    return { frontSvg, backSvg, sc };
  }, [activeChapter.id, localT]);

  if (!isOpen) return null;

  const formatSec = (s: number) => {
    const sec = Math.floor(s);
    return `0:${sec < 10 ? "0" : ""}${sec}`;
  };

  const jumpToChapter = (idx: number) => {
    const target = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, idx))];
    setTime(target.start + 0.05);
    setIsPlaying(true);
  };

  const STEP_PILLS = [
    { id: 0, label: "Shape", icon: Sliders },
    { id: 1, label: "Cut", icon: Scissors },
    { id: 2, label: "Join", icon: Link2 },
    { id: 3, label: "Draw", icon: PenTool },
    { id: 4, label: "Style", icon: Layers },
    { id: 5, label: "3D", icon: Box },
  ];

  return (
    <Dialog
      onClose={onClose}
      title="Studio tutorial"
      description={`${CHAPTERS.length} short lessons · ${TOTAL_DURATION} seconds`}
      className="max-w-5xl max-h-[92vh]"
      bodyClassName="flex flex-col overflow-hidden select-none"
    >
      {/* Lessons */}
      <div role="tablist" aria-label="Lessons" className="grid grid-cols-3 md:grid-cols-6 border-b border-line px-3 gap-1 shrink-0">
        {CHAPTERS.map((chap) => {
          const isCurrent = activeChapter.id === chap.id;
          const isDone = time >= chap.end;
          return (
            <button
              key={chap.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => jumpToChapter(chap.id)}
              className={`-mb-px py-2 px-1.5 text-left border-b-2 transition-colors cursor-pointer ${
                isCurrent ? "border-brand text-ink" : "border-transparent text-ink-2 hover:text-ink"
              }`}
            >
              <span className="flex items-center justify-between text-xs text-muted">
                Lesson {chap.code}
                {isDone && <CheckCircle2 className="size-3 text-success" aria-label="watched" />}
              </span>
              <span className={`block text-xs truncate ${isCurrent ? "font-semibold" : ""}`}>{chap.title}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-[390px]">
        {/* Player stage (intentionally dark, like a video) */}
        <div className="flex-1 relative bg-sidebar text-white flex flex-col justify-between overflow-hidden p-4">
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 bg-black/40 rounded-lg px-2.5 py-1 text-xs">
              <span className="size-1.5 rounded-full bg-success" aria-hidden />
              {activeChapter.toolBadge}
            </span>
            <div className="hidden md:flex items-center gap-0.5 bg-black/40 rounded-lg p-0.5 text-xs" aria-hidden>
              {STEP_PILLS.map((item) => {
                const Icon = item.icon;
                const active = activeChapter.id === item.id;
                return (
                  <span
                    key={item.id}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-md ${active ? "bg-card text-ink font-medium" : "text-white/60"}`}
                  >
                    <Icon className="size-3" />
                    {item.label}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 flex-1 flex items-center justify-center gap-6 my-2 overflow-hidden">
            <div className="relative w-[245px] h-[285px] bg-card rounded-xl shadow-2xl flex items-center justify-center p-2 overflow-hidden">
              <Badge tone="brand" className="absolute top-2 left-2">
                {demoRenderState.sc.explodeAmount > 10 ? `Pieces separated ${demoRenderState.sc.explodeAmount}%` : "2D pattern"}
              </Badge>
              <div
                className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: demoRenderState.frontSvg }}
              />
              {activeChapter.id === 1 && (
                <svg viewBox="0 0 600 700" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
                  <line
                    x1="135"
                    y1="295"
                    x2={135 + 330 * Math.min(1, localT * 1.4)}
                    y2={localT < 0.35 ? 295 : 295 + 65 * Math.sin(Math.min(1, localT * 1.4) * Math.PI)}
                    stroke="#EF4444"
                    strokeWidth="4"
                    strokeDasharray="10 6"
                  />
                  <circle
                    cx={135 + 330 * Math.min(1, localT * 1.4)}
                    cy={localT < 0.35 ? 295 : 295 + 65 * Math.sin(Math.min(1, localT * 1.4) * Math.PI)}
                    r="8"
                    fill="#EF4444"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                </svg>
              )}
              {activeChapter.id === 3 && (
                <div className="absolute inset-y-3 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-success pointer-events-none" />
              )}
            </div>

            <div className="relative w-[195px] h-[285px] bg-black/30 rounded-xl flex flex-col items-center justify-between p-3 overflow-hidden">
              <span className="self-start text-xs text-white/70">3D and back view</span>
              <div
                style={{
                  transform:
                    activeChapter.id === 5 ? `rotateY(${Math.round(Math.sin(localT * Math.PI * 2) * 22)}deg) scale(1.04)` : "none",
                }}
                className="w-full flex-1 flex items-center justify-center transition-transform duration-150 [&>svg]:w-full [&>svg]:h-full drop-shadow-[0_12px_20px_rgba(0,0,0,0.6)]"
                dangerouslySetInnerHTML={{
                  __html: activeChapter.id === 5 && localT > 0.45 ? demoRenderState.backSvg : demoRenderState.frontSvg,
                }}
              />
            </div>
          </div>

          <p aria-live="polite" className="relative z-10 bg-black/50 rounded-lg px-4 py-2.5 text-sm text-white/90">
            {activeChapter.caption}
          </p>
        </div>

        {/* Lesson notes */}
        <aside aria-label="Lesson notes" className="w-full lg:w-[320px] border-l border-line p-4 flex flex-col justify-between shrink-0 overflow-y-auto">
          <div className="space-y-3">
            <div>
              <p className="text-xs text-muted">Lesson {activeChapter.code} of {String(CHAPTERS.length).padStart(2, "0")}</p>
              <h3 className="text-sm font-semibold text-ink mt-0.5">{activeChapter.title}</h3>
              <p className="text-xs text-ink-2">{activeChapter.subtitle}</p>
            </div>
            <ol className="space-y-2">
              {activeChapter.expertKeys.map((item, idx) => (
                <li key={idx} className="p-2.5 rounded-lg bg-surface border border-line">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-ink">
                    <span className="size-4 rounded-full bg-brand-soft text-brand text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    {item.label}
                  </p>
                  <p className="text-xs text-ink-2 mt-0.5 pl-5">{item.detail}</p>
                </li>
              ))}
            </ol>
            <div className="p-2.5 rounded-lg bg-accent-soft border border-accent/30">
              <p className="text-xs font-medium text-ink">Tip</p>
              <p className="text-xs text-ink-2 mt-0.5">{activeChapter.proTip}</p>
            </div>
          </div>
          {onTryModule && (
            <Button
              className="w-full mt-4"
              onClick={() => {
                onClose();
                onTryModule(activeChapter.tryAction);
              }}
            >
              {activeChapter.tryAction.label} <ChevronRight aria-hidden />
            </Button>
          )}
        </aside>
      </div>

      {/* Transport */}
      <div className="px-4 py-3 border-t border-line flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1.5 flex-1 min-w-[280px]">
          <Button variant="ghost" size="icon-sm" onClick={() => jumpToChapter(activeChapter.id - 1)} aria-label="Previous lesson">
            <SkipBack aria-hidden />
          </Button>
          <Button size="icon" onClick={() => setIsPlaying((p) => !p)} aria-label={isPlaying ? "Pause" : "Play"}>
            {isPlaying ? <Pause className="fill-current" aria-hidden /> : <Play className="fill-current" aria-hidden />}
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => jumpToChapter(activeChapter.id + 1)} aria-label="Next lesson">
            <SkipForward aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              setTime(0);
              setIsPlaying(true);
            }}
            aria-label="Restart"
          >
            <RotateCcw aria-hidden />
          </Button>
          <Button
            variant="secondary"
            size="xs"
            className="font-mono"
            onClick={() => setSpeed((s) => (s === 1 ? 1.5 : 1))}
            aria-label={`Playback speed ${speed}×`}
          >
            {speed}×
          </Button>
          <input
            type="range"
            aria-label="Position"
            min={0}
            max={TOTAL_DURATION}
            step={0.1}
            value={time}
            onChange={(e) => setTime(Number(e.target.value))}
            className="flex-1 h-1.5 accent-brand cursor-pointer"
          />
          <span className="text-xs font-mono text-ink-2 tabular-nums">
            {formatSec(time)} / {formatSec(TOTAL_DURATION)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onRunLiveOnCanvas && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onRunLiveOnCanvas();
              }}
            >
              <Sparkles aria-hidden /> Build it on my canvas
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
