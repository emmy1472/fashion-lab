"use client";

import { useState } from "react";
import {
  Search,
  Shirt,
  Sparkles,
  ChevronRight,
  Upload,
  Layers,
  Scissors,
  Award,
  ShoppingBag,
  X,
  PenTool,
  RotateCcw,
  Check,
  Play,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Tabs } from "@/components/ui/tabs";

export interface CustomCutLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  joined?: boolean;
  stitchType?: string;
}

export interface ScratchConfig {
  baseMode: "block" | "exploded" | "croquis";
  neckType: "crew" | "v" | "deepv" | "scoop" | "square" | "stand" | "hood";
  sleeveType: "sleeveless" | "cap" | "short" | "three-quarter" | "long" | "bell";
  shoulderWidth: number;
  chestWidth: number;
  waistWidth: number;
  hipWidth: number;
  garmentLength: number;
  cutSplitMode?:
    | "none"
    | "center-split"
    | "princess"
    | "colorblock-h"
    | "diagonal-sash"
    | "chevron-v"
    | "empire-curve";
  cutY?: number;
  explodeAmount?: number;
  showCroquis?: boolean;
  customCuts?: CustomCutLine[];
  parts: {
    sidePanel: boolean;
    yoke: boolean;
    zipper: boolean;
    placket: boolean;
    pocket: boolean;
    hood: boolean;
    hemband: boolean;
    cuffs: boolean;
    sleeveStripes: boolean;
  };
}

interface Props {
  garments: any[];
  categories: string[];
  selectedGarmentId: string;
  onSelectGarment: (id: string) => void;
  scratchConfig?: ScratchConfig;
  onUpdateScratchConfig?: (next: ScratchConfig) => void;
  onActivateCanvasTool?: (
    tool: "select" | "move" | "scale" | "rotate" | "draw" | "cut" | "join"
  ) => void;
  onOpenDemo?: () => void;
  patterns: any[];
  selectedPatternId: string;
  onSelectPattern: (id: string) => void;
  emblems: any[];
  onAddEmblem: (id: string) => void;
  onUploadImage?: (file: File) => void;
}

const FEATURED_GARMENTS = [
  { id: "track-jacket", name: "Jacket", category: "Outerwear" },
  { id: "hoodie", name: "Hoodie", category: "Tops" },
  { id: "tee", name: "T-Shirt", category: "Tops" },
  { id: "denim-jeans", name: "Wide-Leg Jeans", category: "Bottoms" },
  { id: "drawstring-jeans", name: "Drawstring Jeans", category: "Bottoms" },
  { id: "joggers", name: "Joggers", category: "Bottoms" },
  { id: "blazer", name: "Coat", category: "Formalwear" },
  { id: "crewneck", name: "Sweater", category: "Tops" },
  { id: "zip-hoodie", name: "Zip Hoodie", category: "Outerwear" },
  { id: "polo", name: "Polo", category: "Tops" },
  { id: "soccer-jersey", name: "Jersey", category: "Jerseys" },
];

const CATEGORY_ROWS = [
  { id: "Tops", label: "Tops", icon: Shirt },
  { id: "Bottoms", label: "Bottoms", icon: Scissors },
  { id: "Outerwear", label: "Outerwear", icon: Layers },
  { id: "Jerseys", label: "Activewear", icon: Award },
  { id: "Dresses", label: "Dresses", icon: Sparkles },
  { id: "Accessories", label: "Accessories", icon: ShoppingBag },
];

