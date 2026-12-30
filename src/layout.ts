import { furnitureById } from './data/furniture.ts';
import { wallSides } from './types/apartment.ts';
import type { ApartmentPlan, FloorMaterial, FurnitureDimensions, Opening, Placement, Point, RoomDraft, Wall } from './types/apartment.ts';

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
const openingTypes = ['window', 'door', 'balcony-door'];
const fixtures = ['counter', 'island', 'stove', 'sink', 'dishwasher', 'fridge', 'washer-dryer', 'bathtub', 'toilet', 'vanity', 'linen-cabinet', 'railing'];

function listingUrl(v: unknown) {
  if (!string(v)) return false;
  if (!v) return true;
  try { return ['http:', 'https:'].includes(new URL(v).protocol); } catch { return false; }
}

export function validPlacements(v: unknown): v is Placement[] {
  return Array.isArray(v) && v.every(item => record(item) && id(item.id) &&
    string(item.catalogId) && furnitureById.has(item.catalogId) && number(item.x) && number(item.z) &&
    number(item.rotation) && optional(item.hidden, flag => typeof flag === 'boolean') &&
    optional(item.dimensions, validDimensions)) && uniqueIds(v);
}

export const validDimensions = (value: unknown): value is FurnitureDimensions =>
  Array.isArray(value) && value.length === 3 && value.every(positive);

