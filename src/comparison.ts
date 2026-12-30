import { avalonDogpatch } from './data/apartments/avalon-dogpatch.ts';
import { furnitureById } from './data/furniture.ts';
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

function findSpot(room: Room, piece: Placement, others: Placement[]) {
  const xs = room.vertices.map(([x]) => x), zs = room.vertices.map(([, z]) => z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const obstacles = others.filter(p => !p.hidden).map(p => ({ p, half: halfSize(p) }));
  for (const rotation of [piece.rotation, piece.rotation + 90]) {
    const [w, d] = halfSize({ ...piece, rotation });
    const edge = .32;
    const stepX = Math.max(.5, (maxX - minX) / 80), stepZ = Math.max(.5, (maxZ - minZ) / 80);
    for (let z = maxZ - d - edge; z >= minZ + d + edge; z -= stepZ) {
      for (let x = minX + w + edge; x <= maxX - w - edge; x += stepX) {
        if (![-1, 1].every(i => [-1, 1].every(j => pointInRoom([x + i * (w + .15), z + j * (d + .15)], room.vertices)))) continue;
        if (obstacles.some(({ p, half }) => Math.abs(p.x - x) < w + half[0] + .24 && Math.abs(p.z - z) < d + half[1] + .24)) continue;
        return { x, z, rotation };
      }
    }
  }
}

export function addFurnitureSet(plan: ApartmentPlan, existing: Placement[], templates = avalonDogpatch.defaultFurniture) {
  const pieces = [...existing];
  const needed = avalonDogpatch.defaultFurniture.filter(template => !existing.some(p => p.catalogId === template.catalogId));
  let needsFit = 0;
  for (const template of needed) {
    const item = furnitureById.get(template.catalogId)!;
    const source = templates.find(p => p.catalogId === item.id && p.id === item.id) ?? templates.find(p => p.catalogId === item.id) ?? template;
    const piece: Placement = { ...template, id: pieces.some(p => p.id === template.id) ? globalThis.crypto.randomUUID() : template.id, dimensions: source.dimensions };
    const preferred = item.group === 'Living' ? roomForPreset(plan, 'living') : item.group === 'Bedroom' ? roomForPreset(plan, 'bedroom') :
      plan.rooms.find(r => /\b(entry|foyer)\b/i.test(r.label));
    const rooms = preferred ? [preferred, ...plan.rooms.filter(r => r !== preferred)] : plan.rooms;
    let spot;
    for (const room of rooms) {
      spot = findSpot(room, piece, pieces);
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
