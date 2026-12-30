import { furnitureById } from './data/furniture.ts';
import type { ApartmentPlan, FloorMaterial, Placement, Point, Wall } from './types/apartment.ts';

export function pointInRoom([x, z]: Point, vertices: Point[]) {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [a,b] = vertices[i], [c,d] = vertices[j];
    if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) inside = !inside;
  }
  return inside;
}

export function snapCoordinate(value: number, snap: boolean) {
  const scale = snap ? 2 : 100;
  return Math.round(value * scale) / scale;
}

export function rotateAngle(value: number) {
  return ((value % 360) + 360) % 360;
}

type Entry = Record<string, unknown>;
const record = (v: unknown): v is Entry => typeof v === 'object' && v !== null && !Array.isArray(v);
const string = (v: unknown): v is string => typeof v === 'string';
const id = (v: unknown): v is string => string(v) && v.trim().length > 0;
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const positive = (v: unknown): v is number => number(v) && v > 0;
const nonnegative = (v: unknown): v is number => number(v) && v >= 0;
const point = (v: unknown): v is Point => Array.isArray(v) && v.length === 2 && v.every(number);
const optional = (v: unknown, check: (v: unknown) => boolean) => v === undefined || check(v);
const uniqueIds = (items: unknown[]) => new Set(items.map(item => (item as Entry).id)).size === items.length;
const floors = ['wood', 'tile', 'concrete'];
const fixtures = ['counter', 'island', 'stove', 'sink', 'dishwasher', 'fridge', 'washer-dryer', 'bathtub', 'toilet', 'vanity', 'railing'];

function listingUrl(v: unknown) {
  if (!string(v)) return false;
  if (!v) return true;
  try { return ['http:', 'https:'].includes(new URL(v).protocol); } catch { return false; }
}

export function validPlacements(v: unknown): v is Placement[] {
  return Array.isArray(v) && v.every(item => record(item) && id(item.id) &&
    string(item.catalogId) && furnitureById.has(item.catalogId) && number(item.x) && number(item.z) &&
    number(item.rotation) && optional(item.hidden, flag => typeof flag === 'boolean')) && uniqueIds(v);
}

export function parseApartment(value: string): ApartmentPlan {
  let v: unknown;
  try { v = JSON.parse(value); } catch { throw new Error('This isn’t valid JSON. Check the file and try again.'); }
  if (!record(v) || !id(v.id) || !id(v.name) || !string(v.building) || !string(v.unit) ||
    !string(v.planCode) || !positive(v.sqft) || !nonnegative(v.beds) || !nonnegative(v.baths) ||
    (v.rent !== null && !nonnegative(v.rent)) || !listingUrl(v.listingUrl) || !positive(v.wallHeight)) {
    throw new Error('Missing or invalid apartment details. Export an example to see the required fields.');
  }
  if (!Array.isArray(v.rooms) || !v.rooms.length || !v.rooms.every(r =>
    record(r) && id(r.id) && id(r.label) && string(r.dimensionText) && floors.includes(r.material as string) &&
    optional(r.labelAt, point) && Array.isArray(r.vertices) && r.vertices.length >= 3 && r.vertices.every(point) &&
    Math.abs(r.vertices.reduce((sum, [x, z], i, pts) => {
      const [nextX, nextZ] = pts[(i + 1) % pts.length];
      return sum + x * nextZ - z * nextX;
    }, 0)) > .001) || !uniqueIds(v.rooms)) {
    throw new Error('Add at least one room with a unique ID, a floor material, and a valid polygon.');
  }
  if (!Array.isArray(v.walls) || !v.walls.every(w => {
    if (!record(w) || !point(w.start) || !point(w.end) || !positive(w.thickness) || !positive(w.height)) return false;
    const length = Math.hypot(w.start[0] - w.end[0], w.start[1] - w.end[1]);
    const height = w.height;
    if (!length) return false;
    return optional(w.openings, openings => {
      if (!Array.isArray(openings) || !openings.every(o => record(o) && ['window', 'door', 'balcony-door'].includes(o.type as string) &&
        nonnegative(o.offset) && positive(o.width) && nonnegative(o.bottom) && positive(o.height) &&
        o.offset + o.width <= length + .001 && o.bottom + o.height <= height + .001)) return false;
      const sorted = [...openings].sort((a, b) => a.offset - b.offset);
      return sorted.every((o, i) => !i || o.offset >= sorted[i - 1].offset + sorted[i - 1].width - .001);
    });
  })) throw new Error('Check the wall dimensions and make sure openings fit without overlapping.');
  if (!Array.isArray(v.fixtures) || !v.fixtures.every(f => record(f) && fixtures.includes(f.type as string) &&
    point(f.at) && positive(f.width) && positive(f.depth) && optional(f.rotation, number))) {
    throw new Error('Check that each fixture has a supported type, location, width, and depth.');
  }
  if (!validPlacements(v.defaultFurniture)) throw new Error('Check the furniture IDs, catalog IDs, positions, and rotations.');
  return v as unknown as ApartmentPlan;
}

export interface RoomDraft {
  label: string;
  width: number;
  depth: number;
  material: FloorMaterial;
}

export function buildApartment(name: string, sqft: number, drafts: RoomDraft[], planId: string): ApartmentPlan {
  if (!name.trim() || !drafts.length || !drafts.every(room => !!room.label.trim() && positive(room.width) && positive(room.depth))) {
    throw new Error('Enter a plan name and give every room a name, width, and depth.');
  }
  const wallHeight = 9;
  const walls: Wall[] = [];
  let x = 0;
  const wall = (start: Point, end: Point, doorway = 0) => walls.push({
    start, end, thickness: .27, height: wallHeight,
    openings: doorway >= 4 ? [{ type: 'door', offset: (doorway - 3) / 2, width: 3, bottom: 0, height: 7 }] : [],
  });
  const rooms = drafts.map((room, i) => {
    const next = x + room.width, d = room.depth;
    const vertices: Point[] = [[x, 0], [next, 0], [next, d], [x, d]];
    wall([x, 0], [next, 0]);
    wall([x, d], [next, d]);
    if (i === 0) wall([x, 0], [x, d]);
    else {
      const previous = drafts[i - 1].depth;
      wall([x, 0], [x, Math.max(previous, d)], Math.min(previous, d));
    }
    if (i === drafts.length - 1) wall([next, 0], [next, d]);
    x = next;
    return { id: 'room-' + (i + 1), label: room.label.trim(), material: room.material, vertices, dimensionText: `${room.width}′ × ${d}′` };
  });
  return {
    id: planId, name: name.trim(), building: name.trim(), unit: '', planCode: 'CUSTOM',
    sqft: positive(sqft) ? sqft : Math.round(drafts.reduce((sum, room) => sum + room.width * room.depth, 0)),
    beds: drafts.filter(r => /bedroom/i.test(r.label)).length,
    baths: drafts.filter(r => /bath/i.test(r.label)).length,
    rent: null, listingUrl: '', wallHeight, rooms, walls, fixtures: [], defaultFurniture: [],
  };
}

export function readStored<T>(storage: Pick<Storage, 'getItem'>, key: string, parse: (raw: string) => T, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    return raw === null ? fallback : parse(raw);
  } catch {
    return fallback;
  }
}