export function parseApartment(value: string): ApartmentPlan {
  let v: unknown;
  try { v = JSON.parse(value); } catch { throw new Error('This isn’t valid JSON. Check the file and try again.'); }
  if (!record(v)) throw new Error('The apartment JSON must be an object.');
  requireField(v, 'name', id, 'a non-empty name');
  requireField(v, 'rooms', x => Array.isArray(x) && x.length > 0, 'non-empty array');
  const inputRooms = v.rooms as unknown[];
  if (!('walls' in v) && inputRooms.every(r => !record(r) || !('vertices' in r))) {
    const drafts = inputRooms.map((r, index) => {
      if (!record(r)) throw new Error(`Room ${index + 1} must be an object.`);
      const context = ` in Room ${index + 1}`;
      requireField(r, 'name', id, 'a non-empty name', context);
      requireField(r, 'width', positive, 'positive feet', context);
      requireField(r, 'depth', positive, 'positive feet', context);
      requireField(r, 'x', number, 'feet', context);
      requireField(r, 'z', number, 'feet', context);
      requireField(r, 'floor', x => floors.includes(x as string), 'wood, tile, or concrete', context);
      return { label: r.name as string, width: r.width as number, depth: r.depth as number, x: r.x as number, z: r.z as number, material: r.floor as FloorMaterial };
    });
    return buildApartment(v.name as string, number(v.sqft) ? v.sqft : 0, drafts, id(v.id) ? v.id : 'imported-plan');
  }
  for (const [key, check, expected] of [
    ['id', id, 'non-empty text'], ['building', string, 'text'], ['unit', string, 'text'],
    ['planCode', string, 'text'], ['sqft', positive, 'positive square feet'],
    ['beds', nonnegative, 'zero or greater'], ['baths', nonnegative, 'zero or greater'],
    ['rent', (x: unknown) => x === null || nonnegative(x), 'a number or null'],
    ['listingUrl', listingUrl, 'an HTTP(S) URL or empty text'], ['wallHeight', positive, 'positive feet'],
    ['walls', Array.isArray, 'array'], ['fixtures', Array.isArray, 'array'], ['defaultFurniture', Array.isArray, 'array'],
  ] as const) requireField(v, key, check, expected);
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
      if (!Array.isArray(openings) || !openings.every(o => record(o) && openingTypes.includes(o.type as string) &&
        nonnegative(o.offset) && positive(o.width) && nonnegative(o.bottom) && positive(o.height) &&
        optional(o.hinge, x => x === 'start' || x === 'end') && optional(o.swing, x => x === 'left' || x === 'right') &&
        optional(o.panes, x => positive(x) && Number.isInteger(x) && x <= 12) &&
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
  if (!optional(v.roomDrafts, drafts => Array.isArray(drafts) && drafts.length === inputRooms.length && drafts.every(r =>
    record(r) && id(r.label) && positive(r.width) && positive(r.depth) && floors.includes(r.material as string) &&
    optional(r.x, number) && optional(r.z, number) && optional(r.openings, openings => Array.isArray(openings) &&
      openings.every(o => record(o) && (wallSides as readonly string[]).includes(o.side as string) &&
        openingTypes.includes(o.type as string) && nonnegative(o.offset) && positive(o.width)))))) {
    throw new Error('Invalid field: "roomDrafts" (room builder definitions).');
  }
  return v as unknown as ApartmentPlan;
}

function requireField(object: Entry, key: string, validate: (value: unknown) => boolean, expected: string, context = '') {
  if (!Object.hasOwn(object, key)) throw new Error(`Missing required field: "${key}"${context} (${expected}).`);
  if (!validate(object[key])) throw new Error(`Invalid field: "${key}"${context} (${expected}).`);
}

export function buildApartment(name: string, sqft: number, drafts: RoomDraft[], planId: string): ApartmentPlan {
  if (!name.trim() || !drafts.length || !drafts.every(room => !!room.label.trim() && positive(room.width) && positive(room.depth) &&
    optional(room.x, number) && optional(room.z, number))) {
    throw new Error('Enter a plan name and give every room a name, width, and depth.');
  }
  const wallHeight = 9;
  let next = 0;
  const rectangles = drafts.map(room => {
    const x = room.x ?? next, z = room.z ?? 0;
    next = x + room.width;
    return { ...room, x, z, right: next, top: z + room.depth };
  });
  const eps = .00001;
  for (const [i, a] of rectangles.entries()) for (const b of rectangles.slice(0, i)) {
    if (Math.min(a.right, b.right) - Math.max(a.x, b.x) > eps && Math.min(a.top, b.top) - Math.max(a.z, b.z) > eps) {
      throw new Error(`"${a.label}" overlaps "${b.label}". Move one room using X or Z.`);
    }
  }
  type Edge = { a: number; b: number; positiveSide: boolean; openings: Opening[]; label: string };
  const axes = new Map<string, Edge[]>();
  for (const r of rectangles) for (const side of wallSides) {
    const horizontal = side === 'South' || side === 'North';
    const coordinate = side === 'South' ? r.z : side === 'North' ? r.top : side === 'West' ? r.x : r.right;
    const key = `${horizontal ? 'h' : 'v'}:${Number(coordinate.toFixed(5))}`;
    const a = horizontal ? r.x : r.z;
    const b = horizontal ? r.right : r.top;
    const positiveSide = side === 'South' || side === 'East';
    const openings: Opening[] = (r.openings ?? []).filter(o => o.side === side).map(o => {
      if (!nonnegative(o.offset) || !positive(o.width) || o.offset + o.width > b - a + eps) {
        throw new Error(`${r.label}: ${side.toLowerCase()} wall opening extends beyond the room wall.`);
      }
      return {
        type: o.type, offset: a + o.offset, width: o.width,
        bottom: o.type === 'window' ? 2.5 : 0, height: o.type === 'window' ? 4 : 7,
        swing: positiveSide ? 'left' : 'right',
      };
    });
    axes.set(key, [...(axes.get(key) ?? []), { a, b, openings, positiveSide, label: r.label }]);
  }
  const walls: Wall[] = [];
  for (const [key, edges] of axes) {
    const coordinate = Number(key.slice(2));
    const at = (along: number): Point => key[0] === 'h' ? [along, coordinate] : [coordinate, along];
    const stops = [...new Set(edges.flatMap(edge => [edge.a, edge.b]).map(n => Number(n.toFixed(5))))].sort((a, b) => a - b);
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1], b = stops[i];
      const adjacent = edges.filter(e => e.a <= a + eps && e.b >= b - eps);
      if (!adjacent.length) continue;
      const openings = adjacent.flatMap(edge => edge.openings.filter(o => o.offset < b - eps && o.offset + o.width > a + eps).map(o => {
        if (o.offset < a - eps || o.offset + o.width > b + eps) throw new Error(`${edge.label}: move the opening away from the adjoining room corner.`);
        return { ...o, offset: Math.max(0, o.offset - a) };
      })).sort((p, q) => p.offset - q.offset);
      if (openings.some((o, j) => j && o.offset < openings[j - 1].offset + openings[j - 1].width - eps)) throw new Error('Two openings overlap on a wall. Move or remove one.');
      if (!openings.length && adjacent.length > 1 && b - a >= 4) {
        openings.push({ type: 'door', offset: (b - a - 3) / 2, width: 3, bottom: 0, height: 7, swing: adjacent[1].positiveSide ? 'left' : 'right' });
      }
      walls.push({ start: at(a), end: at(b), thickness: .27, height: wallHeight, openings });
    }
  }
  const rooms = rectangles.map((room, i) => {
    const { x, z, right, top } = room;
    const vertices: Point[] = [[x, z], [right, z], [right, top], [x, top]];
    return { id: 'room-' + (i + 1), label: room.label.trim(), material: room.material, vertices, dimensionText: `${room.width}′ × ${room.depth}′` };
  });
  return {
    id: planId, name: name.trim(), building: name.trim(), unit: '', planCode: 'CUSTOM',
    sqft: positive(sqft) ? sqft : Math.round(drafts.reduce((sum, room) => sum + room.width * room.depth, 0)),
    beds: drafts.filter(r => /bedroom/i.test(r.label)).length,
    baths: drafts.filter(r => /bath/i.test(r.label)).length,
    rent: null, listingUrl: '', wallHeight, rooms, walls, fixtures: [], defaultFurniture: [],
    roomDrafts: drafts.map((r, i) => ({ ...r, x: rectangles[i].x, z: rectangles[i].z })),
  };
}

export function roomForPreset(plan: ApartmentPlan, preset: 'living' | 'bedroom') {
  const names = preset === 'living' ? /\b(living|lounge|family|great room)\b/i : /\b(bedroom|bed room|primary bed|main bed)\b/i;
  return plan.rooms.find(room => names.test(room.label) && !/\b(entry|vestibule|closet|hallway)\b/i.test(room.label));
}

export function fileSlug(name: string, unit = '') {
  return [name, unit].join(' ').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'apartment';
}

export function readStored<T>(storage: Pick<Storage, 'getItem'>, key: string, parse: (raw: string) => T, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    return raw === null ? fallback : parse(raw);
  } catch {
    return fallback;
  }
}
