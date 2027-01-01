import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApartment, fileSlug, parseApartment, pointInRoom, readStored, roomForPreset, rotateAngle, snapCoordinate, validPlacements } from '../src/layout.ts';
import { avalonDogpatch } from '../src/data/apartments/avalon-dogpatch.ts';
import { avalonDogpatch00a209 } from '../src/data/apartments/avalon-dogpatch-00a-209.ts';
import { furnitureById } from '../src/data/furniture.ts';
import { oneBedroomTemplate } from '../src/data/room-templates.ts';
import { addFurnitureSet, restoreLayout } from '../src/comparison.ts';
import { fitObstacles, fitWarnings } from '../src/collision.ts';
import { resetSavedLayout, undoSavedLayoutReset } from '../src/layout-reset.ts';
import { labelFits, placeLabel, planScale } from '../src/scene-overlay.ts';
import type { Point } from '../src/types/apartment.ts';

test('Avalon plan round-trips and includes all requested pieces', () => {
  assert.deepEqual(parseApartment(JSON.stringify(avalonDogpatch)), avalonDogpatch);
  assert.equal(avalonDogpatch.sqft, 784);
  const visible = avalonDogpatch.defaultFurniture.filter(p => !p.hidden);
  assert.equal(visible.length, 13);
  for (const piece of visible) assert.ok(avalonDogpatch.rooms.some(room => pointInRoom([piece.x, piece.z], room.vertices)), piece.id);
  const [tv, sofa] = ['tv', 'loveseat'].map(id => visible.find(p => p.catalogId === id)!);
  assert.ok(tv.x > sofa.x);
  assert.equal(tv.z, sofa.z);
  assert.equal(rotateAngle(tv.rotation - sofa.rotation), 180);
  assert.deepEqual(furnitureById.get(tv.catalogId)?.dimensions, [49, 24, 60]);
});

test('Avalon west windows form two pairs and the balcony has a solid half wall', () => {
  const west = avalonDogpatch.walls.find(w => w.start[0] === 0 && w.start[1] === 0 && w.end[0] === 0)!;
  const windows = west.openings!.filter(o => o.type === 'window');
  assert.equal(windows.length, 4);
  const gap = (index: number) => windows[index + 1].offset - (windows[index].offset + windows[index].width);
  assert.ok(gap(1) > Math.max(gap(0), gap(2)));
  assert.ok(avalonDogpatch.walls.some(w => w.height === 3.5 && w.start[1] === w.end[1] && !w.openings?.length));
  assert.ok(avalonDogpatch.fixtures.some(f => f.type === 'linen-cabinet'));
  assert.throws(() => parseApartment(JSON.stringify({ ...avalonDogpatch, fixtures: [{ ...avalonDogpatch.fixtures[0], type: 'invalid' }] })), /supported type/);
});

test('fixtures warn by name, including the kitchen island and rotated bathroom cabinet', () => {
  const fixed = fitObstacles(avalonDogpatch);
  const table = { id: 'coffee-table', catalogId: 'coffee-table', x: 5, z: 8, rotation: 90 };
  assert.deepEqual(fitWarnings([table], fixed).get(table.id), ['Overlaps Kitchen island']);
  assert.equal(fitWarnings([{ ...table, hidden: true }], fixed).size, 0);
  const cabinet = avalonDogpatch.fixtures.find(f => f.type === 'linen-cabinet')!;
  assert.ok(fitWarnings([{ ...table, x: cabinet.at[0], z: cabinet.at[1] }], fixed).get(table.id)?.includes('Overlaps Linen cabinet'));
  const rotated = fitObstacles({ ...avalonDogpatch, walls: [], fixtures: [{ type: 'vanity', at: [0, 0], width: 5, depth: 1, rotation: 90 }] });
  assert.deepEqual(fitWarnings([{ ...table, x: 0, z: 2.4 }], rotated).get(table.id), ['Overlaps Vanity']);
  assert.equal(fitWarnings([{ ...table, x: 2.4, z: 0 }], rotated).size, 0);
});

