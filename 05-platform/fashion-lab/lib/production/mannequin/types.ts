export type Vec3Tuple = [number, number, number];

/** Measured data of one baked mannequin template (see templates.ts). */
export interface MannequinTemplate {
  gender: 'female' | 'male';
  /** Sole to crown, metres. */
  height: number;
  levels: {
    crotch: number;
    hip: number;
    waist: number;
    chest: number;
    armpit: number;
    shoulder: number;
    neckBase: number;
    chin: number;
    top: number;
  };
  /** Tape-measure (convex) girths at the chest / waist / hip levels, metres. */
  girths: { chest: number; waist: number; hip: number };
  table: {
    thetaSteps: number;
    ySteps: number;
    yMin: number;
    yMax: number;
    /** base64 little-endian uint16, 0.01 mm units, row-major [y][θ]. */
    radius: string;
    /** base64 little-endian int16, 0.01 mm units, one per row. */
    centerZ: string;
  };
  joints: Record<string, Vec3Tuple>;
  /** Arm radius (m) in equal steps from shoulder joint → elbow → wrist. */
  armProfile: number[];
  /** Outer envelope radius of the arm (collision), same sampling as armProfile. */
  armOuterProfile?: number[];
  /** Leg radius (m) in equal steps from hip joint → knee → ankle. */
  legProfile: number[];
}
