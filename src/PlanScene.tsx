import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { apartmentMesh, disposeMeshes, planBounds } from './architecture';
import { furnitureById } from './data/furniture';
import { furnitureMesh, furniturePlanDetail } from './models';
import { labelFits, planScale } from './scene-overlay';
import type { ScreenRect } from './scene-overlay';
import { pointInRoom, roomForPreset, snapCoordinate } from './layout';
import type { ApartmentPlan, Placement, Point } from './types/apartment';

export type CameraPreset = 'iso' | 'plan' | 'living' | 'bedroom';
interface Props {
  apartment: ApartmentPlan;
  placements: Placement[];
  selected: string | null;
  camera: { preset: CameraPreset; revision: number };
  cutaway: boolean;
  labels: boolean;
  snap: boolean;
  warnings: ReadonlyMap<string, string[]>;
  onSelect: (id: string | null) => void;
  onMove: (id: string, point: Point) => void;
  onFocusReady: (focus: ((id: string) => void) | null) => void;
}

const fov = 39;
const tangent = Math.tan(T.MathUtils.degToRad(fov / 2));
const fromPoint = ([x, z]: Point, height = 0) => new T.Vector3(x, height, -z);

function createStage(container: HTMLDivElement, labelRoot: HTMLDivElement, scaleRoot: HTMLDivElement, apartment: ApartmentPlan, current: () => Props) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setClearColor(0xf2f0e7, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', 'Interactive apartment floor plan');
  container.prepend(canvas);

  const scene = new T.Scene();
  const perspective = new T.PerspectiveCamera(fov, 1, .1, 1800);
  const orthographic = new T.OrthographicCamera(-10, 10, 10, -10, .1, 1800);
  const controls = new OrbitControls(perspective, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = .12;
  controls.enablePan = true;
  controls.maxPolarAngle = Math.PI * .46;
  controls.minPolarAngle = .001;
  controls.minZoom = .32;
  controls.maxZoom = 4;
  const dims = planBounds(apartment);
  controls.minDistance = 4;
  controls.maxDistance = Math.max(dims.depth, dims.width) * 4 + 25;
  const center = fromPoint(dims.center);
  scene.add(new T.HemisphereLight('#fffdf5', '#b3b9a3', 2.45));
  const sun = new T.DirectionalLight('#fff4e0', 2.45);
  sun.position.copy(center).add(new T.Vector3(-17, 34, -20));
  sun.castShadow = true;
  const shadowSize = Math.max(dims.depth, dims.width) * .79 + 6;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -shadowSize;
  sun.shadow.camera.right = sun.shadow.camera.top = shadowSize;
  sun.shadow.camera.far = shadowSize * 3 + 48;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = .045;
  sun.shadow.bias = -.00022;
  sun.target.position.copy(center);
  scene.add(sun, sun.target);
  const base = new T.Mesh(new T.PlaneGeometry(shadowSize * 10, shadowSize * 10), new T.ShadowMaterial({ opacity: .15, transparent: true }));
  base.rotation.x = -Math.PI / 2;
  base.position.copy(center);
  base.position.y = -.28;
  base.receiveShadow = true;
  scene.add(base);

  const architecture = apartmentMesh(apartment);
  scene.add(architecture.root);
  const objects = new Map<string, { catalogId: string; mesh: T.Group; detail?: T.Group }>();
  const marker = new T.LineLoop(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#254d3b', depthTest: false }));
  marker.renderOrder = 10;
  marker.position.y = .065;
  scene.add(marker);
  const warningMaterial = new T.MeshBasicMaterial({ color: '#b22225', side: T.DoubleSide, depthTest: false, depthWrite: false });
  const warningRings = new Map<string, T.Mesh>();
  let lastSelection = '';
  let view: CameraPreset = current().camera.preset;
  let camera: T.PerspectiveCamera | T.OrthographicCamera = perspective;
  let width = 1, height = 1, viewSpan = 1;
  let animation: { start: number; pos: T.Vector3; target: T.Vector3; to: T.Vector3; goal: T.Vector3; flat: boolean } | undefined;

  const roomLabels = apartment.rooms.map(room => {
    const node = document.createElement('span');
    node.className = 'scene-label';
    node.style.visibility = 'hidden';
    const secondary = /\b(?:entry|closet|hallway|storage|utility)\b|^W\/D$/i.test(room.label);
    if (secondary) node.classList.add('secondary-label');
    const title = document.createElement('b');
    title.textContent = room.label;
    node.append(title);
    if (room.dimensionText) {
      const dimensions = document.createElement('small');
      dimensions.textContent = room.dimensionText;
      node.append(dimensions);
    }
    labelRoot.append(node);
    const point = room.labelAt ?? room.vertices.reduce<Point>((out, [x,z]) => [out[0] + x / room.vertices.length, out[1] + z / room.vertices.length], [0, 0]);
    return { node, point: fromPoint(point, .13), priority: secondary ? 0 : room.dimensionText ? 2 : 1, width: node.offsetWidth, height: node.offsetHeight };
  }).sort((a, b) => b.priority - a.priority);
  const labelResize = new ResizeObserver(entries => {
    for (const { target } of entries) {
      const label = roomLabels.find(item => item.node === target);
      if (label) { label.width = label.node.offsetWidth; label.height = label.node.offsetHeight; }
    }
  });
  for (const { node } of roomLabels) labelResize.observe(node);
  const scaleBar = scaleRoot.querySelector('i')!;
  const scaleText = scaleRoot.querySelector('span')!;
  let previousScale = '';

  function updateScale() {
    const scale = camera === orthographic ? planScale(height * orthographic.zoom / (orthographic.top - orthographic.bottom)) : undefined;
    const text = scale ? `${scale.feet} ft · approx.` : current().snap ? '6″ snap grid · approx.' : 'Grid snap off · approx.';
    const barWidth = scale ? `${scale.pixels.toFixed(2)}px` : '';
    const next = text + barWidth;
    if (next === previousScale) return;
    previousScale = next;
    scaleBar.hidden = !scale;
    scaleBar.style.width = barWidth;
    scaleText.textContent = text;
  }

  function aspect() { return width / height; }

  function frame(target: T.Vector3, span: number, direction: T.Vector3, flat: boolean, immediate = false) {
    if (camera === orthographic) {
      perspective.position.copy(orthographic.position);
      const scale = (orthographic.top - orthographic.bottom) / orthographic.zoom / (2 * tangent);
      perspective.position.y = controls.target.y + scale;
      perspective.lookAt(controls.target);
    }
    camera = perspective;
    controls.object = perspective;
    controls.enableRotate = !flat;
    controls.mouseButtons.LEFT = flat ? T.MOUSE.PAN : T.MOUSE.ROTATE;
    controls.touches.ONE = flat ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    controls.enabled = false;
    const distance = span / (2 * tangent);
    const to = target.clone().addScaledVector(direction.normalize(), distance);
    viewSpan = span;
    if (immediate) {
      perspective.position.copy(to);
      controls.target.copy(target);
      perspective.lookAt(target);
      finishFrame(flat);
    } else {
      animation = { start: performance.now(), pos: perspective.position.clone(), target: controls.target.clone(), to, goal: target.clone(), flat };
    }
  }

  function finishFrame(flat: boolean) {
    if (flat) {
      orthographic.left = -viewSpan * aspect() / 2;
      orthographic.right = viewSpan * aspect() / 2;
      orthographic.top = viewSpan / 2;
      orthographic.bottom = -viewSpan / 2;
      orthographic.zoom = 1;
      orthographic.position.copy(perspective.position);
      orthographic.lookAt(controls.target);
      orthographic.updateProjectionMatrix();
      camera = orthographic;
      controls.object = orthographic;
    }
    controls.enabled = true;
  }

  function setView(next: CameraPreset, immediate = false) {
    view = next;
    const fit = Math.max(dims.depth * 1.17, dims.width * 1.3 / aspect());
    if (next === 'plan') {
      frame(center, fit, new T.Vector3(0, 1, .001), true, immediate);
    } else if (next === 'iso') {
      const projectedWidth = dims.width * .76 + dims.depth * .63;
      const projectedHeight = (dims.width * .63 + dims.depth * .76) * .69 + 4;
      frame(center, Math.max(projectedHeight * 1.23, projectedWidth * 1.15 / aspect()), new T.Vector3(8, 13, 11), false, immediate);
    } else {
      const room = roomForPreset(apartment, next);
      if (!room) { setView('iso', immediate); return; }
      const points = room.vertices;
      const [xs, zs] = [points.map(p => p[0]), points.map(p => p[1])];
      const focus = fromPoint([(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2], .4);
      const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
      frame(focus, Math.max(size * 1.1, size * .99 / aspect(), 10), new T.Vector3(6, 12, 10), false, immediate);
    }
    updateVisibility();
  }

  function updateVisibility() {
    architecture.flat.visible = view === 'plan';
    architecture.cutaway.visible = !architecture.flat.visible && current().cutaway;
    architecture.complete.visible = !architecture.flat.visible && !current().cutaway;
    renderer.shadowMap.needsUpdate = true;
  }

  function syncPlacements() {
    const props = current();
    const live = new Set<string>();
    let changed = false;
    for (const p of props.placements) {
      const item = furnitureById.get(p.catalogId);
      if (!item) continue;
      live.add(p.id);
      let entry = objects.get(p.id);
      if (entry?.catalogId !== p.catalogId) {
        if (entry) { scene.remove(entry.mesh); disposeMeshes(entry.mesh); }
        const mesh = furnitureMesh(item);
        const detail = furniturePlanDetail(item);
        if (detail) { detail.visible = camera === orthographic; mesh.add(detail); }
        mesh.userData.placementId = p.id;
        scene.add(mesh);
        entry = { catalogId: p.catalogId, mesh, detail };
        objects.set(p.id, entry);
        changed = true;
      }
      const angle = T.MathUtils.degToRad(p.rotation);
      const [w, d, h] = p.dimensions ?? item.dimensions;
      const scale = [w / item.dimensions[0], h / item.dimensions[2], d / item.dimensions[1]] as const;
      if (entry.mesh.scale.x !== scale[0] || entry.mesh.scale.y !== scale[1] || entry.mesh.scale.z !== scale[2]) {
        entry.mesh.scale.set(...scale);
        changed = true;
      }
      if (entry.mesh.position.x !== p.x || entry.mesh.position.z !== -p.z || entry.mesh.rotation.y !== angle || entry.mesh.visible === !!p.hidden) {
        entry.mesh.position.set(p.x, 0, -p.z);
        entry.mesh.rotation.y = angle;
        entry.mesh.visible = !p.hidden;
        changed = true;
      }
    }
    for (const [id, entry] of objects) if (!live.has(id)) {
      scene.remove(entry.mesh);
      disposeMeshes(entry.mesh);
      objects.delete(id);
      changed = true;
    }
    for (const [id, ring] of warningRings) if (!props.warnings.has(id)) {
      scene.remove(ring);
      ring.geometry.dispose();
      warningRings.delete(id);
    }
    for (const p of props.placements) if (props.warnings.has(p.id)) {
      const [w, d] = (p.dimensions ?? furnitureById.get(p.catalogId)!.dimensions).map(n => n / 24 + .09);
      let ring = warningRings.get(p.id);
      const shapeKey = `${w}:${d}`;
      if (ring?.userData.shape !== shapeKey) {
        if (ring) { scene.remove(ring); ring.geometry.dispose(); }
        const rectangle = (path: T.Path, x: number, y: number) => {
          path.moveTo(-x, -y); path.lineTo(x, -y); path.lineTo(x, y); path.lineTo(-x, y); path.closePath();
        };
        const shape = new T.Shape(), hole = new T.Path();
        rectangle(shape, w + .085, d + .085);
        rectangle(hole, w, d);
        shape.holes.push(hole);
        const geometry = new T.ShapeGeometry(shape);
        geometry.rotateX(-Math.PI / 2);
        ring = new T.Mesh(geometry, warningMaterial);
        ring.userData.shape = shapeKey;
        ring.renderOrder = 11;
        scene.add(ring);
        warningRings.set(p.id, ring);
      }
      ring.position.set(p.x, .08, -p.z);
      ring.rotation.y = T.MathUtils.degToRad(p.rotation);
    }
    const selected = props.selected ? objects.get(props.selected) : undefined;
    marker.visible = !!selected?.mesh.visible && !props.warnings.has(props.selected ?? '');
    if (marker.visible && selected) {
      const placement = props.placements.find(p => p.id === props.selected);
      const [w, d] = (placement?.dimensions ?? furnitureById.get(selected.catalogId)!.dimensions).map(n => n / 24 + .13);
      const shape = `${props.selected}:${w}:${d}`;
      if (lastSelection !== shape) {
        marker.geometry.dispose();
        marker.geometry = new T.BufferGeometry().setFromPoints([
          new T.Vector3(-w, 0, -d), new T.Vector3(w, 0, -d), new T.Vector3(w, 0, d), new T.Vector3(-w, 0, d),
        ]);
      }
      marker.position.x = selected.mesh.position.x;
      marker.position.z = selected.mesh.position.z;
      marker.rotation.y = selected.mesh.rotation.y;
      lastSelection = shape;
    } else lastSelection = '';
    if (changed) renderer.shadowMap.needsUpdate = true;
  }

  const ray = new T.Raycaster();
  const floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const coords = new T.Vector2();
  const hit = new T.Vector3();
  const activePointers = new Set<number>();
  let drag: { pointer: number; id: string; x: number; z: number; origin: Point } | undefined;
  let emptyStart: [number, number] | null = null;

  function aim(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    coords.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    camera.updateMatrixWorld();
    ray.setFromCamera(coords, camera);
  }

  function pointerDown(event: PointerEvent) {
    activePointers.add(event.pointerId);
    if (activePointers.size >= 2) {
      if (drag) current().onMove(drag.id, drag.origin);
      drag = undefined;
      emptyStart = null;
      controls.enabled = !animation;
      canvas.style.cursor = '';
      return;
    }
    if (event.button !== 0 || !event.isPrimary || animation) return;
    aim(event);
    const meshes = [...objects.values()].map(entry => entry.mesh).filter(mesh => mesh.visible);
    let piece: T.Object3D | undefined = ray.intersectObjects(meshes, true).find(({ object }) => object.parent?.visible)?.object;
    while (piece && !piece.userData.placementId) piece = piece.parent ?? undefined;
    if (!piece || !ray.ray.intersectPlane(floor, hit)) {
      emptyStart = [event.clientX, event.clientY];
      return;
    }
    current().onSelect(piece.userData.placementId);
    const origin: Point = [piece.position.x, -piece.position.z];
    drag = { pointer: event.pointerId, id: piece.userData.placementId, x: origin[0] - hit.x, z: origin[1] + hit.z, origin };
    canvas.style.cursor = 'grabbing';
    if (event.pointerType !== 'touch') {
      controls.enabled = false;
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  function pointerMove(event: PointerEvent) {
    if (event.pointerId !== drag?.pointer) return;
    event.stopImmediatePropagation();
    aim(event);
    if (!ray.ray.intersectPlane(floor, hit)) return;
    const snap = current().snap;
    const point: Point = [snapCoordinate(hit.x + drag.x, snap), snapCoordinate(-hit.z + drag.z, snap)];
    if (apartment.rooms.some(room => pointInRoom(point, room.vertices))) current().onMove(drag.id, point);
  }

  function pointerEnd(event: PointerEvent) {
    activePointers.delete(event.pointerId);
    if (event.pointerId === drag?.pointer) {
      drag = undefined;
      controls.enabled = !animation;
      canvas.style.cursor = '';
      if (event.pointerType !== 'touch') {
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
        event.stopImmediatePropagation();
      }
    } else if (emptyStart && event.type === 'pointerup' && Math.hypot(event.clientX - emptyStart[0], event.clientY - emptyStart[1]) < 4) {
      current().onSelect(null);
    }
    emptyStart = null;
  }
  canvas.addEventListener('pointerdown', pointerDown, true);
  canvas.addEventListener('pointermove', pointerMove, true);
  canvas.addEventListener('pointerup', pointerEnd, true);
  canvas.addEventListener('pointercancel', pointerEnd, true);
  canvas.addEventListener('lostpointercapture', pointerEnd);

  function resize() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    const first = width === 1 && height === 1;
    const previous = aspect();
    width = w; height = h;
    perspective.aspect = aspect();
    perspective.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (first || Math.abs(previous - aspect()) > .06) setView(view, first);
  }
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  syncPlacements();
  let raf = 0;
  const projected = new T.Vector3();
  function render(now: number) {
    if (animation) {
      const progress = Math.min(1, (now - animation.start) / 380);
      const eased = 1 - Math.pow(1 - progress, 3);
      perspective.position.lerpVectors(animation.pos, animation.to, eased);
      controls.target.lerpVectors(animation.target, animation.goal, eased);
      perspective.lookAt(controls.target);
      if (progress === 1) {
        finishFrame(animation.flat);
        animation = undefined;
      }
    } else if (!drag) controls.update();
    for (const { detail } of objects.values()) if (detail) detail.visible = camera === orthographic;
    renderer.render(scene, camera);
    updateScale();
    const shown: ScreenRect[] = [];
    const labelsEnabled = current().labels;
    for (const label of roomLabels) {
      const { node, point } = label;
      if (!labelsEnabled) { node.style.visibility = 'hidden'; continue; }
      projected.copy(point).project(camera);
      const x = (projected.x + 1) * width / 2, y = (1 - projected.y) * height / 2;
      let visible = false;
      if (projected.z >= -1 && projected.z <= 1) {
        const step = label.height + 4;
        for (const offset of label.priority ? [0, -step, step] : [0]) {
          const dy = y + offset;
          const rect = { left: x - label.width / 2, right: x + label.width / 2, top: dy - label.height / 2, bottom: dy + label.height / 2 };
          if (!labelFits(rect, shown, width, height)) continue;
          shown.push(rect);
          node.style.transform = `translate(${x}px,${dy}px) translate(-50%,-50%)`;
          visible = true;
          break;
        }
      }
      node.style.visibility = visible ? 'visible' : 'hidden';
    }
    raf = requestAnimationFrame(render);
  }
  raf = requestAnimationFrame(render);

  return {
    setView, syncPlacements, updateVisibility,
    focus(id: string) {
      const entry = objects.get(id);
      if (!entry?.mesh.visible) return;
      const point = entry.mesh.position.clone();
      const flat = view === 'plan';
      const direction = flat ? new T.Vector3(0, 1, .001) : perspective.position.clone().sub(controls.target);
      frame(point, Math.max(10, 8 / aspect()), direction, flat);
    },
    dispose() {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      labelResize.disconnect();
      controls.dispose();
      for (const entry of objects.values()) disposeMeshes(entry.mesh);
      architecture.dispose();
      base.geometry.dispose(); base.material.dispose();
      marker.geometry.dispose(); marker.material.dispose();
      for (const ring of warningRings.values()) ring.geometry.dispose();
      warningMaterial.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      canvas.remove();
      labelRoot.replaceChildren();
    },
  };
}

export function PlanScene(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const scale = useRef<HTMLDivElement>(null);
  const stage = useRef<ReturnType<typeof createStage> | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
    try {
      const instance = createStage(container.current!, labels.current!, scale.current!, props.apartment, () => latest.current);
      stage.current = instance;
      latest.current.onFocusReady(instance.focus);
      return () => {
        latest.current.onFocusReady(null);
        stage.current = null;
        instance.dispose();
      };
    } catch (e) {
      console.error('Could not start floor plan renderer', e);
      setError(true);
    }
  }, [props.apartment]);

  useEffect(() => { stage.current?.syncPlacements(); }, [props.placements, props.selected, props.warnings]);
  useEffect(() => { if (props.camera.revision) stage.current?.setView(props.camera.preset); }, [props.camera]);
  useEffect(() => { stage.current?.updateVisibility(); }, [props.cutaway]);

  return <div className="plan-scene" ref={container}>
    <div className="scene-labels" ref={labels} aria-hidden="true" />
    <div className="scene-scale" ref={scale} hidden={error}><i hidden /><span /></div>
    {error && <div className="scene-error" role="alert">The floor plan needs WebGL. Try enabling hardware acceleration or opening Roomshape in a different browser.</div>}
  </div>;
}
