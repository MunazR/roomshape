import type { ApartmentPlan, Opening, Point, Wall } from '../../types/apartment';

const left = 11.67, right = 23.17;
const kitchenTop = 12;
const bathLeft = 15.85, storageTop = 3.2, utilityTop = 8.5, hallTop = 13.25;
const closetLeft = 17.25, sleepingBottom = 18.23, sleepingTop = 28.9;
const balconyTop = 34.7, balconyInset = 12.25;
const coatCorner: Point = [9.95, 4.25];
const coatEnd: Point = [left, 7.25];
const bayLeft: Point = [0, 35.8];
const bayPeak: Point = [6.9, 41.5];
const bayRight: Point = [left, 36.17];

const rectangle = (x: number, z: number, endX: number, top: number): Point[] => [[x, z], [endX, z], [endX, top], [x, top]];
const door = (offset: number, width: number, hinge: Opening['hinge'] = 'start', swing: Opening['swing'] = 'left', type: Opening['type'] = 'door'): Opening =>
  ({ type, offset, width, bottom: 0, height: 7, hinge, swing });
const window = (offset: number, width: number, panes = 2): Opening =>
  ({ type: 'window', offset, width, bottom: 2.5, height: 4.75, panes });
const wall = (start: Point, end: Point, openings: Opening[] = [], thickness = .27): Wall =>
  ({ start, end, thickness, height: 9, openings });

