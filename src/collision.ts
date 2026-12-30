import { furnitureById } from './data/furniture.ts';
import type { ApartmentPlan, Placement, Point } from './types/apartment.ts';

interface Box2D {
  center: Point;
  axes: [Point, Point];
  half: Point;
}

const dot = ([x, z]: Point, [a, b]: Point) => x * a + z * b;

export function intersects(a: Box2D, b: Box2D, allowance = 0) {
  const delta: Point = [a.center[0] - b.center[0], a.center[1] - b.center[1]];
  const radius = (box: Box2D, axis: Point) => box.half[0] * Math.abs(dot(box.axes[0], axis)) + box.half[1] * Math.abs(dot(box.axes[1], axis));
  return [...a.axes, ...b.axes].every(axis => radius(a, axis) + radius(b, axis) - Math.abs(dot(delta, axis)) > allowance);
}

function furnitureBox(piece: Placement): Box2D {
  const [width, depth] = piece.dimensions ?? furnitureById.get(piece.catalogId)!.dimensions;
  const angle = piece.rotation * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  return { center: [piece.x, piece.z], axes: [[c, s], [-s, c]], half: [width / 24, depth / 24] };
}

export function wallBoxes(plan: ApartmentPlan): Box2D[] {
  return plan.walls.flatMap(wall => {
    const dx = wall.end[0] - wall.start[0], dz = wall.end[1] - wall.start[1];
    const length = Math.hypot(dx, dz);
    if (!length) return [];
    const axis: Point = [dx / length, dz / length];
    const sections: Box2D[] = [];
    const add = (from: number, to: number) => {
      if (to <= from) return;
      const mid = (from + to) / 2;
      sections.push({
        center: [wall.start[0] + mid * axis[0], wall.start[1] + mid * axis[1]],
        axes: [axis, [-axis[1], axis[0]]], half: [(to - from) / 2, wall.thickness / 2],
      });
    };
    let cursor = 0;
    const doors = (wall.openings ?? []).filter(o => o.type !== 'window' && o.bottom === 0).sort((a, b) => a.offset - b.offset);
    for (const opening of doors) {
      add(cursor, opening.offset);
      cursor = Math.max(cursor, opening.offset + opening.width);
    }
    add(cursor, length);
    return sections;
  });
}

export function fitWarnings(placements: Placement[], walls: Box2D[]) {
  const warnings = new Map<string, string[]>();
  const items = placements.filter(p => !p.hidden && furnitureById.has(p.catalogId)).map(p => ({ piece: p, bounds: furnitureBox(p) }));
  function add(id: string, warning: string) {
    const messages = warnings.get(id) ?? [];
    if (!messages.includes(warning)) warnings.set(id, [...messages, warning]);
  }
  for (const [i, a] of items.entries()) {
    if (walls.some(wall => intersects(a.bounds, wall, .5 / 12))) add(a.piece.id, 'Crosses wall');
    for (let j = 0; j < i; j++) {
      const b = items[j];
      if (intersects(a.bounds, b.bounds, 1 / 12)) {
        add(a.piece.id, 'Overlaps ' + furnitureById.get(b.piece.catalogId)!.shortName);
        add(b.piece.id, 'Overlaps ' + furnitureById.get(a.piece.catalogId)!.shortName);
      }
    }
  }
  return warnings;
}
