import { Download, Plus, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { buildApartment, parseApartment } from './layout';
import type { RoomDraft } from './layout';
import type { ApartmentPlan, FloorMaterial } from './types/apartment';

const defaultRoom: RoomDraft = { label: 'Living room', width: 14, depth: 18, material: 'wood' };

export function ApartmentDialog({ active, onClose, onAdd }: { active: ApartmentPlan; onClose: () => void; onAdd: (plan: ApartmentPlan) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<'builder' | 'json'>('builder');
  const [name, setName] = useState('');
  const [sqft, setSqft] = useState(0);
  const [rooms, setRooms] = useState<RoomDraft[]>([defaultRoom]);
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { dialog.current?.showModal(); }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const newId = crypto.randomUUID();
      const plan = tab === 'builder' ? buildApartment(name, sqft, rooms, newId) : { ...parseApartment(raw), id: newId };
      onAdd(plan);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to add this apartment.'); }
  }

  function exportPlan() {
    const data = new Blob([JSON.stringify(active, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = active.id.replace(/[^a-z0-9_-]/gi, '-') + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function changeRoom(i: number, patch: Partial<RoomDraft>) {
    setRooms(previous => previous.map((room, index) => index === i ? { ...room, ...patch } : room));
  }

  return <dialog className="apartment-dialog" ref={dialog} onCancel={onClose} aria-labelledby="dialog-title">
    <form onSubmit={submit}>
      <div className="dialog-heading">
        <div><div className="eyebrow">YOUR STUDIO</div><h2 id="dialog-title">Add an apartment</h2></div>
        <button type="button" className="icon-button" title="Close" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>
      <div className="dialog-tabs" aria-label="Add apartment method">
        <button type="button" aria-pressed={tab === 'builder'} onClick={() => { setTab('builder'); setError(''); }}>Room builder</button>
        <button type="button" aria-pressed={tab === 'json'} onClick={() => { setTab('json'); setError(''); }}>JSON import / export</button>
      </div>
      {tab === 'builder' ? <div className="dialog-content">
        <div className="fields">
          <label>Apartment name<input autoFocus required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Our next place" /></label>
          <label>Area (sq ft)<input type="number" min="1" placeholder="Auto" value={sqft || ''} onChange={e => setSqft(Number(e.target.value))} /></label>
        </div>
        <p className="muted">Rooms are placed side by side with a connecting doorway where space allows.</p>
        {rooms.map((room, i) => <div className="room-fields" key={i}>
          <label>Room {i + 1}<input required value={room.label} onChange={e => changeRoom(i, { label: e.target.value })} /></label>
          <label>Width (ft)<input required type="number" min="1" max="200" step="any" value={room.width || ''} onChange={e => changeRoom(i, { width: Number(e.target.value) })} /></label>
          <label>Depth (ft)<input required type="number" min="1" max="200" step="any" value={room.depth || ''} onChange={e => changeRoom(i, { depth: Number(e.target.value) })} /></label>
          <label>Floor<select value={room.material} onChange={e => changeRoom(i, { material: e.target.value as FloorMaterial })}><option value="wood">Wood</option><option value="tile">Tile</option><option value="concrete">Concrete</option></select></label>
          <button type="button" className="icon-button" title={'Remove room ' + (i + 1)} aria-label={'Remove room ' + (i + 1)} disabled={rooms.length === 1} onClick={() => setRooms(v => v.filter((_, n) => n !== i))}><X size={16} /></button>
        </div>)}
        <button type="button" className="secondary" onClick={() => setRooms(v => [...v, { ...defaultRoom, label: 'Room ' + (v.length + 1) }])}><Plus size={15} /> Add room</button>
      </div> : <div className="dialog-content">
        <p className="muted">Paste an apartment JSON file, or download the current plan to use as a template.</p>
        <div className="json-actions">
          <label className="secondary upload"><Upload size={15} /> Upload JSON<input type="file" accept=".json,application/json" aria-label="Upload JSON" onChange={async e => {
            const file = e.currentTarget.files?.[0];
            if (file) try { setRaw(await file.text()); setError(''); } catch { setError('Unable to read this file.'); }
          }} /></label>
          <button type="button" className="secondary" onClick={exportPlan}><Download size={15} /> Export current plan</button>
        </div>
        <label>Apartment JSON<textarea value={raw} onChange={e => setRaw(e.target.value)} placeholder={'{ "id": "my-apartment", ... }'} rows={9} /></label>
      </div>}
      {error && <p className="dialog-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Plus size={16} /> {tab === 'builder' ? 'Create apartment' : 'Import apartment'}</button></div>
    </form>
  </dialog>;
}