export function AssetsRail({
  garments,
  selectedGarmentId,
  onSelectGarment,
  scratchConfig,
  onUpdateScratchConfig,
  onActivateCanvasTool,
  onOpenDemo,
  patterns,
  selectedPatternId,
  onSelectPattern,
  emblems,
  onAddEmblem,
  onUploadImage,
}: Props) {
  const [activeTab, setActiveTab] = useState<
    "garments" | "graphics" | "logos" | "patterns"
  >("garments");
  const [scratchStep, setScratchStep] = useState<"shape" | "cut" | "join">("shape");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string | null>(
    null
  );

  const isScratchSelected = selectedGarmentId === "custom-scratch";

  const updateScratch = (patch: Partial<ScratchConfig>) => {
    if (!scratchConfig || !onUpdateScratchConfig) return;
    onUpdateScratchConfig({
      ...scratchConfig,
      ...patch,
    });
  };

  const toggleScratchPart = (partKey: keyof ScratchConfig["parts"]) => {
    if (!scratchConfig || !onUpdateScratchConfig) return;
    onUpdateScratchConfig({
      ...scratchConfig,
      parts: {
        ...scratchConfig.parts,
        [partKey]: !scratchConfig.parts[partKey],
      },
    });
  };

  const handleJoinAllPieces = () => {
    if (!scratchConfig || !onUpdateScratchConfig) return;
    const joinedCuts = (scratchConfig.customCuts || []).map((c) => ({
      ...c,
      joined: true,
    }));
    onUpdateScratchConfig({
      ...scratchConfig,
      baseMode: "block",
      explodeAmount: 0,
      customCuts: joinedCuts,
    });
  };

  // Determine active fit preset for friendly 1-click selection
  const currentFitId = (() => {
    if (!scratchConfig) return "regular";
    if (scratchConfig.garmentLength <= 475) return "cropped";
    if (scratchConfig.hipWidth >= 195) return "dress";
    if (scratchConfig.waistWidth >= 152) return "oversized";
    if (scratchConfig.waistWidth <= 118) return "fitted";
    return "regular";
  })();

  const applyFriendlyFit = (fit: "cropped" | "fitted" | "regular" | "oversized" | "dress") => {
    if (fit === "cropped") {
      updateScratch({
        shoulderWidth: 112,
        chestWidth: 136,
        waistWidth: 122,
        hipWidth: 130,
        garmentLength: 445,
      });
    } else if (fit === "fitted") {
      updateScratch({
        shoulderWidth: 118,
        chestWidth: 140,
        waistWidth: 112,
        hipWidth: 142,
        garmentLength: 575,
      });
    } else if (fit === "regular") {
      updateScratch({
        shoulderWidth: 126,
        chestWidth: 148,
        waistWidth: 136,
        hipWidth: 148,
        garmentLength: 590,
      });
    } else if (fit === "oversized") {
      updateScratch({
        shoulderWidth: 142,
        chestWidth: 164,
        waistWidth: 160,
        hipWidth: 162,
        garmentLength: 615,
      });
    } else if (fit === "dress") {
      updateScratch({
        shoulderWidth: 116,
        chestWidth: 138,
        waistWidth: 110,
        hipWidth: 215,
        garmentLength: 665,
      });
    }
  };

  // Render authentic vector silhouette thumbnail directly from garment's anatomical zones
  const renderGarmentThumbnail = (g: any, isPrimarySelected: boolean) => {
    try {
      const zones = typeof g?.zones === "function" ? g.zones("front") : [];
      if (!zones || zones.length === 0) throw new Error("No zones");

      const colors: Record<string, string> = isPrimarySelected
        ? {
            primary: "#062D24",
            secondary: "#10B981",
            accent: "#0E6E55",
            tertiary: "#FFFFFF",
          }
        : {
            primary: "#4B5563",
            secondary: "#9CA3AF",
            accent: "#374151",
            tertiary: "#E5E7EB",
          };

      return (
        <svg
          viewBox="40 50 520 600"
          className="w-full h-full object-contain"
          preserveAspectRatio="xMidYMid meet"
        >
          {zones.map((z: any, idx: number) => {
            if (z.strokeOnly) {
              return (
                <path
                  key={idx}
                  d={z.d}
                  fill="none"
                  stroke={colors[z.role] || "#10B981"}
                  strokeWidth={z.width || 4}
                  strokeLinecap="round"
                />
              );
            }
            return (
              <path
                key={idx}
                d={z.d}
                fill={colors[z.role] || "#4B5563"}
                stroke="#ffffff"
                strokeWidth="1"
              />
            );
          })}
        </svg>
      );
    } catch {
      return (
        <svg viewBox="0 0 100 100" className="w-8 h-8 text-muted" fill="currentColor">
          <path d="M30 20 L40 10 L60 10 L70 20 L90 35 L80 50 L70 42 L70 90 L30 90 L30 42 L20 50 L10 35 Z" />
        </svg>
      );
    }
  };

  const displayedGarments = (() => {
    const q = searchQuery.trim().toLowerCase();
    if (q || activeCategoryFilter) {
      return garments
        .filter((g) => {
          const matchesSearch =
            !q ||
            g.name.toLowerCase().includes(q) ||
            g.category?.toLowerCase().includes(q);
          const matchesCat =
            !activeCategoryFilter || g.category === activeCategoryFilter;
          return matchesSearch && matchesCat;
        })
        .slice(0, 9);
    }
    return FEATURED_GARMENTS.map((item) => {
      const matched = garments.find((g) => g.id === item.id) || garments[0];
      return { ...matched, id: item.id, displayName: item.name };
    });
  })();

  const isSeparated =
    scratchConfig?.baseMode === "exploded" ||
    (scratchConfig?.explodeAmount || 0) > 10;

  const q = searchQuery.trim().toLowerCase();
  const filteredEmblems = (q
    ? emblems.filter((a) => `${a.name || ""} ${a.id}`.toLowerCase().includes(q))
    : emblems.slice(0, 24)
  ) as { id: string; name?: string }[];
  const filteredPatterns = (q
    ? patterns.filter((p) => `${p.name || ""} ${p.id} ${p.group || ""}`.toLowerCase().includes(q))
    : patterns
  ) as { id: string; name?: string; group?: string }[];

  return (
    <aside aria-label="Assets" className="w-[240px] bg-card border-r border-line flex flex-col h-full select-none shrink-0">
      <div className="h-11 px-4 border-b border-line flex items-center justify-between shrink-0">
        <h2 className="text-sm font-semibold text-ink">Assets</h2>
        {activeCategoryFilter && (
          <Badge tone="brand" className="pr-1">
            {activeCategoryFilter}
            <button
              type="button"
              onClick={() => setActiveCategoryFilter(null)}
              aria-label={`Clear ${activeCategoryFilter} filter`}
              className="rounded-full p-0.5 hover:bg-brand/10 cursor-pointer"
            >
              <X aria-hidden />
            </button>
          </Badge>
        )}
      </div>

      <Tabs
        label="Asset type"
        fill
        className="px-3 shrink-0"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: "garments", label: "Garments" },
          { value: "graphics", label: "Graphics" },
          { value: "logos", label: "Logos" },
          { value: "patterns", label: "Fills" },
        ]}
      />

      {activeTab !== "logos" && (
        <div className="px-3 pt-3 shrink-0">
          <div className="relative">
            <Search className="size-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden />
            <Input
              size="sm"
              aria-label={`Search ${activeTab}`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab === "patterns" ? "fills" : activeTab}…`}
              className="pl-8"
            />
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {activeTab === "garments" && (
          <>
            {/* Start from a blank block */}
            <button
              type="button"
              onClick={() => onSelectGarment("custom-scratch")}
              aria-pressed={isScratchSelected}
              className={`w-full p-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                isScratchSelected
                  ? "border-brand/40 bg-brand-soft"
                  : "border-dashed border-line-strong hover:border-brand/50 hover:bg-surface"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="size-8 rounded-lg bg-brand text-white flex items-center justify-center shrink-0">
                  <Scissors className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-ink truncate">Start from scratch</span>
                  <span className="block text-xs text-muted truncate">Shape, cut and join</span>
                </span>
              </span>
              <ChevronRight
                className={`size-4 text-brand shrink-0 transition-transform ${isScratchSelected ? "rotate-90" : ""}`}
                aria-hidden
              />
            </button>

            {onOpenDemo && (
              <Button variant="secondary" size="xs" className="w-full" onClick={onOpenDemo}>
                <Play className="fill-current" aria-hidden /> Watch the 48-second tutorial
              </Button>
            )}

            {/* Guided builder: 1. Shape → 2. Cut → 3. Join */}
            {isScratchSelected && scratchConfig && (
              <div className="p-2.5 rounded-xl border border-line bg-surface space-y-3">
                <SegmentedControl
                  label="Build step"
                  size="sm"
                  className="w-full [&>button]:flex-1"
                  value={scratchStep}
                  onChange={(step) => {
                    setScratchStep(step);
                    if (step === "cut" || step === "join") onActivateCanvasTool?.(step);
                  }}
                  options={[
                    { value: "shape", label: "1. Shape" },
                    { value: "cut", label: "2. Cut" },
                    { value: "join", label: "3. Join" },
                  ]}
                />

                {scratchStep === "shape" && (
                  <div className="space-y-3">
                    <ChoiceGroup label="Neckline" columns={3}>
                      {[
                        { id: "crew", label: "Crew" },
                        { id: "v", label: "V-neck" },
                        { id: "scoop", label: "Scoop" },
                        { id: "square", label: "Square" },
                        { id: "stand", label: "Collar" },
                        { id: "hood", label: "Hood" },
                      ].map((n) => (
                        <Button
                          key={n.id}
                          variant="secondary"
                          size="xs"
                          pressed={scratchConfig.neckType === n.id}
                          onClick={() =>
                            updateScratch({
                              neckType: n.id as ScratchConfig["neckType"],
                              parts: { ...scratchConfig.parts, hood: n.id === "hood" },
                            })
                          }
                        >
                          {n.label}
                        </Button>
                      ))}
                    </ChoiceGroup>

                    <ChoiceGroup label="Sleeves" columns={3}>
                      {[
                        { id: "sleeveless", label: "None" },
                        { id: "short", label: "Short" },
                        { id: "long", label: "Long" },
                      ].map((s) => (
                        <Button
                          key={s.id}
                          variant="secondary"
                          size="xs"
                          pressed={scratchConfig.sleeveType === s.id}
                          onClick={() => updateScratch({ sleeveType: s.id as ScratchConfig["sleeveType"] })}
                        >
                          {s.label}
                        </Button>
                      ))}
                    </ChoiceGroup>

                    <ChoiceGroup label="Fit and length" columns={2}>
                      {[
                        { id: "cropped", label: "Cropped" },
                        { id: "fitted", label: "Fitted" },
                        { id: "regular", label: "Regular" },
                        { id: "oversized", label: "Oversized" },
                        { id: "dress", label: "A-line dress" },
                      ].map((f) => (
                        <Button
                          key={f.id}
                          variant="secondary"
                          size="xs"
                          pressed={currentFitId === f.id}
                          onClick={() => applyFriendlyFit(f.id as Parameters<typeof applyFriendlyFit>[0])}
                        >
                          {f.label}
                        </Button>
                      ))}
                    </ChoiceGroup>
                  </div>
                )}

                {scratchStep === "cut" && (
                  <div className="space-y-3">
                    <p className="text-xs text-ink-2">Pick a cut, or drag across the garment to slice it into panels you can colour.</p>
                    <ChoiceGroup label="Cut style" columns={2}>
                      {[
                        { id: "none", label: "No cut" },
                        { id: "center-split", label: "Left / right" },
                        { id: "colorblock-h", label: "Top / bottom" },
                        { id: "chevron-v", label: "V across chest" },
                        { id: "diagonal-sash", label: "Diagonal" },
                        { id: "princess", label: "3 panels" },
                      ].map((c) => (
                        <Button
                          key={c.id}
                          variant="secondary"
                          size="xs"
                          className="truncate"
                          pressed={(scratchConfig.cutSplitMode || "none") === c.id}
                          onClick={() => updateScratch({ cutSplitMode: c.id as ScratchConfig["cutSplitMode"] })}
                        >
                          {c.label}
                        </Button>
                      ))}
                    </ChoiceGroup>

                    <div className="grid grid-cols-2 gap-1.5">
                      <Button variant="secondary" size="xs" onClick={() => onActivateCanvasTool?.("cut")}>
                        <Scissors aria-hidden /> Knife cut
                      </Button>
                      <Button variant="secondary" size="xs" onClick={() => onActivateCanvasTool?.("draw")}>
                        <PenTool aria-hidden /> Draw panel
                      </Button>
                    </div>

                    {(scratchConfig.customCuts?.length || 0) > 0 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        className="w-full text-danger hover:text-danger"
                        onClick={() => updateScratch({ customCuts: [] })}
                      >
                        <RotateCcw aria-hidden /> Remove my knife cuts
                      </Button>
                    )}
                  </div>
                )}

                {scratchStep === "join" && (
                  <div className="space-y-3">
                    <p className="text-xs text-ink-2">Pull the pieces apart to inspect the seams, or sew them back into one garment.</p>
                    <SegmentedControl
                      label="Piece layout"
                      size="sm"
                      className="w-full [&>button]:flex-1"
                      value={isSeparated ? "separate" : "joined"}
                      onChange={(v) =>
                        v === "separate"
                          ? updateScratch({ baseMode: "exploded", explodeAmount: 85 })
                          : handleJoinAllPieces()
                      }
                      options={[
                        { value: "separate", label: "Separate", icon: Scissors },
                        { value: "joined", label: "Sewn", icon: Check },
                      ]}
                    />

                    <ChoiceGroup label="Details" columns={2}>
                      {[
                        { key: "sidePanel", label: "Side panels" },
                        { key: "zipper", label: "Zip" },
                        { key: "pocket", label: "Pocket" },
                        { key: "placket", label: "Buttons" },
                      ].map((part) => {
                        const key = part.key as keyof ScratchConfig["parts"];
                        return (
                          <Button
                            key={part.key}
                            variant="secondary"
                            size="xs"
                            pressed={scratchConfig.parts[key]}
                            onClick={() => toggleScratchPart(key)}
                          >
                            {part.label}
                          </Button>
                        );
                      })}
                    </ChoiceGroup>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-ink">Templates</h3>
              <div className="grid grid-cols-3 gap-2">
                {displayedGarments.map((item) => {
                  const isSelected = selectedGarmentId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectGarment(item.id)}
                      aria-pressed={isSelected}
                      className={`p-1.5 rounded-lg border text-center cursor-pointer transition-colors flex flex-col items-center ${
                        isSelected
                          ? "border-brand bg-brand-soft"
                          : "border-line bg-surface hover:border-line-strong hover:bg-card"
                      }`}
                    >
                      <span className="w-full h-12 flex items-center justify-center p-0.5 mb-1 overflow-hidden pointer-events-none" aria-hidden>
                        {renderGarmentThumbnail(item, isSelected)}
                      </span>
                      <span className={`text-xs truncate w-full leading-tight ${isSelected ? "text-brand font-medium" : "text-ink-2"}`}>
                        {item.displayName || item.name}
                      </span>
                    </button>
                  );
                })}
              </div>
              {displayedGarments.length === 0 && (
                <p className="text-xs text-muted text-center py-4">No garments match.</p>
              )}
            </div>

            <div className="space-y-1 pt-3 border-t border-line">
              <h3 className="text-xs font-semibold text-ink mb-1">Categories</h3>
              {CATEGORY_ROWS.map((cat) => {
                const Icon = cat.icon;
                const isActive = activeCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveCategoryFilter(isActive ? null : cat.id)}
                    className={`w-full flex items-center justify-between py-1.5 px-2 rounded-md text-xs transition-colors cursor-pointer ${
                      isActive ? "bg-brand-soft text-brand font-medium" : "text-ink-2 hover:bg-surface hover:text-ink"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className={`size-3.5 ${isActive ? "text-brand" : "text-muted"}`} aria-hidden />
                      {cat.label}
                    </span>
                    <ChevronRight className="size-3.5 text-muted" aria-hidden />
                  </button>
                );
              })}
            </div>
          </>
        )}

        {activeTab === "graphics" && (
          <div className="grid grid-cols-3 gap-2">
            {filteredEmblems.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => onAddEmblem(art.id)}
                title={`Add ${art.name || art.id}`}
                className="p-2 rounded-lg border border-line bg-surface hover:border-brand/50 hover:bg-brand-soft transition-colors flex flex-col items-center justify-center text-center cursor-pointer"
              >
                <Sparkles className="size-5 text-brand" aria-hidden />
                <span className="text-xs text-ink-2 truncate w-full mt-1">{art.name || art.id}</span>
              </button>
            ))}
            {filteredEmblems.length === 0 && (
              <p className="col-span-3 text-xs text-muted text-center py-4">No graphics match.</p>
            )}
          </div>
        )}

        {activeTab === "logos" && (
          <div className="p-5 border border-dashed border-line-strong rounded-xl text-center bg-surface">
            <Upload className="size-5 text-muted mx-auto mb-2" aria-hidden />
            <p className="text-sm font-medium text-ink">Upload your logo or artwork</p>
            <p className="text-xs text-muted mb-3">SVG, PNG or JPG</p>
            <label className={buttonClasses({ size: "xs" })}>
              Choose file
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files?.[0] && onUploadImage) onUploadImage(e.target.files[0]);
                }}
                className="sr-only"
              />
            </label>
          </div>
        )}

        {activeTab === "patterns" && (
          <div className="grid grid-cols-2 gap-1.5">
            {filteredPatterns.map((pat) => {
              const isSelected = selectedPatternId === pat.id;
              return (
                <button
                  key={pat.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectPattern(pat.id)}
                  className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    isSelected ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-card"
                  }`}
                >
                  <span className={`block text-xs capitalize truncate ${isSelected ? "text-brand font-medium" : "text-ink"}`}>
                    {pat.name || pat.id}
                  </span>
                  <span className="block text-xs text-muted capitalize">{pat.group || "Fill"}</span>
                </button>
              );
            })}
            {filteredPatterns.length === 0 && (
              <p className="col-span-2 text-xs text-muted text-center py-4">No fills match.</p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

/** Labelled grid of mutually exclusive or toggle buttons. */
function ChoiceGroup({ label, columns, children }: { label: string; columns: 2 | 3; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-xs font-medium text-ink-2">{label}</p>
      <div className={`grid gap-1 ${columns === 3 ? "grid-cols-3" : "grid-cols-2"}`}>{children}</div>
    </div>
  );
}
