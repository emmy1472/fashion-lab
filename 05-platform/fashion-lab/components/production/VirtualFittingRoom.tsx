/**
 * FASHION-LAB: IMMERSIVE 3D VIRTUAL FITTING ROOM
 * 
 * Module 8: Virtual Dressing, Fit Analysis & Strain Heatmaps:
 * - Large interactive 3D avatar viewport with XPBD pattern-driven cloth drape
 * - Wardrobe catalog (Tailored Crewneck, Oversized Boxy Tee, Raglan Sport, Deep V-Neck)
 * - Live dress and undress interactions
 * - Fabric substrate and colorway customization
 * - Real-time sizing adjustments (XS, S, M, L, XL, Bespoke)
 * - Fit analysis card with per-vertex strain tensor evaluation (Green/Yellow/Red)
 * - Pose selection (A-Pose, Relaxed, Runway)
 * - 360-degree camera rotation & saved outfit looks
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import { emptyGarment, swapInPhysicsDrape, type DrapeStatus } from '@/lib/production/cloth/physicsDrape';
import { DrapeStatusBadge } from './DrapeStatusBadge';
import { ArrangePanel, type AiArrangeState } from './ArrangePanel';
import { createArrangementPreview, pieceColor, type ArrangementPreview } from '@/lib/production/cloth/arrangementPreview';
import { automaticPlacements, type PiecePlacement, type PlacementMap } from '@/lib/production/cloth/placement';
import { armSideResolver } from '@/lib/production/cloth/fromPattern';
import { START_ABDUCTION } from '@/lib/production/cloth/drapeJob';
import { requestAiArrangement } from '@/lib/production/ai/requestArrangement';
import { smartArrange } from '@/lib/production/cloth/smartArrange';
import * as THREE from 'three';
import {
  Sparkles,
  Activity,
  Layers,
  Ruler,
  Check,
  AlertTriangle,
  RotateCcw,
  Compass,
  User,
  Sliders,
  Camera,
  Shirt,
  Heart,
  Palette,
  Eye,
  EyeOff,
  Bookmark,
  Share2,
  ChevronRight,
  Maximize2,
  Move3d,
} from 'lucide-react';
import Link from 'next/link';
import { useGarmentProject, garmentStore } from '@/lib/production/store';
import {
  createBodyModel,
  createFittedTee,
  createMannequin,
  createStylingTrousers,
  disposeObject,
  teeSpecFromPattern,
  type FitReport,
  type FittedGarment,
  type MannequinFinish,
} from '@/lib/production/avatar3d';
import { useThreeStage, type ThreeStage } from './useThreeStage';
import { FABRIC_LIBRARY } from '@/lib/production/fabrics';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';

// Available Wardrobe Presets
const WARDROBE_PRESETS = [
  {
    id: 'proj_essential_tshirt',
    name: 'Tailored Essential Crewneck',
    category: 'T-Shirt',
    description: 'Bespoke crewneck cut with 70mm chest ease and 10mm mitered neckband.',
    defaultFabric: 'cotton_jersey',
  },
  {
    id: 'proj_oversized_box_tee',
    name: 'Heavyweight Boxy Tee',
    category: 'T-Shirt',
    description: 'Drop-shoulder silhouette with 140mm ease and heavyweight 280 GSM fleece drape.',
    defaultFabric: 'heavy_terry',
  },
  {
    id: 'proj_raglan_athletic',
    name: 'Performance Interlock Tee',
    category: 'Activewear',
    description: 'Ergonomic athletic block with high-stretch elastane recovery.',
    defaultFabric: 'poly_spandex',
  },
  {
    id: 'proj_silk_charmeuse',
    name: 'Bias Fluid Evening Tee',
    category: 'Luxury',
    description: 'Draped 85 GSM mulberry silk with high sheen and low bending stiffness.',
    defaultFabric: 'silk_charmeuse',
  },
];

// Colorway Swatches
const ATELIER_COLORS = [
  { name: 'Forest Green', hex: '#245C46' },
  { name: 'Deep Ink', hex: '#18251F' },
  { name: 'Warm Ivory', hex: '#F7F5F0' },
  { name: 'Muted Brass', hex: '#B99B70' },
  { name: 'Terracotta', hex: '#C25D43' },
  { name: 'Midnight Navy', hex: '#1E293B' },
  { name: 'Slate Grey', hex: '#475569' },
  { name: 'Pure White', hex: '#FFFFFF' },
];

// Sizing Benchmarks
const SIZES = [
  { label: 'XS', chestCm: 88, desc: '34" Chest' },
  { label: 'S', chestCm: 92, desc: '36" Chest' },
  { label: 'M', chestCm: 98, desc: '38-40" Chest' },
  { label: 'L', chestCm: 104, desc: '42" Chest' },
  { label: 'XL', chestCm: 112, desc: '44" Chest' },
  { label: 'Bespoke', chestCm: 98, desc: 'Made to Measure' },
];

// Model Poses
type PoseType = 'a-pose' | 'relaxed' | 'runway';

export function VirtualFittingRoom() {
  const project = useGarmentProject();
  const containerRef = useRef<HTMLDivElement>(null);

  // UI Interactive States
  const [isDressed, setIsDressed] = useState(true);
  const [viewMode, setViewMode] = useState<'fabric' | 'strain' | 'wireframe'>('fabric');
  const [activePose, setActivePose] = useState<PoseType>('relaxed');
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [autoRotate, setAutoRotate] = useState(false);
  const [lightingPreset, setLightingPreset] = useState<'studio' | 'runway' | 'golden'>('studio');
  const [savedLooks, setSavedLooks] = useState<Array<{ id: string; name: string; date: string; color: string }>>([
    { id: '1', name: 'Editorial Green M', date: 'Today, 2:30 PM', color: '#245C46' },
  ]);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Mannequin presentation
  const [mannequinFinish, setMannequinFinish] = useState<MannequinFinish>('gloss-white');
  const [fit, setFit] = useState<FitReport | null>(null);
  const [drape, setDrape] = useState<DrapeStatus>({ state: 'off' });

  const stageRef = useThreeStage(containerRef);
  const garmentRef = useRef<FittedGarment | null>(null);
  const framedStageRef = useRef<ThreeStage | null>(null);
  const viewModeRef = useRef(viewMode);

  // Arrange mode: place the flat pattern pieces around the mannequin before the drape
  const [arranging, setArranging] = useState(false);
  const [draft, setDraft] = useState<PlacementMap | null>(null);
  const [selectedPiece, setSelectedPiece] = useState<string | null>(null);
  const [ai, setAi] = useState<AiArrangeState>({ state: 'idle' });
  const [aiPose, setAiPose] = useState<PoseType | null>(null);
  const previewRef = useRef<ArrangementPreview | null>(null);
  const draftRef = useRef<PlacementMap | null>(null);
  // keep the ref in step for event handlers (declared before the scene effect, so it runs first)
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  const autoPlacements = () =>
    automaticPlacements(
      project.patternPieces,
      project.sewingRelationships,
      armSideResolver(project.patternPieces, project.sewingRelationships)
    );

  // Body + garment, rebuilt when measurements, pattern, fabric, pose or presentation change
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (arranging) {
      // the pieces are sewn in A-pose, so they are arranged around the A-pose mannequin
      const aBody = createBodyModel(project.bodyProfile, { pose: 'a-pose', abductionDeg: START_ABDUCTION });
      const aRoot = new THREE.Group();
      aRoot.add(createMannequin(aBody, { finish: mannequinFinish }));
      const preview = createArrangementPreview(project.patternPieces, project.sewingRelationships, aBody);
      preview.update(draftRef.current ?? project.piecePlacements);
      aRoot.add(preview.group);
      stage.content.add(aRoot);
      previewRef.current = preview;
      return () => {
        previewRef.current = null;
        preview.dispose();
        stage.content.remove(aRoot);
        disposeObject(aRoot);
      };
    }
    const body = createBodyModel(project.bodyProfile, { pose: activePose });
    const root = new THREE.Group();
    root.add(createMannequin(body, { finish: mannequinFinish }));
    let garment: FittedGarment | null = null;
    if (isDressed) {
      garment =
        project.patternSource === 'custom' || !project.patternPieces.length
          ? emptyGarment()
          : createFittedTee(body, teeSpecFromPattern(project.patternPieces, project.bodyProfile), project.fabric, {
              viewMode: viewModeRef.current === 'strain' ? 'ease' : viewModeRef.current,
            });
      root.add(garment.group);
      root.add(createStylingTrousers(body));
    }
    stage.content.add(root);
    garmentRef.current = garment;
    setFit(garment?.report ?? null);
    // physics drape of the actual pattern replaces the quick fit when it is ready
    const stopDrape = garment
      ? swapInPhysicsDrape({
          root,
          placeholder: garment,
          body,
          profile: project.bodyProfile,
          pose: activePose,
          pieces: project.patternPieces,
          relationships: project.sewingRelationships,
      placements: project.piecePlacements,
          fabric: project.fabric,
          viewMode: () => (viewModeRef.current === 'strain' ? 'ease' : viewModeRef.current),
          onGarment: (g) => {
            garmentRef.current = g;
            setFit(g.report);
          },
          onStatus: setDrape,
        })
      : (setDrape({ state: 'off' }), () => {});
    if (framedStageRef.current !== stage) {
      // ?view=upper opens framed on the garment (also handy for deep links)
      const upper = new URLSearchParams(window.location.search).get('view') === 'upper';
      stage.frame(body.height, upper ? 'upper' : 'full');
      framedStageRef.current = stage;
    }
    return () => {
      stopDrape();
      stage.content.remove(root);
      disposeObject(root);
      garmentRef.current = null;
    };
  }, [stageRef, project.bodyProfile, project.patternPieces, project.sewingRelationships, project.piecePlacements, project.patternSource, project.fabric, activePose, isDressed, mannequinFinish, arranging]);

  // Live arrangement preview
  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || !draft) return;
    preview.update(draft);
    preview.select(selectedPiece);
  }, [draft, selectedPiece]);

  // Drag a piece: sideways moves it around the body (or arm), up/down raises or lowers it
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !arranging) return;
    const el = stage.renderer.domElement;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let drag: { id: string; x: number; y: number; start: PiecePlacement } | null = null;
    const toNdc = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    const down = (e: PointerEvent) => {
      const preview = previewRef.current;
      const current = draftRef.current;
      if (!preview || !current) return;
      toNdc(e);
      ray.setFromCamera(ndc, stage.camera);
      const hit = ray.intersectObject(preview.pickable, false)[0];
      const id = hit ? preview.pieceAt(hit) : null;
      if (!id || !current[id]) return;
      setSelectedPiece(id);
      drag = { id, x: e.clientX, y: e.clientY, start: { ...current[id] } };
      stage.controls.enabled = false;
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const { id, start } = drag;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      const isArm = start.anchor === 'arm-left' || start.anchor === 'arm-right';
      let angle = start.angleDeg + dx * 0.4;
      angle = ((((angle + 180) % 360) + 360) % 360) - 180;
      const offset = Math.max(-200, Math.min(200, start.offsetMm + (isArm ? dy : -dy) * 1.2));
      setDraft((d) => (d ? { ...d, [id]: { ...d[id], angleDeg: angle, offsetMm: offset } } : d));
    };
    const up = (e: PointerEvent) => {
      if (!drag) return;
      drag = null;
      stage.controls.enabled = true;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      stage.controls.enabled = true;
    };
  }, [stageRef, arranging]);

  const startArranging = () => {
    setDraft({ ...autoPlacements(), ...(project.piecePlacements ?? {}) });
    setSelectedPiece(null);
    setAi({ state: 'idle' });
    setAiPose(null);
    setArranging(true);
  };
  const resetArrangement = () => {
    setDraft(autoPlacements());
    setAi({ state: 'idle' });
    setAiPose(null);
  };
  const applyArrangement = () => {
    garmentStore.setPiecePlacements(draft ?? undefined);
    if (aiPose) setActivePose(aiPose);
    setIsDressed(true);
    setArranging(false);
  };
  const runAi = async () => {
    setAi({ state: 'loading', progress: 0 });
    try {
      // Built-in arranger (free, in the browser). The Claude version is opt-in:
      // NEXT_PUBLIC_AI_ARRANGE=claude plus an ANTHROPIC_API_KEY with credit.
      if (process.env.NEXT_PUBLIC_AI_ARRANGE !== 'claude') {
        const aBody = createBodyModel(project.bodyProfile, { pose: 'a-pose', abductionDeg: START_ABDUCTION });
        const res = await smartArrange(project.patternPieces, project.sewingRelationships, aBody, {
          onProgress: (f) => setAi({ state: 'loading', progress: f }),
        });
        setDraft(res.placements);
        setAiPose(null);
        setAi({ state: 'done', summary: res.summary, reasons: res.reasons });
        return;
      }
      const gender = createBodyModel(project.bodyProfile).gender;
      const r = await requestAiArrangement({
        garmentCategory: project.garmentCategory,
        gender,
        heightCm: project.bodyProfile.height || 178,
        pieces: project.patternPieces,
        relationships: project.sewingRelationships,
      });
      setDraft((d) => ({ ...(d ?? {}), ...r.placements }));
      setAiPose(r.pose);
      setAi({ state: 'done', summary: r.summary, pose: r.pose });
    } catch (err) {
      setAi({ state: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  // View mode only swaps the garment material
  useEffect(() => {
    viewModeRef.current = viewMode;
    garmentRef.current?.setViewMode(viewMode === 'strain' ? 'ease' : viewMode);
  }, [viewMode]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const preset = {
      studio: { color: '#FFFFFF', intensity: 1.7, bg: '#F2EFE9' },
      runway: { color: '#FFFFFF', intensity: 2.2, bg: '#E7E3DC' },
      golden: { color: '#FFE2B3', intensity: 1.8, bg: '#F3EADB' },
    }[lightingPreset];
    stage.keyLight.color.set(preset.color);
    stage.keyLight.intensity = preset.intensity;
    stage.setBackground(preset.bg);
  }, [stageRef, lightingPreset]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.controls.autoRotate = autoRotate;
    stage.controls.autoRotateSpeed = 1.8;
  }, [stageRef, autoRotate]);

  // Camera View Switcher
  const setCameraView = (view: 'front' | 'back' | 'side' | 'full') => {
    const stage = stageRef.current;
    if (!stage) return;
    const h = (project.bodyProfile.height || 178) / 100;
    if (view === 'front') stage.frame(h, 'upper', 0);
    else if (view === 'back') stage.frame(h, 'upper', Math.PI);
    else if (view === 'side') stage.frame(h, 'upper', -Math.PI / 2);
    else stage.frame(h, 'full', 0.45);
  };

  // Sizing Handler
  const handleSizeChange = (size: typeof SIZES[0]) => {
    setSelectedSize(size.label);
    if (size.label !== 'Bespoke') {
      garmentStore.updateBodyMeasurements({
        chestGirth: size.chestCm,
        waistGirth: size.chestCm - 14,
        hipGirth: size.chestCm,
      });
    }
  };

  // Colorway Handler
  const handleColorChange = (colorHex: string) => {
    // Goes through the store so 2D, 3D, tech pack and autosave all see the new colour.
    garmentStore.setFabricColor(colorHex);
  };

  // Save Outfit Snapshot
  const handleSaveOutfit = () => {
    const newLook = {
      id: String(Date.now()),
      name: `${project.name} (${selectedSize})`,
      date: 'Just now',
      color: project.fabric.baseColor,
    };
    setSavedLooks([newLook, ...savedLooks]);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto select-none">
      {/* Main Fitting Room Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* CENTER / 3D VIEWPORT: 8 Columns on XL */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-line shadow-xs flex flex-col overflow-hidden min-h-[620px] relative">
          {/* Viewport controls */}
          <div className="absolute top-4 left-4 right-4 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
            <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
              <Button
                variant="secondary"
                size="sm"
                pressed={arranging}
                onClick={() => (arranging ? setArranging(false) : startArranging())}
                className="bg-card/95 shadow-xs"
              >
                <Move3d aria-hidden /> Arrange
              </Button>
              <Button
                variant="secondary"
                size="sm"
                pressed={isDressed}
                onClick={() => setIsDressed(!isDressed)}
                className="bg-card/95 shadow-xs"
                disabled={arranging}
              >
                <Shirt aria-hidden /> {isDressed ? 'Dressed' : 'Undressed'}
              </Button>
              <SegmentedControl
                label="Garment view"
                size="sm"
                className="bg-card/95 shadow-xs"
                value={viewMode}
                onChange={setViewMode}
                options={[
                  { value: 'fabric', label: 'Fabric' },
                  { value: 'strain', label: 'Ease map', icon: Activity },
                  { value: 'wireframe', label: 'Mesh' },
                ]}
              />
              <SegmentedControl
                label="Mannequin finish"
                size="sm"
                className="bg-card/95 shadow-xs"
                value={mannequinFinish}
                onChange={setMannequinFinish}
                options={[
                  { value: 'gloss-white', label: 'White' },
                  { value: 'matte-grey', label: 'Grey' },
                  { value: 'matte-black', label: 'Black' },
                ]}
              />
            </div>

            <div className="flex flex-col items-end gap-2">
            {arranging && draft && (
              <ArrangePanel
                pieces={project.patternPieces.map((p) => ({ id: p.id, name: p.name, color: pieceColor(project.patternPieces, p.id) }))}
                placements={draft}
                selectedId={selectedPiece}
                onSelect={setSelectedPiece}
                onChange={(id, patch) => setDraft((d) => (d && d[id] ? { ...d, [id]: { ...d[id], ...patch } } : d))}
                onReset={resetArrangement}
                onCancel={() => setArranging(false)}
                onApply={applyArrangement}
                ai={ai}
                onAi={runAi}
              />
            )}
            {!arranging && isDressed && <DrapeStatusBadge status={drape} />}
            {!arranging && isDressed && fit && (
              <div className="pointer-events-auto bg-card/95 backdrop-blur-md p-3 rounded-xl border border-line shadow-xs text-xs space-y-1.5 min-w-[200px]">
                <p className="font-semibold text-ink">Fit</p>
                {[
                  ['Chest ease', fit.chestEaseCm],
                  ['Waist ease', fit.waistEaseCm],
                  ['Hem ease', fit.hemEaseCm],
                ].map(([label, value]) => (
                  <div key={label as string} className="flex justify-between gap-4">
                    <span className="text-ink-2">{label}</span>
                    <span className="font-mono text-ink">
                      {(value as number) >= 0 ? '+' : '−'}
                      {Math.abs(value as number).toFixed(1)} cm
                    </span>
                  </div>
                ))}
                <div className="flex justify-between gap-4 pt-1.5 border-t border-line">
                  <span className="text-ink-2">Verdict</span>
                  <span className="font-medium text-ink">
                    {fit.chestEaseCm < 4 ? 'Close fit' : fit.chestEaseCm < 12 ? 'Regular fit' : 'Relaxed fit'}
                  </span>
                </div>
                {viewMode === 'strain' && (
                  <div className="pt-1.5 border-t border-line space-y-1">
                    <div
                      className="h-1.5 w-full rounded-full"
                      style={{ background: 'linear-gradient(to right, #d62d20, #f08c00, #f2c400, #3fae5a, #2b7bb9)' }}
                      aria-hidden
                    />
                    <div className="flex justify-between text-muted">
                      <span>Tight</span>
                      <span>Comfortable</span>
                      <span>Loose</span>
                    </div>
                  </div>
                )}
              </div>
            )}
            </div>
          </div>

          {/* Three.js Canvas Container */}
          <div ref={containerRef} className="flex-1 w-full h-full min-h-[540px] cursor-grab active:cursor-grabbing" />

          {/* Bottom Viewport Control Footer */}
          <div className="h-14 bg-white border-t border-line px-6 flex items-center justify-between z-20">
            {/* Lighting Studio Presets */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted text-xs font-mono">Lighting:</span>
              {(['studio', 'runway', 'golden'] as const).map((lp) => (
                <button
                  key={lp}
                  onClick={() => setLightingPreset(lp)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition cursor-pointer ${
                    lightingPreset === lp
                      ? 'bg-brand text-white shadow-2xs font-semibold'
                      : 'text-ink-2 hover:bg-surface'
                  }`}
                >
                  {lp}
                </button>
              ))}
            </div>

            {/* Center: Camera Preset Views & Turntable */}
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-surface p-0.5 rounded-xl border border-line">
                {(['front', 'back', 'side', 'full'] as const).map((view) => (
                  <button
                    key={view}
                    onClick={() => setCameraView(view)}
                    className="px-2.5 py-1 text-xs font-semibold text-ink-2 hover:text-ink hover:bg-white rounded-lg transition capitalize cursor-pointer"
                  >
                    {view === 'full' ? '3/4 Angle' : view}
                  </button>
                ))}
              </div>

              {/* Turntable 360 */}
              <button
                onClick={() => setAutoRotate(!autoRotate)}
                title={autoRotate ? "Stop Turntable" : "Start 360° Turntable"}
                className={`p-1.5 rounded-xl border transition cursor-pointer flex items-center gap-1.5 text-xs font-medium ${
                  autoRotate
                    ? 'bg-brand-soft border-brand/40 text-brand'
                    : 'bg-white border-line text-ink-2 hover:bg-surface'
                }`}
              >
                <Compass className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin text-brand' : ''}`} />
                <span className="text-xs hidden sm:inline">{autoRotate ? 'Rotating' : 'Turntable'}</span>
              </button>
            </div>

            {/* Save Outfit Look Action */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleSaveOutfit}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-accent/40 bg-accent-soft hover:bg-accent-soft-hover text-ink text-xs font-semibold transition cursor-pointer"
              >
                {saveSuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-brand" />
                    <span className="text-brand">Look Saved!</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5 text-accent" />
                    <span>Save Outfit Look</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR: 4 Columns on XL (Wardrobe, Size, Fabric & Color, Poses) */}
        <div className="xl:col-span-4 space-y-5">
          {/* Card 1: Wardrobe Catalog */}
          <div className="bg-white rounded-2xl border border-line p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shirt className="w-4 h-4 text-brand" />
                <h2 className="text-sm font-semibold text-ink">Garment Wardrobe</h2>
              </div>
              <span className="text-xs text-muted uppercase">Active Style</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {WARDROBE_PRESETS.map((item) => {
                const isCurrent = item.name.includes('Crewneck') || item.id === project.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.defaultFabric) {
                        garmentStore.setFabric(item.defaultFabric);
                      }
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-brand-soft border-brand shadow-xs'
                        : 'bg-surface border-line hover:border-accent hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink">{item.name}</span>
                      {isCurrent && (
                        <span className="w-4 h-4 rounded-full bg-brand text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-2 mt-1 leading-relaxed">{item.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2: Size & Fit Calibration */}
          <div className="bg-white rounded-2xl border border-line p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-brand" />
                <h2 className="text-sm font-semibold text-ink">Garment Sizing Calibration</h2>
              </div>
              <span className="text-xs font-mono text-brand font-semibold bg-brand-soft px-2 py-0.5 rounded-full">
                {selectedSize} · {project.bodyProfile.chestGirth}cm Chest
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {SIZES.map((size) => {
                const isSelected = selectedSize === size.label;
                return (
                  <button
                    key={size.label}
                    onClick={() => handleSizeChange(size)}
                    className={`py-2 rounded-xl border text-center transition cursor-pointer ${
                      isSelected
                        ? 'bg-brand border-brand text-white shadow-xs font-semibold'
                        : 'bg-surface border-line text-ink hover:bg-white hover:border-accent'
                    }`}
                  >
                    <div className="text-xs font-mono">{size.label}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted leading-tight">
              Selecting a size immediately re-computes 2D pattern geometry and re-solves 3D cloth drape around avatar landmarks.
            </p>
          </div>

          {/* Card 3: Colorway & Fabric Substrate Customization */}
          <div className="bg-white rounded-2xl border border-line p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-brand" />
                <h2 className="text-sm font-semibold text-ink">Colorways & Fabric</h2>
              </div>
              <span className="text-xs font-mono text-muted">{project.fabric.weightGSM} GSM</span>
            </div>

            {/* Color Swatch Circles */}
            <div className="flex items-center justify-between gap-1.5">
              {ATELIER_COLORS.map((c) => {
                const isActive = project.fabric.baseColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    onClick={() => handleColorChange(c.hex)}
                    title={c.name}
                    className={`w-7 h-7 rounded-full border transition-all cursor-pointer relative flex items-center justify-center ${
                      isActive
                        ? 'ring-2 ring-brand ring-offset-2 scale-110 shadow-sm'
                        : 'border-line hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  >
                    {isActive && (
                      <Check
                        className={`w-3.5 h-3.5 stroke-[3] ${
                          c.hex === '#FFFFFF' || c.hex === '#F7F5F0' ? 'text-ink' : 'text-white'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Substrate Picker */}
            <div className="space-y-1.5 pt-1">
              <label className="text-xs font-medium text-ink-2 block">Substrate Physics:</label>
              <select
                value={project.fabric.id}
                onChange={(e) => garmentStore.setFabric(e.target.value)}
                className="w-full bg-surface border border-line rounded-xl px-3 py-2 text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 transition"
              >
                {Object.values(FABRIC_LIBRARY).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.weightGSM} GSM · {f.category})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Card 4: Model Pose Selection */}
          <div className="bg-white rounded-2xl border border-line p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-brand" />
              <h2 className="text-sm font-semibold text-ink">Model Poses</h2>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'a-pose', label: 'A-Pose', desc: 'Standard Block' },
                { id: 'relaxed', label: 'Relaxed', desc: 'Contrapposto' },
                { id: 'runway', label: 'Runway', desc: 'Catwalk Strut' },
              ].map((pose) => (
                <button
                  key={pose.id}
                  onClick={() => setActivePose(pose.id as PoseType)}
                  className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer ${
                    activePose === pose.id
                      ? 'bg-brand border-brand text-white shadow-xs font-semibold'
                      : 'bg-surface border-line text-ink-2 hover:text-ink hover:bg-white'
                  }`}
                >
                  <div className="text-xs">{pose.label}</div>
                  <div className={`text-xs mt-0.5 ${activePose === pose.id ? 'text-emerald-100' : 'text-muted'}`}>
                    {pose.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
