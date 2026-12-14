import type { CharacterId, LaserEyesConfig } from './types';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function asNonEmptyString(v: unknown, field: string): string {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`Invalid ${field}`);
  return v;
}
function asNumber(v: unknown, field: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Invalid ${field}`);
  return v;
}

export function parseForms(raw: unknown, id: CharacterId, sourcePath: string): CharacterId[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) throw new Error(`Invalid forms list in ${sourcePath}`);
  const ids = raw.map((v, i) => asNonEmptyString(v, `${sourcePath}.forms[${i}]`) as CharacterId);
  if (ids.length < 2 || !ids.includes(id) || new Set(ids).size !== ids.length) {
    throw new Error(`forms in ${sourcePath} must list at least two distinct ids including "${id}"`);
  }
  return ids;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function asHexColor(v: unknown, field: string): string {
  if (typeof v !== 'string' || !HEX_COLOR_RE.test(v)) {
    throw new Error(`Invalid colour "${field}" (expected #rrggbb)`);
  }
  return v;
}

export function parseLaserEyes(raw: unknown, sourcePath: string): LaserEyesConfig | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) throw new Error(`Invalid laserEyes block in ${sourcePath}`);
  const field = `${sourcePath}.laserEyes`;
  const cfg: {
    defaultOn?: boolean;
    color: string;
    glow: string;
    core: string;
    maskPart?: string;
    maskEyes?: { L: [number, number]; R: [number, number] };
  } = {
    color: asHexColor(raw.color, `${field}.color`),
    glow: asHexColor(raw.glow, `${field}.glow`),
    core: asHexColor(raw.core, `${field}.core`),
  };
  if (raw.defaultOn !== undefined && typeof raw.defaultOn !== 'boolean') throw new Error(`${field}.defaultOn must be boolean`);
  if (raw.defaultOn === true) cfg.defaultOn = true;
  if (raw.maskPart !== undefined) {
    cfg.maskPart = asNonEmptyString(raw.maskPart, `${field}.maskPart`);
    const eyes = raw.maskEyes;
    if (!isRecord(eyes)) throw new Error(`${field}.maskEyes is required with maskPart`);
    const pair = (v: unknown, name: string): [number, number] => {
      if (!Array.isArray(v) || v.length !== 2) throw new Error(`Invalid ${field}.maskEyes.${name}`);
      return [asNumber(v[0], `${field}.maskEyes.${name}[0]`), asNumber(v[1], `${field}.maskEyes.${name}[1]`)];
    };
    cfg.maskEyes = { L: pair(eyes.L, 'L'), R: pair(eyes.R, 'R') };
  }
  return cfg;
}