test('a chair can tuck into the front of the desk but not behind or across it', () => {
  const fixed = fitObstacles(avalonDogpatch);
  const furniture = avalonDogpatch.defaultFurniture;
  const chair = furniture.find(p => p.catalogId === 'chair')!;
  const desk = furniture.find(p => p.catalogId === 'desk')!;
  const tucked = { ...chair, x: 6, z: 35 };
  assert.equal(fitWarnings(furniture.map(p => p === chair ? tucked : p), fixed).size, 0);
  for (const invalid of [{ ...chair, z: desk.z }, { ...chair, z: desk.z + 1.8 }, { ...tucked, x: desk.x + 2 }]) {
    assert.deepEqual(fitWarnings([desk, invalid], []).get(chair.id), ['Overlaps Desk & monitors']);
  }
  assert.deepEqual(fitWarnings([desk, { ...tucked, catalogId: 'coffee-table' }], []).get(chair.id), ['Overlaps Desk & monitors']);
  assert.equal(fitWarnings([{ ...desk, x: 0, z: 0, rotation: 90 }, { ...chair, x: 1.8, z: 0, rotation: 90 }], []).size, 0);
});

test('undo reset restores the exact last save separately from unsaved edits', () => {
  const key = 'layout';
  const table = avalonDogpatch.defaultFurniture.find(p => p.id === 'coffee-table')!;
  const raw = JSON.stringify({ version: 2, pieces: [{ ...table, rotation: 0 }] }, null, 2);
  const entries = new Map([[key, raw]]);
  const storage = { getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
    removeItem: (key: string) => { entries.delete(key); } };
  const edits = { apartmentId: avalonDogpatch.id, pieces: [{ ...table, rotation: 15 }] };
  const snapshot = resetSavedLayout(storage, key, edits);
  assert.equal(storage.getItem(key), null);
  undoSavedLayoutReset(storage, key, snapshot);
  assert.equal(snapshot.pieces[0].rotation, 15);
  assert.equal(storage.getItem(key), raw);
  assert.equal(restoreLayout(avalonDogpatch, storage.getItem(key)!)[0].rotation, 0);

  storage.removeItem(key);
  undoSavedLayoutReset(storage, key, resetSavedLayout(storage, key, edits));
  assert.equal(storage.getItem(key), null);
  assert.throws(() => resetSavedLayout({ ...storage, getItem: () => { throw new Error('Unavailable'); } }, key, edits), /Unavailable/);
  storage.setItem(key, raw);
  undoSavedLayoutReset(storage, key, edits);
  assert.equal(storage.getItem(key), raw);
});

test('projected labels must fit the canvas and leave a gap from higher-priority pills', () => {
  const label = { left: 5, top: 5, right: 30, bottom: 25 };
  assert.equal(labelFits(label, [], 100, 100), true);
  assert.equal(labelFits(label, [{ left: 32, top: 5, right: 57, bottom: 25 }], 100, 100), false);
  assert.equal(labelFits({ ...label, left: -3 }, [], 100, 100), false);
  assert.equal(labelFits(label, [{ left: 33, top: 5, right: 58, bottom: 25 }], 100, 100), true);
});

