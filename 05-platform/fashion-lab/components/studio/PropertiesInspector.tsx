"use client";

import { useState, useEffect } from "react";
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ChevronDown,
  GripVertical,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { PanelSection } from "@/components/ui/panel-section";
import { Slider } from "@/components/ui/slider";
import { CustomColorSwatch, Swatch } from "@/components/ui/swatch";

interface Zone {
  id: string;
  label: string;
  role: string;
}

interface Props {
  zones: Zone[];
  selectedZoneId?: string;
  onSelectZone?: (id: string) => void;
  zoneColors: Record<string, string>;
  onColorChange: (zoneId: string, color: string) => void;
  pieceTransforms?: Record<
    string,
    {
      dx?: number;
      dy?: number;
      scaleX?: number;
      scaleY?: number;
      rotation?: number;
      outlineColor?: string;
      contourOffset?: boolean;
    }
  >;
  onTransformPiece?: (
    zoneId: string,
    delta: {
      dx?: number;
      dy?: number;
      scaleX?: number;
      scaleY?: number;
      scaleXAbs?: number;
      scaleYAbs?: number;
      rotation?: number;
      rotationAbs?: number;
      outlineColor?: string;
      contourOffset?: boolean;
      reset?: boolean;
      commitHistory?: boolean;
    }
  ) => void;
  patternScale: number;
  onPatternScaleChange: (scale: number) => void;
  layers: any[];
  selectedLayerId?: string | null;
  onSelectLayer?: (id: string | null) => void;
  onRemoveLayer: (id: string) => void;
  onToggleLayerVisibility: (id: string) => void;
  onToggleLayerLock?: (id: string) => void;
  textTypography: {
    text: string;
    fontFamily: string;
    fontSize: number;
  };
  onUpdateTypography: (typo: { text: string; fontFamily: string; fontSize: number }) => void;
}

const primarySwatches = [
  { color: "#062D24", name: "Deep forest green" },
  { color: "#C89D7C", name: "Camel" },
  { color: "#F8FAFC", name: "White" },
  { color: "#1E3A8A", name: "Royal navy" },
  { color: "#10B981", name: "Mint" },
  { color: "#111827", name: "Carbon black" },
  { color: "#991B1B", name: "Crimson" },
];

const DENIM_WASH_PRESETS = [
  { label: "Light Stone", color: "#6B9AC4" },
  { label: "Mid Vintage", color: "#4A7BB0" },
  { label: "Washed Black", color: "#2A2D34" },
  { label: "Raw Indigo", color: "#1E3A5F" },
  { label: "Ecru", color: "#E8E3D9" },
];

const athleticFonts = [
  "Montserrat",
  "Anton",
  "Bebas Neue",
  "Oswald",
  "Roboto Condensed",
  "Archivo Black",
];

const fontSizes = [16, 20, 22, 24, 32, 42, 60, 84, 110, 130];

