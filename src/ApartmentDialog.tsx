import { Download, Plus, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { buildApartment, fileSlug, parseApartment } from './layout';
import { wallSides } from './types/apartment';
import type { ApartmentPlan, FloorMaterial, OpeningType, RoomDraft } from './types/apartment';

const defaultRoom: RoomDraft = { label: 'Living room', width: 14, depth: 18, x: 0, z: 0, material: 'wood' };
const template: RoomDraft[] = [
  { label: 'Entry', width: 7, depth: 6, x: 0, z: 0, material: 'wood', openings: [{ side: 'South', type: 'door', offset: 2, width: 3 }] },
  { label: 'Kitchen', width: 9, depth: 6, x: 7, z: 0, material: 'tile' },
  { label: 'Living room', width: 16, depth: 17, x: 0, z: 6, material: 'wood', openings: [{ side: 'North', type: 'window', offset: 3, width: 9 }] },
  { label: 'Bathroom', width: 8, depth: 7, x: 16, z: 6, material: 'tile' },
  { label: 'Bedroom', width: 13, depth: 13, x: 16, z: 13, material: 'wood', openings: [{ side: 'North', type: 'window', offset: 3, width: 7 }] },
];
const example = JSON.stringify({ name: 'Example apartment', rooms: [{ name: 'Living room', width: 12, depth: 16, x: 0, z: 0, floor: 'wood' }] }, null, 2);

function legacyDrafts(plan?: ApartmentPlan) {
  if (!plan) return;
  if (plan.roomDrafts) return plan.roomDrafts;
  if (plan.planCode !== 'CUSTOM' || plan.fixtures.length) return;
  const drafts = plan.rooms.map(room => {
    const xs = [...new Set(room.vertices.map(p => p[0]))], zs = [...new Set(room.vertices.map(p => p[1]))];
    if (room.vertices.length !== 4 || xs.length !== 2 || zs.length !== 2) return null;
    return { label: room.label, material: room.material, x: Math.min(...xs), z: Math.min(...zs), width: Math.abs(xs[1] - xs[0]), depth: Math.abs(zs[1] - zs[0]) };
  });
  return drafts.every(r => r !== null) ? drafts : undefined;
}

export function ApartmentDialog({ active, editing, onClose, onSave }: {
  active: ApartmentPlan; editing?: ApartmentPlan; onClose: () => void; onSave: (plan: ApartmentPlan, include: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const initialDrafts = legacyDrafts(editing);
  const [tab, setTab] = useState<'builder' | 'json'>(editing && !initialDrafts ? 'json' : 'builder');
  const [name, setName] = useState(editing?.name ?? '');
  const [sqft, setSqft] = useState(editing?.sqft ?? 0);
  const [rooms, setRooms] = useState<RoomDraft[]>(initialDrafts ?? [defaultRoom]);
  const [raw, setRaw] = useState(editing ? JSON.stringify(editing, null, 2) : '');
  const [error, setError] = useState('');
  const [include, setInclude] = useState(!editing);

  useEffect(() => { dialog.current?.showModal(); }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const id = editing?.id ?? crypto.randomUUID();
      if (tab === 'json') onSave({ ...parseApartment(raw), id }, include);
      else {
        const built = buildApartment(name, sqft, rooms, id);
        const plan = editing ? {
          ...editing, ...built, building: editing.building === editing.name ? built.name : editing.building,
          unit: editing.unit, planCode: editing.planCode, rent: editing.rent, listingUrl: editing.listingUrl, defaultFurniture: editing.defaultFurniture,
        } : built;
        onSave(plan, include);
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save this apartment.'); }
  }

  function exportPlan() {
    const data = new Blob([JSON.stringify(active, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileSlug(active.name, active.unit) + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function changeRoom(i: number, patch: Partial<RoomDraft>) {
    setRooms(previous => previous.map((room, index) => index === i ? { ...room, ...patch } : room));
  }

  function addRoom() {
    setRooms(previous => [...previous, {
      ...defaultRoom, label: 'Room ' + (previous.length + 1), x: Math.max(...previous.map(r => (r.x ?? 0) + r.width)),
    }]);
  }

  return <dialog className="apartment-dialog" ref={dialog} onCancel={onClose} aria-labelledby="dialog-title">
    <form onSubmit={submit}>
      <div className="dialog-heading">
        <div><div className="eyebrow">YOUR STUDIO</div><h2 id="dialog-title">{editing ? 'Edit apartment' : 'Add an apartment'}</h2></div>
        <button type="button" className="icon-button" title="Close" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>
      <div className="dialog-tabs" aria-label="Apartment editor">
        <button type="button" disabled={!!editing && !initialDrafts} aria-pressed={tab === 'builder'} onClick={() => { setTab('builder'); setError(''); }}>Room builder</button>
        <button type="button" aria-pressed={tab === 'json'} onClick={() => { setTab('json'); setError(''); }}>JSON import / export</button>
      </div>
      {tab === 'builder' ? <div className="dialog-content">
        <div className="fields">
          <label>Apartment name<input autoFocus required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Our next place" /></label>
          <label>Area (sq ft)<input type="number" min="1" placeholder="Auto" value={sqft || ''} onChange={e => setSqft(Number(e.target.value))} /></label>
        </div>
        {!editing && <button type="button" className="secondary" onClick={() => { setRooms(template); setError(''); }}>Use 1BR L-shape template</button>}
        <p className="muted">X and Z locate each room’s lower-left corner. Rooms that share at least 4 ft of wall get a doorway unless you place an opening there yourself.</p>
        {rooms.map((room, i) => <div className="room-fields" key={i}>
          <label className="room-name">Room {i + 1}<input required value={room.label} onChange={e => changeRoom(i, { label: e.target.value })} /></label>
          <label className="room-floor">Floor<select value={room.material} onChange={e => changeRoom(i, { material: e.target.value as FloorMaterial })}><option value="wood">Wood</option><option value="tile">Tile</option><option value="concrete">Concrete</option></select></label>
          <button type="button" className="icon-button remove-room" title={'Remove room ' + (i + 1)} aria-label={'Remove room ' + (i + 1)} disabled={rooms.length === 1} onClick={() => setRooms(v => v.filter((_, n) => n !== i))}><X size={16} /></button>
          <label>Width (ft)<input required type="number" min="1" max="200" step="any" value={room.width || ''} onChange={e => changeRoom(i, { width: Number(e.target.value) })} /></label>
          <label>Depth (ft)<input required type="number" min="1" max="200" step="any" value={room.depth || ''} onChange={e => changeRoom(i, { depth: Number(e.target.value) })} /></label>
          <label>X (ft)<input required type="number" step="any" value={room.x ?? 0} onChange={e => changeRoom(i, { x: Number(e.target.value) })} /></label>
          <label>Z (ft)<input required type="number" step="any" value={room.z ?? 0} onChange={e => changeRoom(i, { z: Number(e.target.value) })} /></label>
          <div className="room-openings">
            {room.openings?.map((opening, n) => {
              const change = (patch: Partial<typeof opening>) => changeRoom(i, { openings: room.openings!.map((o, j) => j === n ? { ...o, ...patch } : o) });
              return <div className="opening-fields" key={n}>
                <label>Opening<select value={opening.type} onChange={e => change({ type: e.target.value as OpeningType })}><option value="door">Door</option><option value="window">Window</option><option value="balcony-door">Balcony door</option></select></label>
                <label>Wall<select value={opening.side} onChange={e => change({ side: e.target.value as typeof opening.side })}>{wallSides.map(side => <option key={side}>{side}</option>)}</select></label>
                <label>Offset (ft)<input required type="number" min="0" step="any" value={opening.offset} onChange={e => change({ offset: Number(e.target.value) })} /></label>
                <label>Width (ft)<input required type="number" min=".1" step="any" value={opening.width || ''} onChange={e => change({ width: Number(e.target.value) })} /></label>
                <button type="button" className="icon-button" aria-label={'Remove opening ' + (n + 1)} onClick={() => changeRoom(i, { openings: room.openings!.filter((_, j) => j !== n) })}><X size={15} /></button>
              </div>;
            })}
            <button type="button" className="secondary" onClick={() => changeRoom(i, { openings: [...(room.openings ?? []), { side: 'South', type: 'door', offset: 0, width: 3 }] })}><Plus size={14} /> Add door or window</button>
          </div>
        </div>)}
        <button type="button" className="secondary" onClick={addRoom}><Plus size={15} /> Add room</button>
      </div> : <div className="dialog-content">
        <p className="muted">Upload a Roomshape plan or paste a list of rooms with a name, width, depth, X, Z, and floor material.</p>
        <div className="json-actions">
          <label className="secondary upload"><Upload size={15} /> Upload JSON<input type="file" accept=".json,application/json" aria-label="Upload JSON" onChange={async e => {
            const file = e.currentTarget.files?.[0];
            if (file) try { setRaw(await file.text()); setError(''); } catch { setError('Unable to read this file.'); }
          }} /></label>
          <button type="button" className="secondary" onClick={exportPlan}><Download size={15} /> Export current plan</button>
          {!editing && <button type="button" className="secondary" onClick={() => { setRaw(example); setError(''); }}>Use example</button>}
        </div>
        <label>Apartment JSON<textarea value={raw} onChange={e => setRaw(e.target.value)} placeholder={example} rows={9} /></label>
      </div>}
      {error && <p className="dialog-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        {!editing && <label className="include-set"><input type="checkbox" checked={include} onChange={e => setInclude(e.target.checked)} /> Include my furniture set</label>}
        <button type="button" className="secondary" onClick={onClose}>Cancel</button>
        <button type="submit" className="primary">{!editing && <Plus size={16} />} {editing ? 'Save changes' : tab === 'builder' ? 'Create apartment' : 'Import apartment'}</button>
      </div>
    </form>
  </dialog>;
}