test('2D labels stay anchored to the bedroom and balcony or are culled, never swapped', () => {
  const [bedroom, balcony, living] = ['bedroom', 'balcony', 'living'].map(id => avalonDogpatch.rooms.find(r => r.id === id)!);
  const project = ([x, z]: Point) => [420 + (x - 11.585) * 4.45, 108 + (20.75 - z) * 4.45];
  const bedroomEdge = project(bedroom.vertices[2])[1];
  const [bx, by] = project(bedroom.labelAt!);
  const [ax, ay] = project(balcony.labelAt!);
  const [lx, ly] = project(living.labelAt!);
  const main = placeLabel(lx, ly, { width: 82, height: 26 }, [], 844, 216, false);
  const bed = placeLabel(bx, by, { width: 52, height: 26 }, [main!.rect], 844, 216, false);
  const deck = placeLabel(ax, ay, { width: 44, height: 15 }, [bed!.rect], 844, 216, false);
  assert.equal(bed!.centerY, by);
  assert.equal(deck!.centerY, ay);
  assert.ok(deck!.centerY < bed!.centerY && deck!.rect.bottom < bedroomEdge && bed!.rect.top > bedroomEdge);
  assert.equal(placeLabel(ax, ay, { width: 44, height: 40 }, [bed!.rect], 844, 216, false), undefined);
  assert.equal(placeLabel(bx, by, { width: 50, height: 26 }, [bed!.rect], 844, 216, false), undefined);
});

test('plan scale selects a round distance and stays calibrated through zoom', () => {
  assert.deepEqual(planScale(8), { feet: 10, pixels: 80 });
  assert.deepEqual(planScale(12.5), { feet: 5, pixels: 62.5 });
  assert.equal(planScale(0), undefined);
  assert.equal(planScale(NaN), undefined);
});

const area = (v: Point[]) => Math.abs(v.reduce((sum, [x, z], i) => {
  const [a, b] = v[(i + 1) % v.length];
  return sum + x * b - z * a;
}, 0)) / 2;

test('Avalon interior area, bedroom envelope, and access match the reference', () => {
  const interior = avalonDogpatch.rooms.filter(r => r.id !== 'balcony').reduce((sum, r) => sum + area(r.vertices), 0);
  assert.ok(interior >= 760 && interior <= 805, `Interior is ${interior.toFixed(1)} sq ft`);
  const bedroom = roomForPreset(avalonDogpatch, 'bedroom')!;
  assert.equal(bedroom.id, 'bedroom');
  assert.equal(bedroom.vertices.length, 4);
  assert.ok(Math.abs(area(bedroom.vertices) - 11.5 * 10.67) < .01);
  const hall = avalonDogpatch.rooms.find(r => r.id === 'hall')!;
  const [lower, upper] = [hall.vertices[0], hall.vertices[2]];
  const doors = avalonDogpatch.walls.filter(w => w.openings?.some(o => o.type === 'door'));
  assert.ok(doors.some(w => w.start[1] === upper[1] && w.end[1] === upper[1]));
  assert.ok(doors.some(w => w.start[0] === upper[0] && w.end[0] === upper[0] &&
    w.openings!.every(o => w.start[1] + o.offset > lower[1])));
  assert.equal(avalonDogpatch.walls.flatMap(w => w.openings ?? []).filter(o => o.type === 'window').length, 7);
  assert.deepEqual([...fitWarnings(avalonDogpatch.defaultFurniture, fitObstacles(avalonDogpatch))], []);
});

test('Avalon #00A-209 matches the advertised area and fits the full furniture set', () => {
  const plan = avalonDogpatch00a209;
  const interior = plan.rooms.reduce((sum, room) => sum + area(room.vertices), 0);
  assert.ok(interior >= 650 && interior <= 685, `Interior is ${interior.toFixed(1)} sq ft`);
  assert.ok(Math.abs(area(roomForPreset(plan, 'bedroom')!.vertices) - (10 + 2 / 12) * (11 + 7 / 12)) < .01);
  assert.ok(Math.abs(area(roomForPreset(plan, 'living')!.vertices) - (10 + 11 / 12) * 15.75) < .01);
  const visible = plan.defaultFurniture.filter(piece => !piece.hidden).map(piece => piece.catalogId);
  assert.deepEqual(visible.sort(), avalonDogpatch.defaultFurniture.map(piece => piece.catalogId).sort());
  assert.equal(visible.length, 13);
  assert.deepEqual([...fitWarnings(plan.defaultFurniture, fitObstacles(plan))], []);
});