export function PropertiesInspector({
  zones,
  selectedZoneId: externalZoneId,
  onSelectZone,
  zoneColors,
  onColorChange,
  pieceTransforms = {},
  onTransformPiece,
  patternScale,
  onPatternScaleChange,
  layers,
  selectedLayerId,
  onSelectLayer,
  onRemoveLayer,
  onToggleLayerVisibility,
  onToggleLayerLock,
  textTypography,
  onUpdateTypography,
}: Props) {
  const [internalZoneId, setInternalZoneId] = useState<string>(zones[0]?.id || "body");
  const [currentText, setCurrentText] = useState(textTypography.text);
  const [currentFont, setCurrentFont] = useState(textTypography.fontFamily);
  const [currentSize, setCurrentSize] = useState(textTypography.fontSize);
  const [showAllSwatches, setShowAllSwatches] = useState(false);

  const selectedZoneId = externalZoneId || internalZoneId;
  const activeZoneId = zones.some((z) => z.id === selectedZoneId)
    ? selectedZoneId
    : zones[0]?.id || "body";

  const activePieceTransform = pieceTransforms[activeZoneId] || {};
  const pieceWidthPct = Math.round((activePieceTransform.scaleX ?? 1) * 100);
  const pieceHeightPct = Math.round((activePieceTransform.scaleY ?? 1) * 100);

  const handleSelectZone = (id: string) => {
    setInternalZoneId(id);
    if (onSelectZone) onSelectZone(id);
  };

  // Sync typography inputs when a text layer is selected on the canvas
  useEffect(() => {
    const sel = layers.find((l) => l.id === selectedLayerId);
    if (sel && sel.kind === "text") {
      setCurrentText(sel.text || "");
      setCurrentFont(sel.font || "Montserrat");
      setCurrentSize(sel.size || 24);
    }
  }, [selectedLayerId, layers]);

  const handleApplyTypography = () => {
    onUpdateTypography({
      text: currentText,
      fontFamily: currentFont,
      fontSize: Number(currentSize),
    });
  };

  const isDenim = zones.some((z) => (z as Zone & { wash?: boolean }).wash || z.id === "yoke");

  return (
    <aside aria-label="Properties" className="w-[240px] bg-card border-r border-line flex flex-col h-full select-none shrink-0">
      <div className="h-11 px-4 border-b border-line flex items-center shrink-0">
        <h2 className="text-sm font-semibold text-ink">Properties</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <PanelSection
          title="Colour"
          actions={
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setShowAllSwatches(!showAllSwatches)}
              aria-label={showAllSwatches ? "Fewer colours" : "More colours"}
              aria-expanded={showAllSwatches}
            >
              <ChevronDown className={showAllSwatches ? "rotate-180 transition-transform" : "transition-transform"} aria-hidden />
            </Button>
          }
        >
          {/* Synced with clicks on garment parts in the 2D canvas */}
          <Field label="Garment part" size="sm">
            {(id) => (
              <Select id={id} size="sm" value={activeZoneId} onChange={(e) => handleSelectZone(e.target.value)}>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <div className="flex flex-wrap items-center gap-2">
            {(showAllSwatches ? primarySwatches : primarySwatches.slice(0, 4)).map((s) => (
              <Swatch
                key={s.color}
                color={s.color}
                name={s.name}
                selected={zoneColors[activeZoneId]?.toLowerCase() === s.color.toLowerCase()}
                onSelect={() => onColorChange(activeZoneId, s.color)}
              />
            ))}
            <CustomColorSwatch
              value={zoneColors[activeZoneId] || "#062D24"}
              onChange={(hex) => onColorChange(activeZoneId, hex)}
            />
          </div>

          {isDenim && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-ink-2">Denim wash</p>
              <div className="flex flex-wrap gap-1.5">
                {DENIM_WASH_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    variant="secondary"
                    size="xs"
                    pressed={zoneColors.body === preset.color}
                    onClick={() => {
                      for (const zone of ["body", "pocket", "cuff", "waistband", "placket", "yoke"]) {
                        onColorChange(zone, preset.color);
                      }
                    }}
                  >
                    <span
                      className="size-2.5 rounded-full border border-ink/20"
                      style={{ backgroundColor: preset.color }}
                      aria-hidden
                    />
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </PanelSection>

        {onTransformPiece && (
          <PanelSection
            title="Piece size"
            actions={
              <Button
                variant="ghost"
                size="xs"
                onClick={() => onTransformPiece(activeZoneId, { reset: true, commitHistory: true })}
              >
                Reset
              </Button>
            }
          >
            <Slider
              label="Width"
              unit="%"
              min={50}
              max={180}
              value={pieceWidthPct}
              onChange={(v) => onTransformPiece(activeZoneId, { scaleXAbs: v / 100 })}
              onCommit={() => onTransformPiece(activeZoneId, { commitHistory: true })}
            />
            <Slider
              label="Height"
              unit="%"
              min={50}
              max={180}
              value={pieceHeightPct}
              onChange={(v) => onTransformPiece(activeZoneId, { scaleYAbs: v / 100 })}
              onCommit={() => onTransformPiece(activeZoneId, { commitHistory: true })}
            />
          </PanelSection>
        )}

        <PanelSection title="Fill pattern">
          <Slider label="Scale" unit="%" min={20} max={200} value={patternScale} onChange={onPatternScaleChange} />
        </PanelSection>

        <PanelSection title="Artwork layers">
          {layers.length === 0 ? (
            <p className="text-xs text-muted">No artwork yet. Add a graphic or text from the left panel.</p>
          ) : (
            <ul className="space-y-0.5">
              {layers.map((layer) => {
                const isSelected = layer.id === selectedLayerId;
                const name = layer.name || layer.text || "Artwork";
                return (
                  <li
                    key={layer.id}
                    className={`group flex items-center justify-between gap-1 pl-2 pr-1 rounded-md text-xs ${
                      isSelected ? "bg-brand-soft text-brand font-medium" : "text-ink-2 hover:bg-surface"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLayer?.(layer.id)}
                      aria-pressed={isSelected}
                      className="flex-1 min-w-0 flex items-center gap-1.5 py-1.5 text-left cursor-pointer"
                    >
                      <GripVertical className="size-3 text-line-strong shrink-0" aria-hidden />
                      <span className={`truncate ${layer.visible ? "" : "text-muted line-through"}`}>{name}</span>
                    </button>
                    <span className="flex items-center shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onToggleLayerVisibility(layer.id)}
                        aria-label={layer.visible ? `Hide ${name}` : `Show ${name}`}
                      >
                        {layer.visible ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
                      </Button>
                      {onToggleLayerLock && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onToggleLayerLock(layer.id)}
                          aria-label={layer.locked ? `Unlock ${name}` : `Lock ${name}`}
                          className={layer.locked ? "text-warning" : undefined}
                        >
                          {layer.locked ? <Lock aria-hidden /> : <Unlock aria-hidden />}
                        </Button>
                      )}
                      {!layer.locked && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onRemoveLayer(layer.id)}
                          aria-label={`Remove ${name}`}
                          className="hover:text-danger"
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </PanelSection>

        <PanelSection title="Text">
          <Field label="Text" size="sm">
            {(id) => (
              <Input
                id={id}
                size="sm"
                value={currentText}
                onChange={(e) => setCurrentText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleApplyTypography();
                }}
                placeholder="FASHION-LAB"
              />
            )}
          </Field>
          <div className="grid grid-cols-5 gap-2">
            <Field label="Font" size="sm" className="col-span-3">
              {(id) => (
                <Select id={id} size="sm" value={currentFont} onChange={(e) => setCurrentFont(e.target.value)}>
                  {athleticFonts.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Size" size="sm" className="col-span-2">
              {(id) => (
                <Select id={id} size="sm" value={currentSize} onChange={(e) => setCurrentSize(Number(e.target.value))}>
                  {fontSizes.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Button size="sm" className="w-full" onClick={handleApplyTypography}>
            Apply text
          </Button>
        </PanelSection>
      </div>
    </aside>
  );
}
