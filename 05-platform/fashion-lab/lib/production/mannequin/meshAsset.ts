/**
 * Loads the baked mannequin render mesh (public/models/mannequin-{gender}.bin).
 * Layout: [u32 headerLength][header JSON, space-padded][f32 positions][u16 indices][u8 left-arm
 * weights][u8 right-arm weights], each block padded to 4 bytes.
 */

import type { BodyGender } from '../avatar3d';

export interface MannequinMeshAsset {
  positions: Float32Array; // template space, metres
  indices: Uint16Array;
  weightsLeft: Uint8Array;
  weightsRight: Uint8Array;
}

const pad4 = (n: number) => (n + 3) & ~3;

export function parseMannequinMesh(buffer: ArrayBuffer): MannequinMeshAsset {
  const view = new DataView(buffer);
  const headerLength = view.getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength))) as {
    version: number;
    vertices: number;
    triangles: number;
  };
  if (header.version !== 1) throw new Error(`Unsupported mannequin mesh version ${header.version}`);
  let o = 4 + headerLength;
  const positions = new Float32Array(buffer, o, header.vertices * 3);
  o += positions.byteLength;
  const indices = new Uint16Array(buffer, o, header.triangles * 3);
  o += pad4(indices.byteLength);
  const weightsLeft = new Uint8Array(buffer, o, header.vertices);
  o += pad4(header.vertices);
  const weightsRight = new Uint8Array(buffer, o, header.vertices);
  return { positions, indices, weightsLeft, weightsRight };
}

const cache = new Map<BodyGender, Promise<MannequinMeshAsset>>();

export function loadMannequinMesh(gender: BodyGender): Promise<MannequinMeshAsset> {
  let p = cache.get(gender);
  if (!p) {
    p = fetch(`/models/mannequin-${gender}.bin`)
      .then((r) => {
        if (!r.ok) throw new Error(`Mannequin mesh ${gender}: HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then(parseMannequinMesh);
    p.catch(() => cache.delete(gender)); // allow a retry after a failed load
    cache.set(gender, p);
  }
  return p;
}
