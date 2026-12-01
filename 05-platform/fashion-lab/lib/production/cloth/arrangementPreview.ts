/**
 * 3D preview of a pattern arrangement: every piece placed around the mannequin (before sewing),
 * coloured per piece, with the seams that will be sewn drawn as lines between their edges.
 * Updating the placements re-places the cached piece meshes, so it is fast enough for dragging.
 */

import * as THREE from 'three';
import type { PatternPiece, SewingRelationship } from '../types';
import type { BodyModel } from '../avatar3d';
import { clothFromPattern, type PatternCloth } from './fromPattern';
import type { PlacementMap } from './placement';

export const PIECE_COLORS = ['#4f6fc4', '#3f9a7a', '#c4774f', '#b0579a', '#c9a227', '#5aa5c8', '#8a6bd1', '#7a8a3c'];

/** Display colour of a piece: by its position in the pattern (same in the preview and the panel). */
export function pieceColor(pieces: PatternPiece[], id: string): string {
  const i = pieces.findIndex((p) => p.id === id);
  return PIECE_COLORS[(i < 0 ? 0 : i) % PIECE_COLORS.length];
}

export interface ArrangementPreview {
  group: THREE.Group;
  /** The placements in effect after the last update (defaults filled in). */
  placements: PlacementMap;
  update(placements: PlacementMap | undefined): void;
  select(pieceId: string | null): void;
  /** Piece under a raycast hit on the preview mesh. */
  pieceAt(hit: THREE.Intersection): string | null;
  pickable: THREE.Object3D;
  colorOf(pieceId: string): string;
  dispose(): void;
}

export function createArrangementPreview(pieces: PatternPiece[], relationships: SewingRelationship[], body: BodyModel): ArrangementPreview {
  const group = new THREE.Group();
  group.name = 'arrangement_preview';
  const colorOf = (id: string) => pieceColor(pieces, id);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.name = 'arrangement_pieces';
  mesh.castShadow = true;
  group.add(mesh);
  const seamMaterial = new THREE.LineDashedMaterial({ color: 0x1d2b27, dashSize: 0.012, gapSize: 0.008, transparent: true, opacity: 0.55 });
  const seams = new THREE.LineSegments(new THREE.BufferGeometry(), seamMaterial);
  seams.name = 'arrangement_seams';
  group.add(seams);

  let cloth: PatternCloth | null = null;
  let selected: string | null = null;
  const api: ArrangementPreview = {
    group,
    placements: {},
    pickable: mesh,
    colorOf,
    update(placements) {
      cloth = clothFromPattern(pieces, relationships, body, { placements });
      api.placements = cloth.placements;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(cloth.input.positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cloth.input.positions.length), 3));
      geo.setIndex(new THREE.BufferAttribute(cloth.input.triangles, 1));
      geo.computeVertexNormals();
      mesh.geometry.dispose();
      mesh.geometry = geo;
      paint();
      const seamPairs = cloth.input.seams ?? new Uint32Array(0);
      const P = cloth.input.positions;
      const lines = new Float32Array(seamPairs.length * 3);
      for (let k = 0; k < seamPairs.length; k++) {
        const v = seamPairs[k];
        lines[k * 3] = P[v * 3];
        lines[k * 3 + 1] = P[v * 3 + 1];
        lines[k * 3 + 2] = P[v * 3 + 2];
      }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.BufferAttribute(lines, 3));
      seams.geometry.dispose();
      seams.geometry = lg;
      seams.computeLineDistances();
    },
    select(id) {
      selected = id;
      paint();
    },
    pieceAt(hit) {
      if (!cloth || !hit.face) return null;
      const v = hit.face.a;
      return cloth.pieces.find((p) => v >= p.start && v < p.start + p.count)?.id ?? null;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      seams.geometry.dispose();
      seamMaterial.dispose();
    },
  };

  function paint() {
    if (!cloth) return;
    const col = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const c = new THREE.Color();
    for (const p of cloth.pieces) {
      c.set(colorOf(p.id));
      // the selected piece stays vivid; the others fade back while one is being edited
      if (selected && p.id !== selected) c.lerp(new THREE.Color(0xe8e4dc), 0.55);
      for (let v = p.start; v < p.start + p.count; v++) col.setXYZ(v, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }

  return api;
}
