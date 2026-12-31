import * as T from 'three';
import type { ApartmentPlan, FloorMaterial, Opening, Point, Wall } from './types/apartment';
import { box, fixtureMesh } from './models';

export function planBounds(plan: ApartmentPlan) {
  const points = plan.rooms.flatMap(room => room.vertices);
  const minX = Math.min(...points.map(p => p[0])), maxX = Math.max(...points.map(p => p[0]));
  const minZ = Math.min(...points.map(p => p[1])), maxZ = Math.max(...points.map(p => p[1]));
  return { minX, maxX, minZ, maxZ, width: maxX - minX, depth: maxZ - minZ, center: [(minX + maxX) / 2, (minZ + maxZ) / 2] as Point };
}

function floorTexture(kind: FloorMaterial) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const size = canvas.width;
  const grain = (i: number) => (Math.sin(i * 21.937) * 49121.868) % 1;
  if (kind === 'wood') {
    ctx.fillStyle = '#cbb99e'; ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 8; row++) {
      for (let p = -1; p < 3; p++) {
        const index = row * 7 + p;
        const shade = 201 + Math.round(grain(index) * 12);
        const offset = (row % 3) * 61 + p * 192;
        ctx.fillStyle = `rgb(${shade},${shade - 18},${shade - 41})`;
        ctx.fillRect(row * 48, offset, 48, 192);
        ctx.strokeStyle = 'rgba(75,52,28,.17)';
        ctx.strokeRect(row * 48 + .5, offset + .5, 48, 192);
        for (let j = 0; j < 12; j++) {
          ctx.fillStyle = j % 2 ? 'rgba(255,255,248,.10)' : 'rgba(91,61,38,.075)';
          const dx = (j * 13) % 47, dy = (j * 29 + row * 7) % 132;
          ctx.fillRect(row * 48 + dx, offset + dy, 1, 16 + (j * 13) % 35);
        }
      }
    }
  } else {
    ctx.fillStyle = kind === 'tile' ? '#d9d7cc' : '#b9bbb4';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = kind === 'tile' ? 'rgba(91,94,86,.19)' : 'rgba(82,87,79,.11)';
    const step = kind === 'tile' ? 64 : 128;
    for (let a = 0; a < size; a += step) for (let b = 0; b < size; b += step) ctx.strokeRect(a + 1, b + 1, step, step);
    for (let i = 0; i < 2100; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff16' : '#30333011';
      ctx.fillRect(Math.abs(grain(i) * size), Math.abs(grain(i + 71) * size), 2, 2);
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function floorShape(vertices: Point[]) {
  const shape = new T.Shape();
  vertices.forEach(([x, z], i) => i ? shape.lineTo(x, z) : shape.moveTo(x, z));
  shape.closePath();
  return shape;
}

type Section = { from: number; to: number; bottom: number; top: number };
function wallSections(wall: Wall) {
  const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
  const sections: Section[] = [];
  const add = (from: number, to: number, bottom: number, top: number) => {
    if (to > from && top > bottom) sections.push({ from, to, bottom, top });
  };
  let cursor = 0;
  for (const o of [...(wall.openings ?? [])].sort((a, b) => a.offset - b.offset)) {
    const right = o.offset + o.width;
    add(cursor, o.offset, 0, wall.height);
    add(o.offset, right, 0, o.bottom);
    add(o.offset, right, o.bottom + o.height, wall.height);
    cursor = right;
  }
  add(cursor, length, 0, wall.height);
  return sections;
}

function wallOpening(parent: T.Group, opening: Opening, thickness: number, limit: number, glass: T.Material) {
  const { bottom, height, offset, width, type } = opening;
  const center = offset + width / 2;
  if (type !== 'window') {
    const sign = opening.hinge === 'end' ? -1 : 1;
    const side = opening.swing === 'right' ? 1 : -1;
    const hinge = new T.Group();
    hinge.position.x = offset + (sign === -1 ? width : 0);
    parent.add(hinge);
    if (limit <= 1) {
      box(parent, width, .025, thickness, center, .0125, 0, '#c2ae93');
      box(hinge, .075, .045, width, 0, .04, side * width / 2, '#52655a');
      const arc = Array.from({ length: 25 }, (_, i) => {
        const angle = i / 24 * Math.PI / 2;
        return new T.Vector3(sign * width * Math.cos(angle), .055, side * width * Math.sin(angle));
      });
      const ink = new T.LineBasicMaterial({ color: '#657369' });
      hinge.add(new T.Line(new T.BufferGeometry().setFromPoints(arc), ink));
    } else {
      const leaf = new T.Group();
      leaf.rotation.y = -side * sign * Math.PI / 2;
      hinge.add(leaf);
      const size = Math.min(limit, height) - .045;
      const mid = sign * width / 2;
      if (type === 'balcony-door') {
        const frame = '#82958c';
        box(leaf, width, .072, .09, mid, .055, 0, frame);
        box(leaf, width, .072, .09, mid, size - .035, 0, frame);
        for (const x of [sign * .035, sign * (width - .035)]) box(leaf, .071, size, .09, x, size / 2, 0, frame);
        box(leaf, width - .14, size - .14, .035, mid, size / 2, 0, glass).castShadow = false;
      } else {
        box(leaf, width - .035, size, .085, mid, size / 2 + .025, 0, '#d0c4b2');
        if (size > 2.85) box(leaf, .14, .092, .18, sign * (width - .32), 2.77, 0, '#858577', .02);
      }
    }
    return;
  }
  const finish = '#82958c';
  if (limit <= bottom + .1) {
    box(parent, width, .07, thickness * 1.06, center, limit + .05, 0, limit < .3 ? '#425f62' : finish);
    if (limit < .3) box(parent, width - .12, .02, thickness * .54, center, limit + .09, 0, '#bbd8d3');
    return;
  }
  const top = Math.min(bottom + height, limit);
  const h = top - bottom;
  box(parent, width, .074, thickness * 1.12, center, bottom + .035, 0, finish);
  box(parent, width, .074, thickness, center, top - .037, 0, finish);
  const panes = opening.panes ?? 2;
  for (const x of Array.from({ length: panes + 1 }, (_, i) => offset + .036 + (width - .072) * i / panes)) {
    box(parent, .072, h, thickness * .82, x, bottom + h / 2, 0, finish);
  }
  if (h > .16) {
    const pane = box(parent, width - .10, h - .10, .032, center, bottom + h / 2, 0, glass);
    pane.castShadow = false;
  }
}

export function apartmentMesh(plan: ApartmentPlan) {
  const root = new T.Group();
  const cutaway = new T.Group(), complete = new T.Group(), flat = new T.Group();
  root.add(cutaway, complete, flat);
  const owned: T.Material[] = [];
  const floors = new Map<FloorMaterial, T.MeshStandardMaterial>();
  for (const room of plan.rooms) {
    let mat = floors.get(room.material);
    if (!mat) {
      mat = new T.MeshStandardMaterial({ map: floorTexture(room.material), roughness: .92 });
      floors.set(room.material, mat); owned.push(mat);
    }
    const geo = new T.ShapeGeometry(floorShape(room.vertices));
    geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
    const floor = new T.Mesh(geo, mat);
    floor.receiveShadow = true;
    root.add(floor);
    const slab = new T.Mesh(new T.ExtrudeGeometry(floorShape(room.vertices), { depth: .27, bevelEnabled: false }), new T.MeshStandardMaterial({ color: '#a99d89' }));
    owned.push(slab.material);
    slab.rotation.x = -Math.PI / 2;
    slab.position.y = -.275;
    root.add(slab);
  }

  const glass = new T.MeshStandardMaterial({ color: '#a4c4bd', transparent: true, opacity: .36, roughness: .26, depthWrite: false });
  owned.push(glass);
  for (const wall of plan.walls) {
    const sections = wallSections(wall);
    const dx = wall.end[0] - wall.start[0], dz = wall.end[1] - wall.start[1];
    for (const [parent, maxHeight, paint] of [
      [cutaway, wall.height <= 3.5 ? wall.height : 2.12, '#eae4d7'], [complete, wall.height, '#eae4d7'], [flat, .24, '#69786d'],
    ] as const) {
      const group = new T.Group();
      group.position.set(wall.start[0], 0, -wall.start[1]);
      group.rotation.y = Math.atan2(dz, dx);
      parent.add(group);
      for (const { from, to, bottom, top } of sections) {
        const end = Math.min(top, maxHeight);
        if (end <= bottom) continue;
        box(group, to - from + .01, end - bottom, wall.thickness, (from + to) / 2, (bottom + end) / 2, 0, paint);
        if (parent === cutaway) box(group, to - from + .015, .055, wall.thickness + .04, (from + to) / 2, end - .026, 0, '#a7ac9d');
      }
      for (const opening of wall.openings ?? []) wallOpening(group, opening, wall.thickness, maxHeight, glass);
    }
  }
  for (const f of plan.fixtures) root.add(fixtureMesh(f));

  return {
    root, cutaway, complete, flat,
    dispose: () => {
      disposeMeshes(root);
      for (const mat of floors.values()) mat.map?.dispose();
      for (const mat of owned) mat.dispose();
    },
  };
}

export function disposeMeshes(group: T.Object3D) {
  group.traverse(object => {
    if (object instanceof T.Mesh || object instanceof T.Line) object.geometry.dispose();
    if (object instanceof T.Line) object.material.dispose();
  });
}