test('fit warnings measure rotated dimensions against furniture and wall solids, not doorways', () => {
  const base = { id: 'chair', catalogId: 'chair', x: 0, z: 0, rotation: 0 };
  assert.deepEqual([...fitWarnings([], [])], []);
  assert.deepEqual([...fitWarnings([base, { ...base, id: 'b', x: 1.98 }], [])], []);
  assert.deepEqual(fitWarnings([base, { ...base, id: 'b', x: 2.06, rotation: 45 }], []).get('chair'), ['Overlaps Computer chair']);
  assert.equal(fitWarnings([base, { ...base, id: 'b', hidden: true }], []).size, 0);
  const plan = {
    ...avalonDogpatch,
    fixtures: [],
    walls: [{ start: [-5, 0] as Point, end: [5, 0] as Point, thickness: .27, height: 9,
      openings: [{ type: 'door' as const, offset: 3.5, width: 3, bottom: 0, height: 7 }] }],
  };
  const walls = fitObstacles(plan);
  assert.equal(fitWarnings([base], walls).size, 0);
  assert.deepEqual(fitWarnings([{ ...base, x: 2.5 }], walls).get('chair'), ['Crosses wall']);
  assert.deepEqual(fitWarnings([{ ...base, dimensions: [48, 24, 38] }], walls).get('chair'), ['Crosses wall']);
});

test('Avalon furniture footprints do not overlap', () => {
  const footprints = avalonDogpatch.defaultFurniture.map(piece => {
    const [w,d] = furnitureById.get(piece.catalogId)!.dimensions;
    const [x,z] = rotateAngle(piece.rotation) % 180 === 90 ? [d / 24, w / 24] : [w / 24, d / 24];
    return { id: piece.id, left: piece.x - x, right: piece.x + x, bottom: piece.z - z, top: piece.z + z };
  });
  for (let i = 0; i < footprints.length; i++) for (const b of footprints.slice(0, i)) {
    const a = footprints[i];
    assert.ok(a.right <= b.left || a.left >= b.right || a.top <= b.bottom || a.bottom >= b.top, a.id + ' overlaps ' + b.id);
  }
});

test('builder places adjoining rooms, creates a shared doorway, and starts empty', () => {
  const plan = buildApartment(' Test ', 0, [
    { label: 'Living room', width: 12, depth: 10, material: 'wood' },
    { label: 'Bathroom', width: 6, depth: 8, material: 'tile' },
  ], 'test');
  assert.equal(plan.name, 'Test');
  assert.equal(plan.sqft, 168);
  assert.equal(plan.baths, 1);
  assert.deepEqual(plan.defaultFurniture, []);
  assert.ok(pointInRoom([15, 5], plan.rooms[1].vertices));
  assert.ok(!pointInRoom([15, 9], plan.rooms[1].vertices));
  assert.equal(plan.walls.filter(w => w.openings?.length).length, 1);
  assert.deepEqual(parseApartment(JSON.stringify(plan)), plan);
  assert.throws(() => buildApartment('Empty', 0, [], 'empty'), /every room/);
});

test('import rejects malformed, empty, or incompatible plans', () => {
  const invalid = (patch: object) => JSON.stringify({ ...avalonDogpatch, ...patch });
  assert.throws(() => parseApartment('{'), /valid JSON/);
  assert.throws(() => parseApartment(invalid({ rooms: [] })), /Invalid field: "rooms"/);
  assert.throws(() => parseApartment(invalid({ walls: [{ ...avalonDogpatch.walls[0], openings: [{ type: 'door', offset: 9, width: 30, bottom: 0, height: 7 }] }] })), /wall dimensions/);
  assert.throws(() => parseApartment(invalid({ defaultFurniture: [{ id: 'x', catalogId: 'unknown', x: 0, z: 0, rotation: 0 }] })), /furniture IDs/);
  assert.throws(() => parseApartment(invalid({ listingUrl: 'javascript:void(0)' })), /Invalid field: "listingUrl"/);
});

