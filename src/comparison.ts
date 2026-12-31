import { avalonDogpatch } from './data/apartments/avalon-dogpatch.ts';
import { furnitureById } from './data/furniture.ts';
import { fitObstacles, fitWarnings } from './collision.ts';
import { pointInRoom, roomForPreset, rotateAngle, validPlacements } from './layout.ts';
import type { ApartmentPlan, Placement, Point, Room } from './types/apartment.ts';

const oldPositions: Record<string, Point> = {
  loveseat: [1.85, 19.3], desk: [5.65, 24.35], 'bookcase-1': [.73, 12.24], 'bookcase-2': [.73, 15.09],
  'shoe-rack': [6.65, 1.7], 'coffee-table': [5.45, 19.3], bed: [19.42, 16.15], 'nightstand-1': [13.2, 18.05],
  'nightstand-2': [15.4, 11.55], dresser: [12.68, 15.45], 'tall-dresser': [22.14, 10.6], tv: [10.1, 19.3],
};

export function restoreLayout(plan: ApartmentPlan, raw: string) {
  const saved: unknown = JSON.parse(raw);
  if (!Array.isArray(saved)) {
    const current = saved as { version?: number; pieces?: unknown } | null;
    return current?.version === 2 && validPlacements(current.pieces) ? current.pieces : plan.defaultFurniture;
  }
  if (!validPlacements(saved)) return plan.defaultFurniture;
  if (plan.id !== avalonDogpatch.id || !saved.length) return saved;
  const pieces = saved.map(piece => {
    const old = oldPositions[piece.id];
    const next = plan.defaultFurniture.find(p => p.id === piece.id);
    if (!old || !next) return piece;
    const legacyRotation = piece.id === 'nightstand-1' ? 0 : next.rotation;
    const x = next.x + piece.x - old[0], z = next.z + piece.z - old[1];
    return {
      ...piece,
      x: plan.rooms.some(r => pointInRoom([x, z], r.vertices)) ? x : next.x,
      z: plan.rooms.some(r => pointInRoom([x, z], r.vertices)) ? z : next.z,
      rotation: next.rotation + piece.rotation - legacyRotation,
    };
  });
  const desk = pieces.find(p => p.id === 'desk');
  const chair = plan.defaultFurniture.find(p => p.id === 'chair');
  if (desk && chair && !pieces.some(p => p.id === chair.id)) {
    const angle = desk.rotation * Math.PI / 180;
    const point: Point = [desk.x + 2.3 * Math.sin(angle), desk.z - 2.3 * Math.cos(angle)];
    pieces.push({ ...chair, ...(plan.rooms.some(r => pointInRoom(point, r.vertices)) ? { x: point[0], z: point[1], rotation: desk.rotation } : {}), hidden: desk.hidden });
  }
  return pieces;
}

function halfSize(piece: Placement) {
  const [w, d] = piece.dimensions ?? furnitureById.get(piece.catalogId)!.dimensions;
  const a = rotateAngle(piece.rotation) * Math.PI / 180;
  return [(Math.abs(w * Math.cos(a)) + Math.abs(d * Math.sin(a))) / 24, (Math.abs(w * Math.sin(a)) + Math.abs(d * Math.cos(a))) / 24];
}

