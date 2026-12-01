/**
 * 3D preview of the current pattern in the design stage.
 *
 * The garment is built around a measurement-driven body and sized from the drafted
 * pattern pieces (chest width, length, sleeve length and cuff), so pattern edits
 * show up here immediately.
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import { emptyGarment, swapInPhysicsDrape, type DrapeStatus } from '@/lib/production/cloth/physicsDrape';
import { createDrapedTee, type DrapedGarment } from '@/lib/production/cloth/drapedGarment';
import { cancelRunningDrape, type DrapeResult } from '@/lib/production/cloth/drapeJob';
import { studioSim, useStudioSim } from '@/lib/production/studioSim';
import { validatePattern } from '@/lib/production/patternValidation';
import { selectionStore, useSelection } from '@/lib/production/selection';
import { DrapeStatusBadge } from './DrapeStatusBadge';
import * as THREE from 'three';
import { Activity, Compass, Maximize2, Pause, Play, Sparkles, Square, X } from 'lucide-react';
import { useGarmentProject } from '@/lib/production/store';
import {
  createBodyModel,
  createFittedTee,
  createMannequin,
  createStylingTrousers,
  disposeObject,
  teeSpecFromPattern,
  type FitReport,
  type FittedGarment,
} from '@/lib/production/avatar3d';
import { useThreeStage, type ThreeStage } from './useThreeStage';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';

type ViewMode = 'fabric' | 'ease' | 'wireframe';
type Presentation = 'form' | 'white' | 'black' | 'none';
type CameraView = 'front' | 'back' | 'side' | 'angle';

export function PatternDriven3DViewer() {
  const project = useGarmentProject();
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('fabric');
  const [presentation, setPresentation] = useState<Presentation>('white');
  const [autoRotate, setAutoRotate] = useState(false);
  const [showFit, setShowFit] = useState(false);
  const [fit, setFit] = useState<FitReport | null>(null);
  const [drape, setDrape] = useState<DrapeStatus>({ state: 'off' });

  const stageRef = useThreeStage(containerRef, { background: '#F2EFE9' });
  const garmentRef = useRef<FittedGarment | null>(null);
  const viewModeRef = useRef(viewMode);
  const framedStageRef = useRef<ThreeStage | null>(null);
  const heightM = (project.bodyProfile.height || 178) / 100;

  // ── simulation loop: live preview, fine drape on demand, last good drape kept on screen ──
  const sim = useStudioSim();
  const lastRef = useRef<{
    result: DrapeResult;
    pieces: typeof project.patternPieces;
    rels: typeof project.sewingRelationships;
    placements: typeof project.piecePlacements;
    profile: typeof project.bodyProfile;
  } | null>(null);
  const handledFine = useRef(0);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const body = createBodyModel(project.bodyProfile, { pose: 'relaxed' });
    const last = lastRef.current;
    const upToDate =
      !!last &&
      last.pieces === project.patternPieces &&
      last.rels === project.sewingRelationships &&
      last.placements === project.piecePlacements &&
      last.profile === project.bodyProfile;
    const wantFine = sim.fineRequest !== handledFine.current;
    handledFine.current = sim.fineRequest;
    const blocking = validatePattern(project.patternPieces, project.sewingRelationships).filter((i) => i.severity === 'error');
    const root = new THREE.Group();
    if (presentation !== 'none') {
      root.add(
        createMannequin(body, {
          style: presentation === 'form' ? 'dress-form' : 'boutique',
          finish: presentation === 'black' ? 'matte-black' : 'gloss-white',
        })
      );
    }
    // what to show until a new drape arrives: the last good drape (out of date if the pattern
    // moved on), else the quick fit for a drafted pattern, else nothing
    const garment: FittedGarment = last
      ? createDrapedTee(last.result, project.fabric, { viewMode: viewModeRef.current })
      : project.patternSource === 'custom' || !project.patternPieces.length
        ? emptyGarment()
        : createFittedTee(body, teeSpecFromPattern(project.patternPieces, project.bodyProfile), project.fabric, {
            viewMode: viewModeRef.current,
          });
    (garment as Partial<DrapedGarment>).highlightPiece?.(selectionStore.get().pieceId);
    root.add(garment.group);
    if (presentation === 'white' || presentation === 'black') root.add(createStylingTrousers(body));
    stage.content.add(root);
    garmentRef.current = garment;
    setFit(garment.report);
    const report = (s: DrapeStatus) => {
      setDrape(s);
      studioSim.setStatus(s);
    };
    const shouldDrape = project.patternPieces.length > 0 && !blocking.length && (wantFine || (sim.live && !upToDate));
    let stopDrape = () => {};
    if (blocking.length && (wantFine || (sim.live && !upToDate))) {
      report({ state: 'failed', message: `Fix ${blocking.length} pattern error${blocking.length === 1 ? '' : 's'} first — see Issues` });
    } else if (shouldDrape) {
      const snapshot = {
        pieces: project.patternPieces,
        rels: project.sewingRelationships,
        placements: project.piecePlacements,
        profile: project.bodyProfile,
      };
      stopDrape = swapInPhysicsDrape({
        root,
        placeholder: garment,
        body,
        profile: project.bodyProfile,
        pose: 'relaxed',
        pieces: project.patternPieces,
        relationships: project.sewingRelationships,
        placements: project.piecePlacements,
        fabric: project.fabric,
        replay: false,
        spacingMm: wantFine ? 20 : 26, // fine drape vs fast preview
        viewMode: () => viewModeRef.current,
        onGarment: (g) => {
          garmentRef.current = g;
          (g as Partial<DrapedGarment>).highlightPiece?.(selectionStore.get().pieceId);
          setFit(g.report);
        },
        onResult: (result) => {
          lastRef.current = { result, ...snapshot };
          studioSim.setStale(false);
        },
        onStatus: report,
      });
    } else if (last) {
      report(upToDate ? { state: 'ready', seconds: last.result.stats.ms / 1000, cached: true } : { state: 'off' });
    } else {
      // paused before the first drape finished (or nothing to drape): this view isn't draping.
      // A drape already running keeps going in the background and is reused (cached) when live.
      report({ state: 'off' });
    }
    studioSim.setStale(!!last && !upToDate && !shouldDrape);
    if (framedStageRef.current !== stage) {
      stage.frame(body.height, 'upper');
      framedStageRef.current = stage;
    }
    return () => {
      stopDrape();
      stage.content.remove(root);
      disposeObject(root);
      garmentRef.current = null;
    };
  }, [stageRef, project.bodyProfile, project.patternPieces, project.sewingRelationships, project.piecePlacements, project.patternSource, project.fabric, presentation, sim.live, sim.fineRequest]);

  // Cancel stops the running drape; the last drape stays, marked out of date
  const cancelDrape = () => {
    if (!cancelRunningDrape()) return;
    const off: DrapeStatus = { state: 'off' };
    setDrape(off);
    studioSim.setStatus(off);
    studioSim.setStale(!!lastRef.current);
  };

  // shared selection: highlight the selected piece on the draped garment
  const selection = useSelection();
  useEffect(() => {
    (garmentRef.current as Partial<DrapedGarment> | null)?.highlightPiece?.(selection.pieceId);
  }, [selection.pieceId]);

  // click the garment to select the piece under the pointer (a click, not an orbit drag)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const el = stage.renderer.domElement;
    const ray = new THREE.Raycaster();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      down = null;
      const g = garmentRef.current as Partial<DrapedGarment> & { group?: THREE.Group } | null;
      if (!g?.pieceAt || !g.group) return;
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), stage.camera);
      const hit = ray.intersectObject(g.group, true).find((h) => h.object.name === 'tee_draped');
      const id = hit ? g.pieceAt(hit) : null;
      if (id) selectionStore.set({ pieceId: id });
      else selectionStore.clear();
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    };
  }, [stageRef]);

  useEffect(() => {
    viewModeRef.current = viewMode;
    garmentRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.controls.autoRotate = autoRotate;
    stage.controls.autoRotateSpeed = 2;
  }, [stageRef, autoRotate]);

  const setCameraView = (view: CameraView) => {
    const azimuth = { front: 0, back: Math.PI, side: -Math.PI / 2, angle: 0.6 }[view];
    stageRef.current?.frame(heightM, 'upper', azimuth);
  };

  return (
    <div className="flex flex-col h-full w-full bg-surface text-ink select-none relative overflow-hidden">
      {/* Controls */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-card/95 p-0.5 shadow-xs" role="group" aria-label="Simulation">
          <Button
            variant="ghost"
            size="xs"
            pressed={sim.live}
            aria-keyshortcuts="Space"
            title={sim.live ? 'Live: every pattern edit re-drapes (fast preview). Press Space to pause.' : 'Paused: edits don’t re-drape. Press Space to go live.'}
            onClick={() => studioSim.toggleLive()}
          >
            {sim.live ? <Pause aria-hidden /> : <Play aria-hidden />}
            {sim.live ? 'Live' : 'Paused'}
            <kbd className="ml-0.5 rounded bg-line px-1 font-mono text-[10px] text-muted">Space</kbd>
          </Button>
          <Button variant="ghost" size="xs" title="Run one full-quality drape in the background" onClick={() => studioSim.requestFine()}>
            <Sparkles aria-hidden /> Drape (fine)
          </Button>
          {drape.state === 'running' && (
            <Button variant="ghost" size="xs" title="Stop the running drape (the last drape stays)" onClick={cancelDrape}>
              <Square aria-hidden /> Cancel
            </Button>
          )}
        </div>
        <SegmentedControl
          label="Garment view"
          size="sm"
          className="bg-card/95 shadow-xs"
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: 'fabric', label: 'Fabric' },
            { value: 'ease', label: 'Ease map', icon: Activity },
            { value: 'wireframe', label: 'Mesh' },
          ]}
        />
        <SegmentedControl
          label="Show on"
          size="sm"
          className="bg-card/95 shadow-xs"
          value={presentation}
          onChange={setPresentation}
          options={[
            { value: 'white', label: 'White' },
            { value: 'black', label: 'Black' },
            { value: 'form', label: 'Form' },
            { value: 'none', label: 'None' },
          ]}
        />
        <SegmentedControl
          label="Camera"
          size="sm"
          className="bg-card/95 shadow-xs"
          value={'' as CameraView}
          onChange={setCameraView}
          options={[
            { value: 'front', label: 'Front' },
            { value: 'back', label: 'Back' },
            { value: 'side', label: 'Side' },
            { value: 'angle', label: '¾' },
          ]}
        />
        <Button
          variant="secondary"
          size="icon-sm"
          className="bg-card/95"
          onClick={() => stageRef.current?.frame(heightM, 'full')}
          aria-label="Show full figure"
          title="Show full figure"
        >
          <Maximize2 aria-hidden />
        </Button>
        <Button
          variant="secondary"
          size="icon-sm"
          className="bg-card/95"
          pressed={autoRotate}
          onClick={() => setAutoRotate((r) => !r)}
          aria-label="Turntable"
          title={autoRotate ? 'Stop turntable' : 'Start turntable'}
        >
          <Compass aria-hidden />
        </Button>
        <Button
          variant="secondary"
          size="xs"
          className="bg-card/95 ml-auto"
          pressed={showFit}
          aria-expanded={showFit}
          onClick={() => setShowFit((s) => !s)}
        >
          <Activity aria-hidden /> Fit {fit ? `+${fit.chestEaseCm.toFixed(1)} cm` : ''}
        </Button>
      </div>

      {showFit && fit && (
        <div
          role="dialog"
          aria-label="Fit"
          className="absolute top-14 right-3 z-30 bg-card/95 backdrop-blur-md p-3 rounded-xl border border-line shadow-lg text-xs space-y-1.5 min-w-[210px]"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-ink">Fit against the body</span>
            <Button variant="ghost" size="icon-sm" onClick={() => setShowFit(false)} aria-label="Close">
              <X aria-hidden />
            </Button>
          </div>
          {[
            ['Chest ease', fit.chestEaseCm],
            ['Waist ease', fit.waistEaseCm],
            ['Hem ease', fit.hemEaseCm],
          ].map(([label, value]) => (
            <div key={label as string} className="flex justify-between gap-4">
              <span className="text-ink-2">{label}</span>
              <span className="font-mono text-ink">+{(value as number).toFixed(1)} cm</span>
            </div>
          ))}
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
        </div>
      )}

      <div className="relative flex-1 w-full h-full">
        <div ref={containerRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
        <div className="absolute bottom-3 left-3 z-10 flex flex-col items-start gap-1.5">
          {sim.stale && drape.state !== 'running' && (
            <div role="status" className="pointer-events-none rounded-full border border-warning/40 bg-card/95 px-2.5 py-1 text-xs text-warning shadow-xs">
              Out of date — press Space to go live, or Drape (fine)
            </div>
          )}
          <DrapeStatusBadge status={drape} />
        </div>
      </div>

      {/* Fabric summary */}
      <div className="h-10 bg-card border-t border-line px-4 flex items-center justify-between gap-4 text-xs text-ink-2 z-20 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="size-3 rounded-full border border-ink/15 shrink-0"
            style={{ backgroundColor: project.fabric.baseColor }}
            aria-hidden
          />
          <span className="font-medium text-ink truncate">{project.fabric.name}</span>
          <span className="hidden lg:inline shrink-0">· {project.fabric.weightGSM} GSM</span>
        </div>
        <span className="hidden md:inline text-muted shrink-0">Sized from the 2D pattern</span>
      </div>
    </div>
  );
}
