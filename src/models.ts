import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { FurnitureItem } from './data/furniture';
import type { Fixture } from './types/apartment';

const materials = new Map<string, T.MeshStandardMaterial>();
export const material = (color: string) => {
  let mat = materials.get(color);
  if (!mat) { mat = new T.MeshStandardMaterial({ color, roughness: .78 }); materials.set(color, mat); }
  return mat;
};

export function box(parent: T.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, color: string | T.Material, radius = 0) {
  const geo = radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new T.BoxGeometry(w, h, d);
  const m = new T.Mesh(geo, typeof color === 'string' ? material(color) : color);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function cylinder(parent: T.Object3D, top: number, bottom: number, height: number, x: number, y: number, z: number, color: string) {
  const m = new T.Mesh(new T.CylinderGeometry(top, bottom, height, 16), material(color));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

const metal = '#323536';
const oak = '#a67b57';
const linen = '#e9e7dc';
const white = '#f5f2e9';
const screen = '#24363b';

function legs(g: T.Group, w: number, d: number, h: number, color: string) {
  for (const x of [-w * .42, w * .42]) for (const z of [-d * .4, d * .4]) cylinder(g, .07, .042, h, x, h / 2, z, color);
}

export function furnitureMesh(item: FurnitureItem) {
  const g = new T.Group();
  const [w, d, h] = item.dimensions.map(i => i / 12);
  switch (item.model) {
    case 'loveseat':
      legs(g, w, d, .3, '#5f4637');
      box(g, w, .65, d, 0, .57, 0, '#ad8059', .16);
      box(g, w, h - .6, .54, 0, (h + .6) / 2, -.99, '#ba8e64', .15);
      for (const side of [-1, 1]) {
        box(g, .52, 1.35, d, side * (w / 2 - .26), 1.23, 0, '#c49a6c', .16);
        box(g, w / 2 - .57, .35, 2.05, side * (w - 1) / 4, 1.05, .27, '#d3ac83', .13);
        box(g, w / 2 - .59, 1.22, .35, side * (w - 1) / 4, 1.78, -.67, '#cda178', .15).rotation.x = -.13;
        box(g, .73, .73, .24, side * 1.63, 1.54, -.34, side < 0 ? '#e4d8bb' : '#817c60', .105).rotation.z = side * -.3;
      }
      break;
    case 'desk': {
      legs(g, w, d, h - .12, white);
      box(g, w, .12, d, 0, h - .06, 0, white, .025);
      for (const side of [-1, 1]) {
        const monitor = new T.Group();
        g.add(monitor);
        monitor.position.set(side * 1.04, h, -.6);
        monitor.rotation.y = side * -.16;
        box(monitor, .72, .047, .42, 0, .024, .05, metal, .025);
        box(monitor, .11, .48, .13, 0, .25, 0, metal);
        box(monitor, 2, 1.16, .11, 0, 1.01, 0, metal, .045);
        box(monitor, 1.89, 1.035, .018, 0, 1.025, .059, '#40545a', .023);
      }
      box(g, 1.39, .05, .46, -.18, h + .025, .35, '#d0d4ce', .04);
      box(g, .25, .08, .4, .83, h + .043, .37, metal, .035);
      const chair = new T.Group();
      chair.position.z = 1.43;
      g.add(chair);
      cylinder(chair, .085, .11, 1.35, 0, .81, 0, metal);
      box(chair, 1.51, .22, 1.46, 0, 1.51, 0, '#4e5550', .11);
      box(chair, 1.51, 1.34, .18, 0, 2.2, .63, '#4d5550', .08).rotation.x = .075;
      for (let i = 0; i < 5; i++) {
        const arm = new T.Group();
        chair.add(arm);
        arm.rotation.y = i * Math.PI * .4;
        box(arm, .11, .09, .74, 0, .22, .42, metal);
        cylinder(arm, .086, .086, .09, 0, .105, .73, metal).rotation.z = Math.PI / 2;
      }
      break;
    }
    case 'bookcase': {
      const wood = item.id === 'bookcase-1' ? '#956d49' : '#ae855d';
      for (const x of [-w / 2 + .06, w / 2 - .06]) box(g, .12, h, d, x, h / 2, 0, wood);
      box(g, w, h, .06, 0, h / 2, -d / 2 + .03, '#78593f');
      const colors = ['#728579', '#cdb693', '#ad6953', '#e2d7af', '#7a858c', '#5c6651'];
      for (let i = 0; i <= 5; i++) {
        const y = .08 + i * (h - .16) / 5;
        box(g, w - .18, .11, d, 0, y, 0, wood);
        if (i === 5) continue;
        for (let j = 0; j < 8 - i % 3; j++) {
          const bh = .54 + ((i * 9 + j * 7) % 7 + j % 3) * .075;
          box(g, .13 + .035 * (j % 3), bh, .58 + .07 * (j % 3), -.99 + j * .22 + .21 * (i % 2), y + .055 + bh / 2, .05, colors[(i * 3 + j * 5) % colors.length], .012);
        }
      }
      break;
    }
    case 'shoe-rack':
      for (const x of [-w / 2 + .06, w / 2 - .06]) for (const z of [-d / 2 + .055, d / 2 - .055]) box(g, .1, h, .1, x, h / 2, z, metal);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) box(g, w, .075, .135, 0, .22 + i * .66, (j - 2) * .184, oak, .014);
      break;
    case 'coffee-table':
      legs(g, w, d, h - .15, metal);
      box(g, w, .15, d, 0, h - .075, 0, '#8e6242', .075);
      break;
    case 'bed':
      legs(g, w, d, .52, metal);
      box(g, w, .16, d, 0, .51, 0, metal, .03);
      box(g, w - .06, .36, d - .08, 0, .75, 0, '#888b86', .08);
      box(g, w - .08, .52, d - .098, 0, 1.16, 0, white, .15);
      box(g, w - .04, .25, d * .70, 0, 1.44, d * .133, '#a0a895', .10);
      box(g, w - .04, .12, .54, 0, 1.54, -d * .19, linen, .055);
      box(g, w - .05, .36, .12, 0, 1.31, d / 2 - .045, '#a0a895', .055);
      for (const x of [-w * .245, w * .245]) box(g, w * .43, .26, 1.29, x, 1.55, -d * .34, '#f5f4e9', .14);
      for (const x of [-w / 2 + .06, w / 2 - .06]) box(g, .12, h, .12, x, h / 2, -d / 2 + .065, metal, .03);
      for (let i = 0; i < 4; i++) box(g, w - .1, .11, .09, 0, h - .055 - i * .38, -d / 2 + .065, metal, .02);
      break;
    case 'nightstand':
    case 'dresser':
    case 'tall-dresser': {
      const count = item.model === 'nightstand' ? 2 : item.model === 'dresser' ? 4 : 5;
      const finish = item.model === 'tall-dresser' ? '#b28b64' : '#d5bea0';
      box(g, w, h, d - .075, 0, h / 2, -.0375, '#ae9578', .025);
      box(g, w, .095, d, 0, h - .0475, 0, finish, .027);
      const drawer = (h - .19) / count;
      for (let i = 0; i < count; i++) {
        const y = .082 + drawer * (i + .5);
        box(g, w - .08, drawer - .055, .10, 0, y, d / 2 - .055, finish, .02);
        box(g, w * .60, .038, .015, 0, y + drawer * .37, d / 2 -.002, '#785f4a', .008);
      }
      break;
    }
    case 'tv': {
      const crossbar = box(g, w * .63, .1, .15, 0, .21, 0, metal, .033);
      crossbar.castShadow = true;
      for (const x of [-w * .3, w * .3]) {
        box(g, .15, .1, d * .94, x, .21, 0, metal, .032);
        for (const z of [-d * .39, d * .39]) cylinder(g, .108, .108, .095, x, .106, z, '#252727').rotation.z = Math.PI / 2;
      }
      cylinder(g, .084, .103, 3.54, 0, 1.98, -.12, metal);
      box(g, 1.5, .10, .82, 0, 1.94, .15, metal, .038);
      box(g, 48.5 / 12, 28 / 12, .13, 0, h - 14 / 12, .04, metal, .048);
      box(g, 47.4 / 12, 26.8 / 12, .015, 0, h - 13.9 / 12, .112, screen, .032);
      break;
    }
  }
  return g;
}

export function fixtureMesh(f: Fixture) {
  const g = new T.Group();
  const w = f.width, d = f.depth;
  const steel = '#a8aeaa';
  switch (f.type) {
    case 'counter':
    case 'island':
      box(g, w - .11, 2.81, d - .11, 0, 1.405, 0, f.type === 'island' ? '#7d8874' : '#a59078');
      box(g, w, .16, d, 0, 2.89, 0, '#e7e0ce', .029);
      if (f.type === 'island') for (const z of [-d * .26, d * .26]) box(g, .025, .08, .62, w / 2 - .043, 2.52, z, metal, .012);
      break;
    case 'stove':
      box(g, w, .1, d, 0, 3.005, 0, metal, .035);
      for (const x of [-w / 4, w / 4]) for (const z of [-d / 4, d / 4]) {
        const ring = new T.Mesh(new T.TorusGeometry(.25, .025, 8, 24), material('#747974'));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 3.073, z);
        g.add(ring);
      }
      break;
    case 'sink':
      box(g, w, .045, d, 0, 2.995, 0, steel, .075);
      box(g, w * .8, .034, d * .79, .035, 3.022, 0, '#687470', .13);
      cylinder(g, .045, .05, .38, -w * .4, 3.19, 0, steel);
      box(g, .28, .08, .08, -w * .32, 3.38, 0, steel, .036);
      break;
    case 'dishwasher':
      box(g, w, 2.66, d, 0, 1.34, .08, steel, .045);
      box(g, w * .65, .06, .075, 0, 2.41, -d / 2 - .024, metal, .026);
      break;
    case 'fridge':
      box(g, w, 5.65, d, 0, 2.825, 0, '#b8bdb8', .085);
      box(g, w * .96, .037, .025, 0, 4.16, d / 2 + .005, '#6e7771');
      for (const [y,h] of [[3.54, .84], [4.67, .61]]) box(g, .075, h, .09, -w * .31, y, d / 2 + .036, steel, .017);
      break;
    case 'washer-dryer':
      for (const y of [1.35, 4.03]) {
        box(g, w, 2.62, d, 0, y, 0, white, .07);
        cylinder(g, .71, .71, .085, 0, y -.08, d / 2, '#8a9895').rotation.x = Math.PI / 2;
        cylinder(g, .57, .57, .091, 0, y -.08, d / 2 + .014, screen).rotation.x = Math.PI / 2;
        box(g, w * .66, .15, .058, 0, y + .98, d / 2, '#a2aaa4', .02);
      }
      break;
    case 'bathtub':
      box(g, w, 1.45, d, 0, .73, 0, white, .11);
      box(g, w - .49, .045, d - .43, 0, 1.46, 0, '#b9c8c3', .16);
      box(g, w - .65, .024, d - .61, 0, 1.49, 0, '#d2ddda', .16);
      box(g, .31, .10, .10, w * .44, 1.53, -.17, steel, .038);
      break;
    case 'toilet':
      box(g, w * .93, 1.13, d * .35, 0, 1.55, -d * .29, white, .09);
      box(g, w * .62, 1.35, d * .45, 0, .68, .14, white, .17);
      const bowl = cylinder(g, w * .46, w * .34, .36, 0, 1.34, d * .11, white);
      bowl.scale.z = 1.22;
      cylinder(g, w * .33, w * .33, .03, 0, 1.53, d * .11, '#bbc8c4').scale.z = 1.24;
      break;
    case 'vanity':
      box(g, w, 2.71, d, 0, 1.36, 0, '#a38d74', .045);
      box(g, w + .02, .13, d + .04, 0, 2.775, 0, white, .042);
      box(g, w * .6, .042, d * .65, 0, 2.851, .11, '#c2cfca', .14);
      cylinder(g, .049, .052, .30, 0, 2.99, -d * .39, steel);
      break;
    case 'railing':
      box(g, w, .12, .17, 0, 3.41, 0, metal, .02);
      box(g, w, .085, .11, 0, .32, 0, metal);
      for (let x = -w / 2 + .12; x < w / 2; x += .46) box(g, .062, 3.42, .07, x, 1.71, 0, metal);
      break;
  }
  g.position.set(f.at[0], 0, -f.at[1]);
  g.rotation.y = T.MathUtils.degToRad(f.rotation ?? 0);
  return g;
}