test('layout helpers round, rotate, and tolerate unavailable or empty storage', () => {
  assert.equal(snapCoordinate(2.74, true), 2.5);
  assert.equal(snapCoordinate(2.76, true), 3);
  assert.equal(snapCoordinate(2.763, false), 2.76);
  assert.equal(rotateAngle(-15), 345);
  assert.ok(validPlacements([]));
  assert.ok(!validPlacements([avalonDogpatch.defaultFurniture[0], avalonDogpatch.defaultFurniture[0]]));
  const parse = (value: string) => JSON.parse(value);
  assert.deepEqual(readStored({ getItem: () => '[]' }, 'x', parse, ['default']), []);
  assert.deepEqual(readStored({ getItem: () => null }, 'x', parse, ['default']), ['default']);
  assert.deepEqual(readStored({ getItem: () => '{' }, 'x', parse, ['default']), ['default']);
  assert.deepEqual(readStored({ getItem: () => { throw Error('unavailable'); } }, 'x', parse, ['default']), ['default']);
});

test('simplified room JSON accepts an L-shape, creates shared doors, and identifies bad fields', () => {
  const plan = parseApartment(JSON.stringify({ name: 'Corner Flat', rooms: [
    { name: 'Living room', width: 16, depth: 18, x: 0, z: 0, floor: 'wood' },
    { name: 'Bedroom', width: 12, depth: 13, x: 16, z: 5, floor: 'wood' },
    { name: 'Entry', width: 8, depth: 6, x: 0, z: -6, floor: 'tile' },
  ] }));
  assert.equal(fileSlug(plan.name), 'corner-flat');
  assert.equal(plan.sqft, 492);
  assert.equal(plan.walls.filter(w => w.openings?.some(o => o.type === 'door')).length, 2);
  assert.equal(roomForPreset(plan, 'bedroom')?.id, 'room-2');
  assert.equal(roomForPreset({ ...plan, rooms: plan.rooms.slice(0, 1) }, 'bedroom'), undefined);
  assert.throws(() => parseApartment('{"name":"Test"}'), /Missing required field: "rooms"/);
  assert.throws(() => parseApartment('{"name":"Test","rooms":[{"name":"Bedroom"}]}'), /Missing required field: "width" in Room 1/);
  assert.throws(() => buildApartment(plan.name, 0, [...plan.roomDrafts!, { ...plan.roomDrafts![0], label: 'Duplicate' }], plan.id), /overlaps/);
});

test('editable wall openings round-trip and invalid positions are reported', () => {
  const room = { label: 'Living room', width: 12, depth: 15, material: 'wood' as const, openings: [
    { side: 'South' as const, type: 'door' as const, offset: 1, width: 3 },
    { side: 'North' as const, type: 'window' as const, offset: 4, width: 5 },
  ] };
  const plan = buildApartment('Flat', 0, [room], 'flat');
  assert.deepEqual(parseApartment(JSON.stringify(plan)), plan);
  assert.equal(plan.walls.flatMap(w => w.openings ?? []).length, 2);
  assert.throws(() => buildApartment('Flat', 0, [{ ...room, width: 4 }], 'flat'), /extends beyond/);
});

