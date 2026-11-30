"use client";

import React, { useState } from "react";
import { Ruler, Scissors, Layers, Wrench, RotateCcw, Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PanelSection } from "@/components/ui/panel-section";
import { Slider } from "@/components/ui/slider";
import { Tabs } from "@/components/ui/tabs";
import {
  GarmentFit3DConfig,
  DEFAULT_FIT_3D_CONFIG,
  FIT_3D_PRESETS,
  FABRIC_3D_PRESETS,
} from "./garment3DBuilder";

interface Fit3DEditorProps {
  fitConfig: GarmentFit3DConfig;
  onChange: (newConfig: GarmentFit3DConfig) => void;
  onReset: () => void;
  onClose: () => void;
  garmentCategory?: string;
  garmentName?: string;
  isExpanded?: boolean;
}

export function Fit3DEditor({
  fitConfig,
  onChange,
  onReset,
  onClose,
  garmentCategory = "Outerwear",
  garmentName = "Garment",
  isExpanded = false,
}: Fit3DEditorProps) {
  const [activeSubTab, setActiveSubTab] = useState<"silhouette" | "sleeves" | "fabric" | "hardware">("silhouette");

  const updateParam = <K extends keyof GarmentFit3DConfig>(key: K, value: GarmentFit3DConfig[K]) => {
    onChange({
      ...fitConfig,
      [key]: value,
      // If user manually adjusts a slider, mark preset as custom
      ...(key !== "fitPreset" ? { fitPreset: undefined } : {}),
    });
  };

  const applyFitPreset = (presetKey: string) => {
    const preset = FIT_3D_PRESETS[presetKey];
    if (!preset) return;
    onChange({
      ...fitConfig,
      ...preset,
      fitPreset: presetKey as any,
    });
  };

  const applyFabricPreset = (fabricKey: string) => {
    const preset = FABRIC_3D_PRESETS[fabricKey];
    if (!preset) return;
    onChange({
      ...fitConfig,
      fabricType: fabricKey as any,
      roughness: preset.roughness,
      sheen: preset.sheen,
      bumpScale: preset.bumpScale,
    });
  };

  const pct = (v: number) => `${Math.round(v * 100)}`;

  const renderSlider = (s: SliderSpec) => {
    const value = (fitConfig[s.key] as number | undefined) ?? s.fallback;
    return (
      <Slider
        key={s.key}
        label={s.label}
        min={s.min}
        max={s.max}
        step={s.step}
        value={value}
        unit={s.unit}
        formatValue={s.format ?? pct}
        marks={s.marks}
        onChange={(v) => updateParam(s.key, v as GarmentFit3DConfig[typeof s.key])}
      />
    );
  };

  return (
    <aside
      aria-label="3D fit and style"
      className={`absolute top-11 bottom-0 right-0 z-30 flex flex-col bg-card/95 backdrop-blur-md shadow-2xl border-l border-line ${
        isExpanded ? "w-[360px]" : "w-full max-w-[320px]"
      }`}
    >
      <div className="h-12 border-b border-line px-4 flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Fit & style</h2>
          <p className="text-xs text-muted truncate max-w-[200px]">{garmentName}</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close fit and style editor">
          <X aria-hidden />
        </Button>
      </div>

      <Tabs
        label="Fit and style sections"
        fill
        className="px-3 shrink-0"
        value={activeSubTab}
        onChange={setActiveSubTab}
        options={[
          { value: "silhouette", label: "Fit", icon: Ruler },
          { value: "sleeves", label: "Sleeves", icon: Scissors },
          { value: "fabric", label: "Fabric", icon: Layers },
          { value: "hardware", label: "Trim", icon: Wrench },
        ]}
      />

      <div className="flex-1 overflow-y-auto p-4">
        {activeSubTab === "silhouette" && (
          <>
            <PanelSection title="Presets" actions={fitConfig.fitPreset ? <Badge tone="brand">In use</Badge> : undefined}>
              <div className="grid gap-1.5">
                {Object.entries(FIT_3D_PRESETS).map(([key, p]) => (
                  <OptionCard
                    key={key}
                    selected={fitConfig.fitPreset === key}
                    onSelect={() => applyFitPreset(key)}
                    title={p.label}
                    description={p.desc}
                  />
                ))}
              </div>
            </PanelSection>
            <PanelSection title="Body and length">{SILHOUETTE_SLIDERS.map(renderSlider)}</PanelSection>
          </>
        )}

        {activeSubTab === "sleeves" && (
          <>
            <PanelSection title="Sleeves">{SLEEVE_SLIDERS.map(renderSlider)}</PanelSection>
            <PanelSection title="Drape">{DRAPE_SLIDERS.map(renderSlider)}</PanelSection>
          </>
        )}

        {activeSubTab === "fabric" && (
          <>
            <PanelSection title="Fabric type">
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(FABRIC_3D_PRESETS).map(([key, f]) => (
                  <OptionCard
                    key={key}
                    selected={fitConfig.fabricType === key}
                    onSelect={() => applyFabricPreset(key)}
                    title={f.label}
                    description={f.desc}
                  />
                ))}
              </div>
            </PanelSection>
            <PanelSection title="Surface">{SURFACE_SLIDERS.map(renderSlider)}</PanelSection>
          </>
        )}

        {activeSubTab === "hardware" && (
          <PanelSection title="Zip finish">
            <div className="grid grid-cols-2 gap-1.5">
              {ZIP_FINISHES.map((z) => (
                <OptionCard
                  key={z.id}
                  selected={(fitConfig.zipperFinish || "silver") === z.id}
                  onSelect={() => updateParam("zipperFinish", z.id as GarmentFit3DConfig["zipperFinish"])}
                  title={z.label}
                  description={z.sub}
                  leading={
                    <span className="size-4 rounded-full border border-ink/15 shrink-0" style={{ backgroundColor: z.hex }} aria-hidden />
                  }
                />
              ))}
            </div>
            <p className="text-xs text-muted">Changes apply to the 3D garment straight away.</p>
          </PanelSection>
        )}
      </div>

      <div className="p-3 border-t border-line flex items-center gap-2 shrink-0">
        <Button variant="secondary" size="sm" className="flex-1" onClick={onReset}>
          <RotateCcw aria-hidden /> Reset
        </Button>
        <Button size="sm" className="flex-1" onClick={onClose}>
          <Check aria-hidden /> Done
        </Button>
      </div>
    </aside>
  );
}

