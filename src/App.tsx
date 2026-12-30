import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Armchair, ArrowDownToLine, ArrowUpRight, BedDouble, Box, Check, ChevronDown, Coffee, Copy, DoorOpen, Eye, EyeOff, Grid2X2, House, Layers3, Maximize, Monitor, Mouse, Plus, RotateCcw, Ruler, Sofa, Square, Tv, X } from 'lucide-react';
import { ApartmentDialog } from './ApartmentDialog';
import { PlanScene } from './PlanScene';
import type { CameraPreset } from './PlanScene';
import { apartments } from './data/apartments';
import { catalog, furnitureById } from './data/furniture';
import type { FurnitureItem } from './data/furniture';
import { parseApartment, pointInRoom, readStored, rotateAngle, snapCoordinate, validPlacements } from './layout';
import type { ApartmentPlan, Placement, Point } from './types/apartment';

const customKey = 'roomshape/apartments';
const layoutKey = (id: string) => 'roomshape/layout/' + id;
const defaultId = apartments[0].id;
const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const models = {
  loveseat: Sofa, desk: Monitor, bookcase: Layers3, 'shoe-rack': DoorOpen, 'coffee-table': Coffee,
  bed: BedDouble, nightstand: Box, dresser: Layers3, 'tall-dresser': Layers3, tv: Tv,
};
const groups = ['Living', 'Entry', 'Bedroom'] as const;

function loadCustom(): ApartmentPlan[] {
  return readStored(localStorage, customKey, raw => {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap(item => {
      try { return [parseApartment(JSON.stringify(item))]; } catch { return []; }
    });
  }, []);
}

function loadLayout(plan: ApartmentPlan) {
  return readStored(localStorage, layoutKey(plan.id), raw => {
    const value: unknown = JSON.parse(raw);
    return validPlacements(value) ? value : plan.defaultFurniture;
  }, plan.defaultFurniture);
}

function Toggle({ active, Icon, children, onClick }: { active: boolean; Icon: typeof Grid2X2; children: ReactNode; onClick: () => void }) {
  return <button type="button" className="toggle" aria-pressed={active} onClick={onClick}><Icon size={15} /><span>{children}</span><span className="switch" aria-hidden="true" /></button>;
}

