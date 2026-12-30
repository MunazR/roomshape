import type { RoomDraft } from '../types/apartment';

export const oneBedroomTemplate: RoomDraft[] = [
  { label: 'Entry', width: 7, depth: 6, x: 0, z: 0, material: 'wood', openings: [{ side: 'South', type: 'door', offset: 2, width: 3 }] },
  { label: 'Kitchen', width: 9, depth: 6, x: 7, z: 0, material: 'tile' },
  { label: 'Living room', width: 16, depth: 17, x: 0, z: 6, material: 'wood', openings: [{ side: 'North', type: 'window', offset: 3, width: 9 }] },
  { label: 'Bathroom', width: 8, depth: 7, x: 16, z: 6, material: 'tile' },
  { label: 'Bedroom', width: 13, depth: 13, x: 16, z: 13, material: 'wood', openings: [{ side: 'North', type: 'window', offset: 3, width: 7 }] },
];
