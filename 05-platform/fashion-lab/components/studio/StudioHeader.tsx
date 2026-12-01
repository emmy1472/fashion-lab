"use client";

import { useState } from "react";
import {
  Save,
  Download,
  ChevronDown,
  Check,
  Share2,
  RotateCcw,
  RotateCw,
  Scissors,
  Columns2,
  Box,
  Palette,
} from "lucide-react";
import { useGarmentProject, useGarmentSaveStatus } from "@/lib/production/store";
import { downloadDxfAamaFile } from "@/lib/production/exportDxfAama";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/menu";

export type StudioMode = "cad" | "artwork";
export type LayoutMode = "split" | "split50" | "split60" | "split40" | "max3d" | "max2d";
export type ExportFormat = "png" | "svg" | "pdf" | "zip";

interface Props {
  activeMode?: StudioMode;
  layoutMode?: LayoutMode;
  onModeChange?: (mode: StudioMode) => void;
  onLayoutChange?: (layout: LayoutMode) => void;
  onSave?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onExport?: (format: ExportFormat) => void;
  onOpenDemo?: () => void;
  onOpenOutfitBuilder?: () => void;
  isSaving?: boolean;
}

/** Studio toolbar. Project identity and save status live in the project shell above it. */
export function StudioHeader({
  activeMode = "cad",
  layoutMode = "split",
  onModeChange,
  onLayoutChange,
  onSave,
  onUndo,
  onRedo,
  canUndo = true,
  canRedo = false,
  onExport,
  isSaving = false,
}: Props) {
  const project = useGarmentProject();
  const saveStatus = useGarmentSaveStatus();
  const [isSaved, setIsSaved] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const saving = isSaving || saveStatus.status === "saving";

  const handleSave = () => {
    onSave?.();
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setIsShared(true);
    setTimeout(() => setIsShared(false), 2500);
  };

  return (
    <header className="h-12 bg-card border-b border-line px-3 sm:px-4 flex items-center justify-between gap-3 shrink-0 z-20 select-none">
      {/* Left: mode + history */}
      <div className="flex items-center gap-3 min-w-0">
        <SegmentedControl
          label="Studio mode"
          size="sm"
          value={activeMode}
          onChange={(m) => onModeChange?.(m)}
          options={[
            { value: "cad", label: "Pattern", icon: Scissors },
            { value: "artwork", label: "Artwork", icon: Palette },
          ]}
        />
        <div className="hidden md:flex items-center gap-0.5">
          <Button variant="ghost" size="icon-sm" onClick={onUndo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
            <RotateCcw aria-hidden />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onRedo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Y)">
            <RotateCw aria-hidden />
          </Button>
        </div>
      </div>

      {/* Centre: 3D / 2D split (pattern mode only) */}
      {onLayoutChange && activeMode === "cad" && (
        <SegmentedControl
          className="hidden lg:inline-flex"
          label="Viewport layout"
          size="sm"
          value={layoutMode === "split" ? "split50" : layoutMode}
          onChange={onLayoutChange}
          options={[
            { value: "split50", label: "50/50", icon: Columns2 },
            { value: "split60", label: "60/40" },
            { value: "split40", label: "40/60" },
            { value: "max3d", label: "3D only", icon: Box },
            { value: "max2d", label: "2D only", icon: Scissors },
          ]}
        />
      )}

      {/* Right: share, save, export */}
      <div className="flex items-center gap-2 shrink-0">
        <Button
          variant="secondary"
          size="icon"
          onClick={handleShare}
          aria-label={isShared ? "Link copied" : "Copy link to this project"}
          title={isShared ? "Link copied" : "Copy link"}
        >
          {isShared ? <Check className="text-brand" aria-hidden /> : <Share2 aria-hidden />}
        </Button>

        <Button variant="secondary" size="sm" onClick={handleSave} disabled={saving}>
          {isSaved ? <Check className="text-brand" aria-hidden /> : <Save aria-hidden />}
          {saving ? "Saving…" : isSaved ? "Saved" : "Save"}
        </Button>

        <Menu
          trigger={(props) => (
            <Button size="sm" {...props}>
              <Download aria-hidden /> Export <ChevronDown className="opacity-80" aria-hidden />
            </Button>
          )}
        >
          {(close) => (
            <>
              <MenuItem hint=".dxf" onSelect={() => { close(); downloadDxfAamaFile(project); }}>
                Pattern for plotter (DXF-AAMA)
              </MenuItem>
              <MenuItem hint=".pdf" onSelect={() => { close(); onExport?.("pdf"); }}>
                Spec sheet
              </MenuItem>
              <MenuSeparator />
              <MenuItem hint=".png" onSelect={() => { close(); onExport?.("png"); }}>
                Artwork mockup (300 DPI)
              </MenuItem>
              <MenuItem hint=".svg" onSelect={() => { close(); onExport?.("svg"); }}>
                Artwork vector
              </MenuItem>
              <MenuSeparator />
              <MenuItem hint=".zip" onSelect={() => { close(); onExport?.("zip"); }}>
                Everything (production kit)
              </MenuItem>
            </>
          )}
        </Menu>
      </div>
    </header>
  );
}