test('furniture-set tools size, migrate, and populate all individual pieces without duplicates', () => {
  assert.deepEqual(furnitureById.get('chair')!.dimensions, [24, 24, 38]);
  assert.deepEqual(furnitureById.get('bed')!.dimensions, [62, 82, 24]);
  const cabinet = furnitureById.get('shoe-rack')!;
  assert.equal(cabinet.name, 'IKEA BRUSALI shoe cabinet');
  assert.equal(cabinet.shortName, 'BRUSALI shoe cabinet');
  assert.deepEqual(cabinet.dimensions, [24, 11.75, 51.1]);
  const existingCabinet = { id: 'shoe-rack', catalogId: 'shoe-rack', x: 7.5, z: 3, rotation: 90 };
  assert.deepEqual(restoreLayout(avalonDogpatch, JSON.stringify({ version: 2, pieces: [existingCabinet] })), [existingCabinet]);
  assert.deepEqual(furnitureById.get('tall-dresser')!.dimensions, [27.5, 15.75, 44.1]);
  const custom = buildApartment('Flat', 0, [{ label: 'Living room', width: 26, depth: 22, material: 'wood' }], 'flat');
  const desk = { id: 'desk', catalogId: 'desk', x: 5.65, z: 24.35, rotation: 0, dimensions: [61, 28, 30] as [number, number, number] };
  const migrated = restoreLayout(avalonDogpatch, JSON.stringify([desk]));
  assert.equal(migrated.find(p => p.id === 'desk')!.z, 36.8);
  assert.equal(migrated.find(p => p.id === 'chair')!.z, 34.5);
  const result = addFurnitureSet(custom, [], [desk]);
  assert.equal(result.added, 13);
  assert.equal(result.needsFit, 0);
  assert.deepEqual(result.pieces.find(p => p.id === 'desk')?.dimensions, [61, 28, 30]);
  assert.equal(addFurnitureSet(custom, result.pieces).added, 0);
  assert.deepEqual(restoreLayout(custom, JSON.stringify({ version: 2, pieces: result.pieces })), JSON.parse(JSON.stringify(result.pieces)));
  assert.ok(!validPlacements([{ ...desk, dimensions: [61, 0, 30] }]));
  assert.deepEqual(restoreLayout(custom, '[]'), []);
});

test('the 1BR builder template places all furniture in clear, usable groups', () => {
  const plan = buildApartment('Template flat', 0, oneBedroomTemplate, 'template');
  const { pieces, needsFit } = addFurnitureSet(plan, []);
  assert.equal(pieces.length, 13);
  assert.equal(needsFit, 0);
  assert.equal(fitWarnings(pieces, fitObstacles(plan)).size, 0);
  const piece = (name: string) => pieces.find(p => p.catalogId === name)!;
  const relative = (item: string, anchor: string) => {
    const a = piece(anchor), b = piece(item), r = a.rotation * Math.PI / 180;
    const dx = b.x - a.x, dz = b.z - a.z;
    return [(dx * Math.cos(r) + dz * Math.sin(r)), (dx * Math.sin(r) - dz * Math.cos(r))];
  };
  const [chairSide, chairFront] = relative('chair', 'desk');
  assert.ok(Math.abs(chairSide) < .01 && chairFront > 2);
  assert.equal(piece('chair').rotation, piece('desk').rotation);
  const [tableSide, tableFront] = relative('coffee-table', 'loveseat');
  const [tvSide, tvFront] = relative('tv', 'loveseat');
  assert.ok(Math.abs(tableSide) < .01 && Math.abs(tvSide) < .01 && tableFront > 3 && tvFront - tableFront > 4);
  assert.equal(rotateAngle(piece('tv').rotation - piece('loveseat').rotation), 180);
  const [left, leftFront] = relative('nightstand-1', 'bed');
  const [right, rightFront] = relative('nightstand-2', 'bed');
  assert.ok(left < -3 && right > 3 && leftFront < -2 && rightFront < -2);
  const dresser = piece('dresser'), tall = piece('tall-dresser');
  assert.equal(dresser.rotation, tall.rotation);
  assert.ok(Math.hypot(tall.x - dresser.x, tall.z - dresser.z) < 3);
});

test('tight rooms fall back without dropping pieces or moving existing furniture', () => {
  const plan = buildApartment('Tiny flat', 0, [{ label: 'Living room', width: 3, depth: 3, material: 'wood' }], 'tiny');
  const desk = { id: 'desk', catalogId: 'desk', x: 1, z: 1, rotation: 15 };
  const result = addFurnitureSet(plan, [desk]);
  assert.equal(result.added, 12);
  assert.equal(result.pieces[0], desk);
  assert.ok(result.needsFit > 0);
  assert.equal(addFurnitureSet(plan, result.pieces).added, 0);
});