export const avalonDogpatch: ApartmentPlan = {
  id: 'avalon-dogpatch-00c-379',
  name: 'Avalon Dogpatch',
  building: 'Avalon Dogpatch',
  unit: '00C-379',
  planCode: 'A10-784SF',
  sqft: 784,
  beds: 1,
  baths: 1,
  rent: null,
  listingUrl: 'https://www.avaloncommunities.com/california/san-francisco-apartments/avalon-dogpatch/apartment/CA117-CA117-00C-379/',
  wallHeight: 9,
  rooms: [
    { id: 'living', label: 'Living / Dining', dimensionText: '11′8″ × 24′2″', material: 'wood', labelAt: [5.9, 18.6], vertices: [[0, kitchenTop], [left, kitchenTop], [left, 29.55], [balconyInset, 30.65], [balconyInset, balconyTop], [left, balconyTop], bayRight, bayPeak, bayLeft] },
    { id: 'kitchen', label: 'Kitchen', dimensionText: '', material: 'wood', labelAt: [4.7, 11], vertices: rectangle(0, 0, 7.15, kitchenTop) },
    { id: 'entry', label: 'Entry', dimensionText: '', material: 'wood', labelAt: [9.34, 2.65], vertices: [[7.15, 0], [left, 0], [left, 4.25], coatCorner, coatEnd, [left, kitchenTop], [7.15, kitchenTop]] },
    { id: 'coat', label: 'Coat closet', dimensionText: '', material: 'wood', labelAt: [11.05, 6.15], vertices: [coatCorner, [left, 4.25], coatEnd] },
    { id: 'utility', label: 'W/D', dimensionText: '', material: 'wood', labelAt: [14.3, 4.5], vertices: rectangle(left, storageTop, bathLeft, utilityTop) },
    { id: 'storage', label: 'Storage', dimensionText: '', material: 'wood', vertices: rectangle(left, 0, bathLeft, storageTop) },
    { id: 'hall', label: 'Hallway', dimensionText: '', material: 'wood', labelAt: [13.72, 10.8], vertices: rectangle(left, utilityTop, bathLeft, hallTop) },
    { id: 'bath', label: 'Bathroom', dimensionText: '', material: 'tile', labelAt: [19.12, 7], vertices: rectangle(bathLeft, 0, right, hallTop) },
    { id: 'vestibule', label: 'Bedroom entry', dimensionText: '', material: 'wood', labelAt: [14.45, 17.6], vertices: rectangle(left, hallTop, closetLeft, sleepingBottom) },
    { id: 'bedroom', label: 'Bedroom', dimensionText: '11′6″ × 10′8″', material: 'wood', labelAt: [(left + right) / 2, 25.2], vertices: rectangle(left, sleepingBottom, right, sleepingTop) },
    { id: 'closet', label: 'Walk-in closet', dimensionText: '', material: 'wood', labelAt: [20.15, 15.6], vertices: rectangle(closetLeft, hallTop, right, sleepingBottom) },
    { id: 'balcony', label: 'Balcony', dimensionText: '', material: 'concrete', labelAt: [18.5, 32], vertices: [[left, sleepingTop], [right, sleepingTop], [right, balconyTop], [balconyInset, balconyTop], [balconyInset, 30.65], [left, 29.55]] },
  ],
  walls: [
    wall([0, 0], [right, 0], [door(7.85, 3.05, 'end')], .38),
    wall([0, 0], bayLeft, [window(13.6, 1.55, 1), window(16.8, 1.55, 1), window(24.55, 1.9, 1), window(29.05, 1.9, 1)], .38),
    wall(bayLeft, bayPeak, [window(.65, 7.5, 3)], .36),
    wall(bayPeak, bayRight, [window(.65, 3.4)], .36),
    wall(bayRight, [left, balconyTop], [], .36),
    wall([left, balconyTop], [balconyInset, balconyTop]),
    wall([right, 0], [right, sleepingTop], [], .36),
    { ...wall([right, sleepingTop], [right, balconyTop], [], .36), height: 3.5 },
    { ...wall([balconyInset, balconyTop], [right, balconyTop], [], .36), height: 3.5 },
    wall([0, 10.93], [2.42, 10.93], [], .28),
    wall([left, 2.5], [left, utilityTop]),
    wall(coatCorner, [left, 4.25]),
    wall(coatCorner, coatEnd, [door(.22, 3, 'end', 'left')]),
    wall([left, storageTop], [bathLeft, storageTop]),
    wall([left, utilityTop], [bathLeft, utilityTop], [door(.45, 2.7, 'start', 'right')]),
    wall([bathLeft, 0], [bathLeft, hallTop], [door(9.5, 3.05, 'end', 'right')]),
    wall([left, hallTop], [right, hallTop], [door(.55, 3.05)]),
    wall([left, hallTop], [left, 29.55]),
    wall([closetLeft, hallTop], [closetLeft, sleepingBottom]),
    wall([closetLeft, sleepingBottom], [right, sleepingBottom], [door(1.25, 2.75, 'end')]),
    wall([left, sleepingTop], [right, sleepingTop], [window(3.5, 6.6)]),
    wall([left, 29.55], [balconyInset, 30.65]),
    wall([balconyInset, 30.65], [balconyInset, balconyTop], [door(.35, 3.1, 'start', 'right', 'balcony-door')]),
  ],
  fixtures: [
    { type: 'counter', at: [1.12, 7.65], width: 2.05, depth: 6.50 },
    { type: 'counter', at: [2.55, 1.33], width: 4.9, depth: 2.46 },
    { type: 'stove', at: [1.12, 9.35], width: 2, depth: 2.25 },
    { type: 'sink', at: [1.12, 6.65], width: 1.48, depth: 1.9 },
    { type: 'dishwasher', at: [1.12, 3.48], width: 1.80, depth: 2.05, rotation: 90 },
    { type: 'fridge', at: [5.65, 1.48], width: 2.55, depth: 2.4, rotation: 180 },
    { type: 'island', at: [5, 8], width: 2.5, depth: 4.5 },
    { type: 'washer-dryer', at: [14.27, 5.12], width: 2.45, depth: 2.6, rotation: 180 },
    { type: 'bathtub', at: [18.8, 1.54], width: 5.15, depth: 2.62 },
    { type: 'toilet', at: [21.72, 5], width: 1.6, depth: 2.45, rotation: -90 },
    { type: 'vanity', at: [22.07, 10.2], width: 3.5, depth: 1.85, rotation: -90 },
    { type: 'linen-cabinet', at: [22.22, 1.55], width: 2.1, depth: 1.44, rotation: -90 },
  ],
  defaultFurniture: [
    { id: 'loveseat', catalogId: 'loveseat', x: 1.85, z: 29, rotation: 90 },
    { id: 'desk', catalogId: 'desk', x: 6.05, z: 36.8, rotation: 0 },
    { id: 'chair', catalogId: 'chair', x: 6.05, z: 34.5, rotation: 0 },
    { id: 'bookcase-1', catalogId: 'bookcase-1', x: .78, z: 16.5, rotation: 90 },
    { id: 'bookcase-2', catalogId: 'bookcase-2', x: .78, z: 20, rotation: 90 },
    { id: 'shoe-rack', catalogId: 'shoe-rack', x: 7.75, z: 3.3, rotation: 90 },
    { id: 'coffee-table', catalogId: 'coffee-table', x: 5.45, z: 29, rotation: 90 },
    { id: 'bed', catalogId: 'bed', x: 19.42, z: 23.95, rotation: -90 },
    { id: 'nightstand-1', catalogId: 'nightstand-1', x: 22.13, z: 20.38, rotation: -90 },
    { id: 'nightstand-2', catalogId: 'nightstand-2', x: 22.13, z: 27.48, rotation: -90 },
    { id: 'dresser', catalogId: 'dresser', x: 12.78, z: 24.2, rotation: 90 },
    { id: 'tall-dresser', catalogId: 'tall-dresser', x: 12.7, z: 20.5, rotation: 90 },
    { id: 'tv', catalogId: 'tv', x: 10.1, z: 29, rotation: -90 },
  ],
};
