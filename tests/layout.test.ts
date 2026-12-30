import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApartment, parseApartment, pointInRoom, readStored, rotateAngle, snapCoordinate, validPlacements } from '../src/layout.ts';
import { avalonDogpatch } from '../src/data/apartments/avalon-dogpatch.ts';
import { furnitureById } from '../src/data/furniture.ts';

test('Avalon plan round-trips and includes all requested pieces', () => {
  assert.deepEqual(parseApartment(JSON.stringify(avalonDogpatch)), avalonDogpatch);
  assert.equal(avalonDogpatch.sqft, 784);
  const visible = avalonDogpatch.defaultFurniture.filter(p => !p.hidden);
  assert.equal(visible.length, 12);
  for (const piece of visible) assert.ok(avalonDogpatch.rooms.some(room => pointInRoom([piece.x, piece.z], room.vertices)), piece.id);
  const [tv, sofa] = ['tv', 'loveseat'].map(id => visible.find(p => p.catalogId === id)!);
  assert.ok(tv.x > sofa.x);
  assert.equal(tv.z, sofa.z);
  assert.equal(rotateAngle(tv.rotation - sofa.rotation), 180);
  assert.deepEqual(furnitureById.get(tv.catalogId)?.dimensions, [49, 24, 60]);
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
  assert.throws(() => parseApartment(invalid({ rooms: [] })), /at least one room/);
  assert.throws(() => parseApartment(invalid({ walls: [{ ...avalonDogpatch.walls[0], openings: [{ type: 'door', offset: 9, width: 30, bottom: 0, height: 7 }] }] })), /wall dimensions/);
  assert.throws(() => parseApartment(invalid({ defaultFurniture: [{ id: 'x', catalogId: 'unknown', x: 0, z: 0, rotation: 0 }] })), /furniture IDs/);
  assert.throws(() => parseApartment(invalid({ listingUrl: 'javascript:void(0)' })), /apartment details/);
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