/** Selectable card with a title and short description. */
function OptionCard({
  selected,
  onSelect,
  title,
  description,
  leading,
}: {
  selected: boolean;
  onSelect: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  leading?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`w-full p-2.5 rounded-lg border text-left transition-colors flex items-center gap-2 cursor-pointer ${
        selected ? "border-brand/40 bg-brand-soft" : "border-line bg-card hover:border-line-strong hover:bg-surface"
      }`}
    >
      {leading}
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-medium text-ink">{title}</span>
        {description && <span className="block text-xs text-muted truncate">{description}</span>}
      </span>
      {selected && <Check className="size-3.5 text-brand shrink-0" aria-hidden />}
    </button>
  );
}

type NumericKey = {
  [K in keyof GarmentFit3DConfig]-?: NonNullable<GarmentFit3DConfig[K]> extends number ? K : never;
}[keyof GarmentFit3DConfig];

interface SliderSpec {
  key: NumericKey;
  label: string;
  min: number;
  max: number;
  step: number;
  fallback: number;
  unit?: string;
  format?: (v: number) => React.ReactNode;
  marks?: string[];
}

const lengthLabel = (v: number) =>
  v < 0.95 ? `Cropped ${Math.round(v * 100)}%` : v > 1.05 ? `Longline ${Math.round(v * 100)}%` : "Standard";

const sleeveLabel = (v: number) =>
  v <= 0.4 ? "Short" : v <= 0.75 ? "Three-quarter" : v > 1.05 ? "Extra long" : "Full length";

const SILHOUETTE_SLIDERS: SliderSpec[] = [
  { key: "torsoWidthScale", label: "Chest width", min: 0.85, max: 1.3, step: 0.01, fallback: 1, unit: "%", marks: ["Fitted", "Regular", "Oversized"] },
  { key: "torsoDepthScale", label: "Body depth", min: 0.85, max: 1.3, step: 0.01, fallback: 1, unit: "%" },
  { key: "garmentLengthScale", label: "Length", min: 0.8, max: 1.25, step: 0.01, fallback: 1, format: lengthLabel, marks: ["Cropped", "Standard", "Longline"] },
  { key: "shoulderDrop", label: "Dropped shoulder", min: 0, max: 0.05, step: 0.002, fallback: 0, unit: "mm", format: (v) => Math.round(v * 100), marks: ["None", "Subtle", "Deep"] },
];

const SLEEVE_SLIDERS: SliderSpec[] = [
  { key: "sleeveLengthScale", label: "Sleeve length", min: 0.25, max: 1.25, step: 0.01, fallback: 1, format: sleeveLabel, marks: ["Short", "¾", "Wrist", "Long"] },
  { key: "sleeveVolumeScale", label: "Sleeve fullness", min: 0.8, max: 1.35, step: 0.01, fallback: 1, unit: "%", marks: ["Slim", "Standard", "Full"] },
  { key: "cuffSnugness", label: "Cuff opening", min: 0.65, max: 1.35, step: 0.01, fallback: 1, unit: "%", marks: ["Snug", "Relaxed", "Flared"] },
];

const DRAPE_SLIDERS: SliderSpec[] = [
  { key: "drapeFoldIntensity", label: "Folds and creases", min: 0, max: 2, step: 0.05, fallback: 1, unit: "%", marks: ["Pressed", "Natural", "Heavy"] },
];

const SURFACE_SLIDERS: SliderSpec[] = [
  { key: "roughness", label: "Roughness", min: 0.15, max: 0.95, step: 0.01, fallback: 0.62, unit: "%", marks: ["Glossy", "Soft", "Matte"] },
  { key: "sheen", label: "Sheen", min: 0, max: 0.8, step: 0.02, fallback: 0, unit: "%", marks: ["None", "Silky", "Satin"] },
  { key: "bumpScale", label: "Weave depth", min: 0.0005, max: 0.004, step: 0.0002, fallback: 0.0016, unit: "μm", format: (v) => Math.round(v * 10000) / 10, marks: ["Smooth", "Twill", "Heavy knit"] },
];

const ZIP_FINISHES = [
  { id: "silver", label: "Silver", hex: "#E2E8F0", sub: "Polished chrome" },
  { id: "brass", label: "Brass", hex: "#D97706", sub: "Antique gold" },
  { id: "gunmetal", label: "Gunmetal", hex: "#334155", sub: "Dark metal" },
  { id: "matte", label: "Matte", hex: "#0E6E55", sub: "Matches the body" },
];
