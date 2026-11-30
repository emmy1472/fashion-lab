'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import { useThreeStage } from './useThreeStage';
import { createBodyModel, createMannequin, disposeObject } from '@/lib/production/avatar3d';
import { draftTShirt } from '@/lib/production/drafting/tshirt';
import { DEFAULT_MEASUREMENT_PROFILE } from '@/lib/production/defaults';
import { DEFAULT_FABRIC, FABRIC_LIBRARY } from '@/lib/production/fabrics';
import { createCalibratedFabricMaterial } from '@/lib/production/fabricTextureEngine';
import { buildBodyField } from '@/lib/production/cloth/fromGarment';
import { clothFromPattern, type PatternCloth } from '@/lib/production/cloth/fromPattern';
import type { DrapeMessage, DrapePhase, DrapeRequest } from '@/lib/production/cloth/drape.worker';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Field, Select } from '@/components/ui/field';

type Density = 'coarse' | 'standard' | 'fine';
const DENSITY_MM: Record<Density, number> = { coarse: 26, standard: 20, fine: 14 };
const PANEL_COLORS = ['#4f6fc4', '#3f9a7a', '#c4774f', '#b0579a', '#8a8a8a'];

interface Status {
  frame: number;
  phase: DrapePhase;
  ms: number;
  seamGap: number;
  maxSpeed: number;
}

/**
 * Cloth lab: sews the drafted T-shirt pattern onto the mannequin and drapes it live with the
 * XPBD solver in a Web Worker. Also benchmarks the solver on the viewer's own hardware.
 */