export function App() {
  const [custom, setCustom] = useState(loadCustom);
  const [apartmentId, setApartmentId] = useState(() => readStored(localStorage, 'roomshape/active', raw => raw, defaultId));
  const plans = [...apartments, ...custom];
  const apartment = plans.find(p => p.id === apartmentId) ?? apartments[0];
  const [layouts, setLayouts] = useState<Record<string, Placement[]>>(() => ({ [apartment.id]: loadLayout(apartment) }));
  const placements = layouts[apartment.id] ?? apartment.defaultFurniture;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = placements.find(p => p.id === selectedId);
  const details = selected ? furnitureById.get(selected.catalogId) : undefined;
  const [camera, setCamera] = useState<{ preset: CameraPreset; revision: number }>({ preset: 'iso', revision: 0 });
  const [snap, setSnap] = useState(true);
  const [labels, setLabels] = useState(true);
  const [cutaway, setCutaway] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [library, setLibrary] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [feedback, setFeedback] = useState('');
  const focus = useRef<((id: string) => void) | null>(null);
  const mode = camera.preset === 'plan' ? '2D Plan' : '3D Orbit';

  function setView(preset: CameraPreset) { setCamera(c => ({ preset, revision: c.revision + 1 })); }
  function setLayout(update: (previous: Placement[]) => Placement[]) {
    setLayouts(prev => ({ ...prev, [apartment.id]: update(prev[apartment.id] ?? apartment.defaultFurniture) }));
  }
  function change(id: string, patch: Partial<Placement>) { setLayout(items => items.map(p => p.id === id ? { ...p, ...patch } : p)); }
  function rotate(id: string, delta: number) { setLayout(items => items.map(p => p.id === id ? { ...p, rotation: rotateAngle(p.rotation + delta) } : p)); }
  function hide(id: string) { setLayout(items => items.map(p => p.id === id ? { ...p, hidden: !p.hidden } : p)); }
  function choosePlan(plan: ApartmentPlan) {
    setApartmentId(plan.id);
    setSelectedId(null);
    setLibrary(false);
    setView('iso');
    setLayouts(prev => prev[plan.id] ? prev : { ...prev, [plan.id]: loadLayout(plan) });
    try { localStorage.setItem('roomshape/active', plan.id); } catch { /* Current session remains usable. */ }
  }
  function addPlan(plan: ApartmentPlan) {
    const next = [...custom, plan];
    localStorage.setItem(customKey, JSON.stringify(next));
    setCustom(next);
    choosePlan(plan);
    setDialog(false);
    setFeedback('Apartment added');
  }
  function save() {
    try {
      localStorage.setItem(layoutKey(apartment.id), JSON.stringify(placements));
      setFeedback('Layout saved to this browser');
    } catch { setFeedback('Could not save. Browser storage may be full or disabled.'); }
  }
  function resetLayout() {
    try {
      localStorage.removeItem(layoutKey(apartment.id));
      setFeedback('Default layout restored');
    } catch { setFeedback('Layout reset for this session; browser storage is unavailable.'); }
    setSelectedId(null);
    setLayout(() => apartment.defaultFurniture);
  }
  function addFurniture(item: FurnitureItem, original?: Placement) {
    const room = apartment.rooms.find(r => r.label.toLowerCase().startsWith(item.group.toLowerCase())) ?? apartment.rooms[0];
    const [x,z] = room.labelAt ?? room.vertices.reduce<Point>((out, [a,b]) => [out[0] + a / room.vertices.length, out[1] + b / room.vertices.length], [0, 0]);
    const initial: Point = original ? [original.x + .5, original.z + .5] : [x, z];
    if (original && !apartment.rooms.some(r => pointInRoom(initial, r.vertices))) {
      initial[0] = original.x;
      initial[1] = original.z;
    }
    const piece: Placement = {
      id: crypto.randomUUID(), catalogId: item.id, x: snapCoordinate(initial[0], snap), z: snapCoordinate(initial[1], snap), rotation: original?.rotation ?? 0,
    };
    setLayout(items => [...items, piece]);
    setSelectedId(piece.id);
    setLibrary(false);
  }
  function resetPiece(piece: Placement) {
    const original = apartment.defaultFurniture.find(p => p.id === piece.id);
    if (original) change(piece.id, { ...original });
    else change(piece.id, { rotation: 0, hidden: false });
  }

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 3600);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key === 'Escape' && !dialog) { if (drawer) setDrawer(false); else setSelectedId(null); return; }
      if (dialog || !selected || e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)))) return;
      if (e.key.toLowerCase() === 'r') { e.preventDefault(); rotate(selected.id, e.shiftKey ? -15 : 15); }
      if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); change(selected.id, { hidden: true }); }
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });

  return <div className="studio">
    <header className="masthead">
      <div className="brand"><div className="brand-logo"><Box size={21} strokeWidth={1.75} /></div><span>roomshape<span className="brand-dot">.</span></span><i>LAYOUT STUDIO</i></div>
      <div className="mast-actions"><span className="local"><span /> LOCAL WORKSPACE</span><button className="primary save-header" onClick={save}><ArrowDownToLine size={16} /> <span>Save layout</span></button></div>
    </header>
    <div className="workspace">
      {drawer && <button type="button" className="drawer-backdrop" aria-label="Close layout tools" onClick={() => setDrawer(false)} />}
      <aside className={drawer ? 'sidebar sidebar-open' : 'sidebar'} aria-label="Layout tools">
        <div className="mobile-drawer-head"><strong>Layout tools</strong><button className="icon-button" aria-label="Close layout tools" onClick={() => setDrawer(false)}><X size={19} /></button></div>
        <section className="side-section apartment-section">
          <div className="section-kicker"><House size={14} /> <span>APARTMENT</span></div>
          <label className="apartment-select"><span className="sr-only">Select apartment</span><select value={apartment.id} onChange={e => { const next = plans.find(p => p.id === e.target.value); if (next) choosePlan(next); }}>
            {plans.map(plan => <option value={plan.id} key={plan.id}>{plan.name}{plan.unit ? ' #' + plan.unit : ''}</option>)}
          </select><ChevronDown size={16} /></label>
          <button className="add-apartment" onClick={() => setDialog(true)}><Plus size={15} /> Add apartment</button>
        </section>
        <section className="side-section view-section">
          <div className="section-kicker"><Layers3 size={14} /> <span>DISPLAY</span></div>
          <Toggle active={cutaway} Icon={Layers3} onClick={() => setCutaway(v => !v)}>Cutaway walls</Toggle>
          <Toggle active={labels} Icon={Ruler} onClick={() => setLabels(v => !v)}>Dimension labels</Toggle>
          <Toggle active={snap} Icon={Grid2X2} onClick={() => setSnap(v => !v)}>Snap to grid <small>6″</small></Toggle>
        </section>
        {selected && details && <section className="side-section inspector">
          <div className="section-kicker"><Square size={13} /> <span>SELECTED PIECE</span><button className="icon-button" title="Clear selection" aria-label="Clear selection" onClick={() => setSelectedId(null)}><X size={15} /></button></div>
          <h2>{details.name}</h2>
          <p>{details.dimensions.map(d => d + '″').join(' × ')} <span>W × D × H</span></p>
          <p>Position <strong>X {format.format(selected.x)} ft · Z {format.format(selected.z)} ft</strong></p>
          <label className="rotation-label">Rotation <output>{rotateAngle(selected.rotation)}°</output><input type="range" min="0" max="359" step="1" value={rotateAngle(selected.rotation)} onChange={e => change(selected.id, { rotation: Number(e.target.value) })} /></label>
          <div className="rotate-buttons">{[-90, -15, 15, 90].map(delta => <button key={delta} className="secondary" onClick={() => rotate(selected.id, delta)}>{delta > 0 ? '+' : '−'}{Math.abs(delta)}°</button>)}</div>
          <div className="piece-actions">
            <button onClick={() => addFurniture(details, selected)}><Copy size={14} /> Duplicate</button>
            <button onClick={() => resetPiece(selected)}><RotateCcw size={14} /> Reset</button>
            <button onClick={() => hide(selected.id)}>{selected.hidden ? <Eye size={15} /> : <EyeOff size={15} />} {selected.hidden ? 'Show' : 'Hide'}</button>
          </div>
        </section>}
        <section className="side-section inventory">
          <div className="section-kicker"><Armchair size={15} /> <span>FURNITURE</span> <span className="count">{placements.length}</span></div>
          <button className="secondary inventory-add" onClick={() => setLibrary(v => !v)} aria-expanded={library}><Plus size={15} /> Add from catalog</button>
          {library && <div className="catalog">{catalog.map(item => <button key={item.id} onClick={() => addFurniture(item)}><Plus size={13} /> {item.shortName}</button>)}</div>}
          {placements.length === 0 && <p className="muted inventory-empty">No furniture yet. Add a piece from the catalog to start.</p>}
          {groups.map(group => {
            const members = placements.filter(p => furnitureById.get(p.catalogId)?.group === group);
            if (!members.length) return null;
            return <div className="furniture-group" key={group}><h3>{group === 'Living' ? 'LIVING & DINING' : group.toUpperCase()}</h3>{members.map(piece => {
              const item = furnitureById.get(piece.catalogId)!;
              const Icon = models[item.model];
              return <div className={'furniture-row' + (selectedId === piece.id ? ' active' : '') + (piece.hidden ? ' is-hidden' : '')} key={piece.id}>
                <button className="furniture-name" aria-pressed={selectedId === piece.id} title={item.name} onClick={() => { setSelectedId(piece.id); focus.current?.(piece.id); }}><Icon size={15} /><span>{item.shortName}</span></button>
                <button className="icon-button furniture-eye" aria-label={(piece.hidden ? 'Show ' : 'Hide ') + item.shortName} title={piece.hidden ? 'Show piece' : 'Hide piece'} onClick={() => hide(piece.id)}>{piece.hidden ? <EyeOff size={15} /> : <Eye size={15} />}</button>
              </div>;
            })}</div>;
          })}
        </section>
        <footer className="sidebar-footer"><button onClick={resetLayout} className="reset-layout"><RotateCcw size={15} /> Reset layout</button><a href="https://app.devin.ai/sessions/7f3197a949464a29abac24c01951fcb2" target="_blank" rel="noreferrer">Request changes <ArrowUpRight size={12} /></a></footer>
      </aside>
      <main className="main">
        <div className="project-heading">
          <div className="project-main"><div className="eyebrow"><span /> APARTMENT FLOOR PLAN {apartment.unit && <><i /> UNIT #{apartment.unit}</>}</div>
            <h1>{apartment.name}</h1>
            <div className="project-meta"><span>{apartment.beds} {apartment.beds === 1 ? 'bed' : 'beds'}</span><i /><span>{apartment.baths} {apartment.baths === 1 ? 'bath' : 'baths'}</span><i /><span>{format.format(apartment.sqft)} sq ft</span>{apartment.planCode && <span className="plan-code">{apartment.planCode}</span>}</div>
          </div>
          {apartment.listingUrl && <a className="listing" href={apartment.listingUrl} target="_blank" rel="noreferrer">View listing <ArrowUpRight size={15} /></a>}
        </div>
        <div className="viewer">
          <div className="viewer-toolbar">
            <div className="mode-buttons" aria-label="View mode"><button aria-pressed={mode === '3D Orbit'} onClick={() => setView('iso')}><Box size={16} /> 3D Orbit</button><button aria-pressed={mode === '2D Plan'} onClick={() => setView('plan')}><Grid2X2 size={15} /> 2D Plan</button></div>
            <div className="presets" aria-label="Camera presets"><span>CAMERA</span><button aria-pressed={camera.preset === 'iso'} onClick={() => setView('iso')}>3D Iso</button><button aria-pressed={camera.preset === 'plan'} onClick={() => setView('plan')}>2D Plan</button><button aria-pressed={camera.preset === 'living'} onClick={() => setView('living')}>Living Room</button><button aria-pressed={camera.preset === 'bedroom'} onClick={() => setView('bedroom')}>Bedroom</button></div>
          </div>
          <div className="stage-wrap">
            <PlanScene apartment={apartment} placements={placements} selected={selectedId} camera={camera} cutaway={cutaway} labels={labels} snap={snap} onSelect={setSelectedId} onMove={(id, [x,z]) => change(id, { x,z })} onFocusReady={fn => { focus.current = fn; }} />
            <div className="scene-badge"><span /> INTERACTIVE MODEL</div>
            <button title="Recenter view" aria-label="Recenter view" className="recenter icon-button" onClick={() => setView(camera.preset)}><Maximize size={17} /></button>
            <div className="scene-scale"><span /> FEET / APPROX.</div>
          </div>
          <div className="viewer-footer"><span><Mouse size={15} /> <span>Drag furniture to move <i>·</i> Drag empty space to {mode === '2D Plan' ? 'pan' : 'orbit'}</span></span><span className="shortcuts"><kbd>R</kbd> Rotate <i>·</i> <kbd>Shift</kbd><kbd>R</kbd> Rotate back</span></div>
        </div>
        <div className="workspace-note"><span>Illustrative model · Verify measurements on site.</span><button className="mobile-tools primary" aria-expanded={drawer} onClick={() => setDrawer(true)}><Layers3 size={17} /> Layout tools</button></div>
      </main>
    </div>
    <div role="status" className={feedback ? 'toast visible' : 'toast'}>{feedback && <><Check size={17} /> {feedback}</>}</div>
    {dialog && <ApartmentDialog active={{ ...apartment, defaultFurniture: placements }} onClose={() => setDialog(false)} onAdd={addPlan} />}
  </div>;
}