function roomBounds(room: Room) {
  const xs = room.vertices.map(([x]) => x), zs = room.vertices.map(([, z]) => z);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

function fitsRoom(room: Room, piece: Placement) {
  const [w, d] = halfSize(piece);
  return [-1, 1].every(i => [-1, 1].every(j => pointInRoom([piece.x + i * (w + .15), piece.z + j * (d + .15)], room.vertices)));
}

function findSpot(room: Room, piece: Placement, others: Placement[], fixed: ReturnType<typeof fitObstacles>) {
  const { minX, maxX, minZ, maxZ } = roomBounds(room);
  const obstacles = others.filter(p => !p.hidden).map(p => ({ p, half: halfSize(p) }));
  for (const rotation of [piece.rotation, piece.rotation + 90]) {
    const [w, d] = halfSize({ ...piece, rotation });
    const edge = .32;
    const stepX = Math.max(.5, (maxX - minX) / 80), stepZ = Math.max(.5, (maxZ - minZ) / 80);
    for (let z = maxZ - d - edge; z >= minZ + d + edge; z -= stepZ) {
      for (let x = minX + w + edge; x <= maxX - w - edge; x += stepX) {
        const candidate = { ...piece, x, z, rotation };
        if (!fitsRoom(room, candidate) || fitWarnings([candidate], fixed).size) continue;
        if (obstacles.some(({ p, half }) => Math.abs(p.x - x) < w + half[0] + .24 && Math.abs(p.z - z) < d + half[1] + .24)) continue;
        return { x, z, rotation };
      }
    }
  }
}

function footprint(piece: Placement) {
  return (piece.dimensions ?? furnitureById.get(piece.catalogId)!.dimensions).slice(0, 2).map(inches => inches / 12);
}

function placeGroup(room: Room, group: Placement[], existing: Placement[], fixed: ReturnType<typeof fitObstacles>, offsets: (sizes: number[][]) => [number, number, number][]) {
  const { minX, maxX, minZ, maxZ } = roomBounds(room);
  const sizes = group.map(footprint);
  const positions = offsets(sizes);
  const edge = .38;
  for (const rotation of [0, 90, 270, 180]) {
    const a = rotation * Math.PI / 180;
    const cos = Math.round(Math.cos(a)), sin = Math.round(Math.sin(a));
    const [halfW, halfD] = halfSize({ ...group[0], rotation });
    const wallX = sin < 0 ? minX + halfW + edge : sin > 0 ? maxX - halfW - edge : (minX + maxX) / 2;
    const wallZ = cos < 0 ? minZ + halfD + edge : cos > 0 ? maxZ - halfD - edge : (minZ + maxZ) / 2;
    const span = sin ? maxZ - minZ : maxX - minX;
    for (let i = 0; i <= Math.min(80, Math.floor(span / .5)); i++) {
      const shift = Math.ceil(i / 2) * .5 * (i % 2 ? -1 : 1);
      const candidates = group.map((piece, index) => {
        const [side, front, angle] = positions[index];
        return { ...piece, x: wallX + cos * (shift + side) + sin * front, z: wallZ + sin * (shift + side) - cos * front, rotation: rotateAngle(rotation + angle) };
      });
      if (!candidates.every(piece => fitsRoom(room, piece))) continue;
      const warnings = fitWarnings([...existing, ...candidates], fixed);
      if (candidates.every(piece => !warnings.has(piece.id))) return candidates;
    }
  }
}

export function addFurnitureSet(plan: ApartmentPlan, existing: Placement[], templates = avalonDogpatch.defaultFurniture) {
  const pieces = [...existing];
  const needed = avalonDogpatch.defaultFurniture.filter(template => !existing.some(p => p.catalogId === template.catalogId));
  const pending = new Map(needed.map(template => {
    const source = templates.find(p => p.catalogId === template.catalogId && p.id === template.catalogId) ??
      templates.find(p => p.catalogId === template.catalogId) ?? template;
    return [template.catalogId, { ...template, id: existing.some(p => p.id === template.id) ? globalThis.crypto.randomUUID() : template.id, dimensions: source.dimensions }];
  }));
  const fixed = fitObstacles(plan);
  const living = roomForPreset(plan, 'living'), bedroom = roomForPreset(plan, 'bedroom');
  function group(room: Room | undefined, ids: string[], offsets: Parameters<typeof placeGroup>[4]) {
    const items = ids.map(id => pending.get(id));
    if (!room || !items.every(item => item !== undefined)) return;
    const placed = placeGroup(room, items, pieces, fixed, offsets);
    if (!placed) return;
    pieces.push(...placed);
    ids.forEach(id => pending.delete(id));
  }
  group(living, ['loveseat', 'coffee-table', 'tv'], ([[, sofaDepth], [, tableDepth], [, tvDepth]]) => [
    [0, 0, 0], [0, sofaDepth / 2 + 1.5 + tableDepth / 2, 0],
    [0, sofaDepth / 2 + 1.5 + tableDepth + 2.5 + tvDepth / 2, 180],
  ]);
  group(bedroom, ['bed', 'nightstand-1', 'nightstand-2'], ([[bedWidth, bedDepth], [leftWidth, leftDepth], [rightWidth, rightDepth]]) => [
    [0, 0, 0], [-(bedWidth + leftWidth) / 2 - .27, (leftDepth - bedDepth) / 2, 0],
    [(bedWidth + rightWidth) / 2 + .27, (rightDepth - bedDepth) / 2, 0],
  ]);
  group(living, ['desk', 'chair'], ([[, deskDepth], [, chairDepth]]) => [
    [0, 0, 0], [0, (deskDepth + chairDepth) / 2 + .18, 0],
  ]);
  group(bedroom, ['dresser', 'tall-dresser'], ([[width, depth], [tallWidth, tallDepth]]) => [
    [0, 0, 0], [(width + tallWidth) / 2 + .27, (tallDepth - depth) / 2, 0],
  ]);
  let needsFit = 0;
  for (const piece of pending.values()) {
    const item = furnitureById.get(piece.catalogId)!;
    const preferred = item.group === 'Living' ? living : item.group === 'Bedroom' ? bedroom :
      plan.rooms.find(r => /\b(entry|foyer)\b/i.test(r.label));
    const rooms = preferred ? [preferred, ...plan.rooms.filter(r => r !== preferred)] : plan.rooms;
    let spot;
    for (const room of rooms) {
      spot = findSpot(room, piece, pieces, fixed);
      if (spot) break;
    }
    if (!spot) {
      const room = rooms[0];
      const [x, z] = room.labelAt ?? room.vertices.reduce<Point>((out, [a, b]) => [out[0] + a / room.vertices.length, out[1] + b / room.vertices.length], [0, 0]);
      spot = { x, z, rotation: piece.rotation };
      needsFit++;
    }
    pieces.push({ ...piece, ...spot });
  }
  return { pieces, needsFit, added: needed.length };
}