export function ClothLab() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useThreeStage(containerRef);
  const workerRef = useRef<Worker | null>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const clothRef = useRef<PatternCloth | null>(null);

  const [density, setDensity] = useState<Density>('standard');
  const [substeps, setSubsteps] = useState(10);
  const [fabricId, setFabricId] = useState(DEFAULT_FABRIC.id);
  const [showPanels, setShowPanels] = useState(false);
  const [paused, setPaused] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [bench, setBench] = useState<Extract<DrapeMessage, { type: 'bench' }> | null>(null);
  const [benchRunning, setBenchRunning] = useState(false);
  const [runId, setRunId] = useState(0);
  const [vertices, setVertices] = useState(0);
  const [workerError, setWorkerError] = useState<string | null>(null);

  const body = useMemo(() => createBodyModel(DEFAULT_MEASUREMENT_PROFILE, { pose: 'a-pose' }), []);
  const field = useMemo(() => buildBodyField(body), [body]);
  const draft = useMemo(() => draftTShirt(DEFAULT_MEASUREMENT_PROFILE), []);
  const fabric = FABRIC_LIBRARY[fabricId] ?? DEFAULT_FABRIC;

  // Mannequin (once)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const mannequin = createMannequin(body, { style: 'boutique', finish: 'gloss-white' });
    stage.content.add(mannequin);
    stage.frame(body.height, 'upper');
    return () => {
      stage.content.remove(mannequin);
      disposeObject(mannequin);
    };
  }, [stageRef, body]);

  // Worker (once)
  useEffect(() => {
    const worker = new Worker(new URL('../../lib/production/cloth/drape.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onerror = (e) => setWorkerError(e.message || 'The simulation worker failed to start.');
    worker.onmessageerror = () => setWorkerError('The simulation worker sent an unreadable message.');
    worker.onmessage = (e: MessageEvent<DrapeMessage>) => {
      const msg = e.data;
      if (msg.type === 'frame') {
        const mesh = meshRef.current;
        if (mesh) {
          const attr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
          if (attr.array.length === msg.positions.length) {
            (attr.array as Float32Array).set(msg.positions);
            attr.needsUpdate = true;
            mesh.geometry.computeVertexNormals();
            mesh.geometry.computeBoundingSphere();
          }
        }
        setStatus({ frame: msg.frame, phase: msg.phase, ms: msg.ms, seamGap: msg.seamGap, maxSpeed: msg.maxSpeed });
      } else if (msg.type === 'bench') {
        setBench(msg);
        setBenchRunning(false);
      }
    };
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  // Build the cloth mesh and start the simulation (on density / substeps / restart)
  useEffect(() => {
    const stage = stageRef.current;
    const worker = workerRef.current;
    if (!stage || !worker) return;
    const pc = clothFromPattern(draft.pieces, draft.sewingRelationships, body, { spacingMm: DENSITY_MM[density] });
    clothRef.current = pc;
    setVertices(pc.input.positions.length / 3);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pc.input.positions), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(pc.uvs, 2));
    const colors = new Float32Array(pc.input.positions.length);
    const c = new THREE.Color();
    pc.pieces.forEach((p, i) => {
      c.set(PANEL_COLORS[i % PANEL_COLORS.length]);
      for (let v = p.start; v < p.start + p.count; v++) c.toArray(colors, v * 3);
    });
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(new THREE.BufferAttribute(pc.input.triangles, 1));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff }));
    mesh.name = 'cloth';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    stage.content.add(mesh);
    meshRef.current = mesh;

    setStatus(null);
    setPaused(false);
    const req: DrapeRequest = { type: 'start', input: pc.input, field, substeps };
    worker.postMessage(req);

    return () => {
      worker.postMessage({ type: 'pause' } satisfies DrapeRequest);
      stage.content.remove(mesh);
      disposeObject(mesh);
      meshRef.current = null;
    };
  }, [stageRef, body, field, draft, density, substeps, runId]);

  // Material (fabric or panel colours) — swapped without restarting the drape
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const old = mesh.material as THREE.Material;
    let mat: THREE.Material;
    if (showPanels) {
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    } else {
      const m = createCalibratedFabricMaterial(fabric, { uvScaleMeters: 1 });
      m.side = THREE.DoubleSide;
      mat = m;
    }
    mesh.material = mat;
    old.dispose();
  }, [showPanels, fabric, density, substeps, runId]);

  const togglePause = useCallback(() => {
    const worker = workerRef.current;
    if (!worker) return;
    worker.postMessage({ type: paused ? 'resume' : 'pause' } satisfies DrapeRequest);
    setPaused(!paused);
  }, [paused]);

  const runBench = useCallback(() => {
    const worker = workerRef.current;
    if (!worker) return;
    setBenchRunning(true);
    setBench(null);
    worker.postMessage({ type: 'bench', frames: 120 } satisfies DrapeRequest);
  }, []);

  const phaseLabel: Record<DrapePhase, string> = { sewing: 'Sewing seams', draping: 'Draping', settled: 'Settled' };

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        meta="Lab · experimental"
        title="Cloth simulation"
        description="The drafted T-shirt pattern, cut into flat panels, placed around the mannequin, sewn along its seams and draped under gravity — computed live in your browser."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={togglePause} disabled={status?.phase === 'settled'}>
              {paused ? <Play /> : <Pause />}
              {paused ? 'Resume' : 'Pause'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setRunId((r) => r + 1)}>
              <RotateCcw />
              Re-drape
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface">
          <div ref={containerRef} className="h-[70vh] min-h-[420px] w-full" />
          {workerError && (
            <div role="alert" className="absolute inset-x-3 bottom-3 rounded-lg border border-danger/30 bg-surface px-3 py-2 text-xs text-danger">
              Simulation stopped: {workerError}
            </div>
          )}
          {status && (
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-line bg-surface/90 px-3 py-2 text-xs text-ink-2 backdrop-blur">
              <div className="font-medium text-ink">{phaseLabel[status.phase]}</div>
              <div>Frame {status.frame}</div>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <div className="text-sm font-medium text-ink">Mesh density</div>
            <SegmentedControl
              label="Mesh density"
              value={density}
              onChange={(v) => {
                setDensity(v);
                // finer meshes need more substeps to stay as stiff (XPBD converges per substep)
                setSubsteps(v === 'fine' ? 20 : 10);
              }}
              options={[
                { value: 'coarse', label: 'Coarse' },
                { value: 'standard', label: 'Standard' },
                { value: 'fine', label: 'Fine' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="text-sm font-medium text-ink">Solver substeps</div>
            <SegmentedControl
              label="Solver substeps"
              value={String(substeps) as '10' | '15' | '20'}
              onChange={(v) => setSubsteps(Number(v))}
              options={[
                { value: '10', label: '10' },
                { value: '15', label: '15' },
                { value: '20', label: '20' },
              ]}
            />
          </div>
          <Field label="Fabric">
            {(id) => (
              <Select id={id} value={fabricId} onChange={(e) => setFabricId(e.target.value)} disabled={showPanels}>
              {Object.values(FABRIC_LIBRARY).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
              </Select>
            )}
          </Field>
          <div className="flex flex-col gap-1.5">
            <div className="text-sm font-medium text-ink">Display</div>
            <SegmentedControl
              label="Display"
              value={showPanels ? 'panels' : 'fabric'}
              onChange={(v) => setShowPanels(v === 'panels')}
              options={[
                { value: 'fabric', label: 'Fabric' },
                { value: 'panels', label: 'Pattern pieces' },
              ]}
            />
          </div>

          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-lg border border-line p-3 text-xs">
            <dt className="text-muted">Vertices</dt>
            <dd className="text-right tabular-nums text-ink">{vertices.toLocaleString()}</dd>
            <dt className="text-muted">Solver time</dt>
            <dd className="text-right tabular-nums text-ink">{status ? `${status.ms.toFixed(1)} ms` : '—'}</dd>
            <dt className="text-muted">Largest seam gap</dt>
            <dd className="text-right tabular-nums text-ink">{status ? `${(status.seamGap * 1000).toFixed(1)} mm` : '—'}</dd>
            <dt className="text-muted">Fastest point</dt>
            <dd className="text-right tabular-nums text-ink">{status ? `${status.maxSpeed.toFixed(2)} m/s` : '—'}</dd>
          </dl>

          <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
            <div className="text-sm font-medium text-ink">Speed test</div>
            <p className="text-xs text-ink-2">
              Runs 120 frames of this drape flat out on your device. Under 16 ms per frame keeps up with 60 fps.
            </p>
            <Button variant="secondary" size="sm" onClick={runBench} disabled={benchRunning}>
              <Gauge />
              {benchRunning ? 'Running…' : 'Run speed test'}
            </Button>
            {bench && (
              <div className="text-xs text-ink-2">
                <span className="font-medium text-ink">{bench.avgMs.toFixed(1)} ms</span> average,{' '}
                {bench.p95Ms.toFixed(1)} ms p95 — about {Math.floor(1000 / bench.avgMs)} fps at{' '}
                {bench.vertices.toLocaleString()} vertices, {bench.substeps} substeps.
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
