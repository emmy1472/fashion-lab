/**
 * Length expressions for precise input, as in pattern CAD (Seamly formulas, Style3D calculator):
 *   "24.5"            → 24.5 cm (the field's default unit)
 *   "42cm - 3mm"      → 419 mm
 *   "chest/4 + 1.5"   → a quarter of the chest measurement plus 1.5 cm
 *   "(waist + 4) / 2", "10in", "#hip / 4"
 * Values are tracked with a dimension so "chest / 4" stays a length and "chest / waist" a ratio.
 * Measurement names come from the body profile (cm). Result is in millimetres.
 */

export type LengthResult = { ok: true; mm: number } | { ok: false; error: string };

type Val = { v: number; len: boolean }; // v in mm when len, else a plain number

const UNITS: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4, '"': 25.4 };

export function parseLength(input: string, vars: Record<string, number> = {}, defaultUnit: 'mm' | 'cm' = 'cm'): LengthResult {
  const src = input.trim().toLowerCase();
  if (!src) return { ok: false, error: 'Enter a value' };
  const unitMm = UNITS[defaultUnit];
  let i = 0;
  const ws = () => {
    while (i < src.length && /\s/.test(src[i])) i++;
  };
  const fail = (msg: string): never => {
    throw new Error(msg);
  };
  const asLen = (a: Val): Val => (a.len ? a : { v: a.v * unitMm, len: true });

  const unitSuffix = (): number | null => {
    ws();
    for (const u of ['mm', 'cm', 'in', 'm', '"']) {
      if (src.startsWith(u, i) && !/[a-z]/.test(src[i + u.length] ?? '')) {
        i += u.length;
        return UNITS[u];
      }
    }
    return null;
  };

  const factor = (): Val => {
    ws();
    const c = src[i];
    if (c === '-') {
      i++;
      const f = factor();
      return { v: -f.v, len: f.len };
    }
    if (c === '(') {
      i++;
      const e = expr();
      ws();
      if (src[i] !== ')') fail('Missing “)”');
      i++;
      const u = unitSuffix();
      return u ? { v: (e.len ? e.v / unitMm : e.v) * u, len: true } : e;
    }
    const num = /^(\d+(\.\d*)?|\.\d+)/.exec(src.slice(i));
    if (num) {
      i += num[0].length;
      const u = unitSuffix();
      return u ? { v: parseFloat(num[0]) * u, len: true } : { v: parseFloat(num[0]), len: false };
    }
    const id = /^#?([a-z_][a-z0-9_]*)/.exec(src.slice(i));
    if (id) {
      const name = id[1];
      const value = vars[name];
      if (value === undefined) fail(`Unknown measurement “${name}”`);
      i += id[0].length;
      return { v: value * 10, len: true }; // measurements are in cm
    }
    return fail(i < src.length ? `Unexpected “${src[i]}”` : 'Incomplete expression');
  };

  const term = (): Val => {
    let a = factor();
    for (;;) {
      ws();
      const op = src[i];
      if (op !== '*' && op !== '/') return a;
      i++;
      const b = factor();
      if (op === '*') {
        if (a.len && b.len) fail('Can’t multiply two lengths');
        a = { v: a.v * b.v, len: a.len || b.len };
      } else {
        if (b.v === 0) fail('Division by zero');
        if (!a.len && b.len) fail('Can’t divide a number by a length');
        a = { v: a.v / b.v, len: a.len && !b.len };
      }
    }
  };

  function expr(): Val {
    let a = term();
    for (;;) {
      ws();
      const op = src[i];
      if (op !== '+' && op !== '-') return a;
      i++;
      const b = term();
      // a bare number added to a length is in the field's unit
      const x = a.len || b.len ? asLen(a) : a;
      const y = a.len || b.len ? asLen(b) : b;
      a = { v: op === '+' ? x.v + y.v : x.v - y.v, len: x.len };
    }
  }

  try {
    const r = expr();
    ws();
    if (i < src.length) fail(`Unexpected “${src[i]}”`);
    const mm = asLen(r).v;
    if (!Number.isFinite(mm)) return { ok: false, error: 'Not a number' };
    return { ok: true, mm };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid value' };
  }
}

/** Measurement names available in formulas, from a body profile (cm). */
export function measurementVars(profile: Record<string, unknown>): Record<string, number> {
  const pick: [string, string][] = [
    ['height', 'height'],
    ['chest', 'chestGirth'],
    ['bust', 'chestGirth'],
    ['waist', 'waistGirth'],
    ['hip', 'hipGirth'],
    ['neck', 'neckGirth'],
    ['shoulder', 'shoulderWidth'],
    ['bicep', 'bicepCircumference'],
    ['wrist', 'wristCircumference'],
    ['inseam', 'inseam'],
    ['back', 'backLength'],
  ];
  const out: Record<string, number> = {};
  for (const [name, key] of pick) {
    const v = profile[key];
    if (typeof v === 'number' && v > 0) out[name] = v;
  }
  return out;
}
