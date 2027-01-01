import type { ApartmentPlan, Opening, Point, Wall } from '../../types/apartment';

const divider = 10 + 2 / 12;
const right = divider + 10 + 11 / 12;
const livingBottom = 18.15, livingTop = livingBottom + 15.75;
const bedroomBottom = 17.9, bedroomTop = bedroomBottom + 11 + 7 / 12;
const bathTop = 8.9, bathNotchX = 2.75, bathNotchZ = 2.1;
const utilityLeft = 6.15, utilityBottom = 12.6, coatLeft = 7.95;
const entryTop = 5.75;

const rectangle = (x: number, z: number, endX: number, top: number): Point[] => [[x, z], [endX, z], [endX, top], [x, top]];
const door = (offset: number, width: number, hinge: Opening['hinge'], swing: Opening['swing']): Opening =>
  ({ type: 'door', offset, width, bottom: 0, height: 7, hinge, swing });
const window = (offset: number, width: number): Opening =>
  ({ type: 'window', offset, width, bottom: 2.5, height: 4.75, panes: 2 });
const wall = (start: Point, end: Point, openings: Opening[] = [], thickness = .27): Wall =>
  ({ start, end, thickness, height: 9, openings });

export const avalonDogpatch00a209: ApartmentPlan = {
  id: 'avalon-dogpatch-00a-209',
  name: 'Avalon Dogpatch',
  building: 'Avalon Dogpatch',
  unit: '00A-209',
  planCode: 'A4-667SF-A1-2',
  sqft: 667,
  beds: 1,
  baths: 1,
  rent: null,
  listingUrl: 'https://www.avaloncommunities.com/california/san-francisco-apartments/avalon-dogpatch/apartment/CA117-CA117-00A-209/?furnished=false&moveInDate=01%2F28%2F2027&leaseTerm=12',
  wallHeight: 9,
  rooms: [
    { id: 'living', label: 'Living / Dining', dimensionText: '10′11″ × 15′9″', material: 'wood', labelAt: [15.6, 30.3], vertices: rectangle(divider, livingBottom, right, livingTop) },
    { id: 'kitchen', label: 'Kitchen', dimensionText: '', material: 'wood', labelAt: [16.1, 15.5], vertices: rectangle(divider, entryTop, right, livingBottom) },
    { id: 'entry', label: 'Entry', dimensionText: '', material: 'wood', labelAt: [14.4, 4.3], vertices: rectangle(divider, 0, right, entryTop) },
    { id: 'bedroom', label: 'Bedroom', dimensionText: '10′2″ × 11′7″', material: 'wood', labelAt: [5.8, 26.1], vertices: rectangle(0, bedroomBottom, divider, bedroomTop) },
    { id: 'closet', label: 'Walk-in closet', dimensionText: '', material: 'wood', labelAt: [3.3, 14.1],
      vertices: [[0, bathTop], [coatLeft, bathTop], [coatLeft, utilityBottom], [utilityLeft, utilityBottom], [utilityLeft, bedroomBottom], [0, bedroomBottom]] },
    { id: 'utility', label: 'W/D', dimensionText: '', material: 'wood', labelAt: [8.2, 15.7], vertices: rectangle(utilityLeft, utilityBottom, divider, bedroomBottom) },
    { id: 'coat', label: 'Coat closet', dimensionText: '', material: 'wood', labelAt: [9.1, 10.65], vertices: rectangle(coatLeft, bathTop, divider, utilityBottom) },
    { id: 'bath', label: 'Bathroom', dimensionText: '', material: 'tile', labelAt: [6.15, 5.95],
      vertices: [[bathNotchX, 0], [divider, 0], [divider, bathTop], [0, bathTop], [0, bathNotchZ], [bathNotchX, bathNotchZ]] },
  ],
  walls: [
    wall([bathNotchX, 0], [right, 0], [door(divider - bathNotchX + 1.4, 3.05, 'end', 'left')], .36),
    wall([0, bathNotchZ], [bathNotchX, bathNotchZ], [], .36),
    wall([bathNotchX, 0], [bathNotchX, bathNotchZ], [], .36),
    wall([0, bathNotchZ], [0, bedroomTop], [], .36),
    wall([0, bedroomTop], [divider, bedroomTop], [window(3.2, 5.85)], .36),
    wall([divider, bedroomTop], [divider, livingTop], [], .36),
    wall([divider, livingTop], [right, livingTop], [window(.45, 5.65)], .36),
    wall([right, 0], [right, livingTop], [], .36),
    wall([divider, 0], [divider, bedroomTop], [
      door(5.35, 2.85, 'end', 'left'),
      door(9.45, 2.6, 'end', 'right'),
      door(18.35, 2.9, 'start', 'left'),
    ]),
    wall([0, bedroomBottom], [divider, bedroomBottom], [door(3.6, 2.65, 'end', 'left')]),
    wall([0, bathTop], [divider, bathTop], [door(3.7, 2.65, 'start', 'right')]),
    wall([utilityLeft, utilityBottom], [utilityLeft, bedroomBottom], [door(.45, 2.7, 'start', 'left')]),
    wall([utilityLeft, utilityBottom], [divider, utilityBottom]),
    wall([coatLeft, bathTop], [coatLeft, utilityBottom]),
    wall([right - 3.4, livingBottom], [right, livingBottom]),
  ],
  fixtures: [
    { type: 'counter', at: [right - 1.65, 5.575], width: 2.95, depth: 4.05 },
    { type: 'counter', at: [right - 1.65, 13.8], width: 2.95, depth: 8.4 },
    { type: 'stove', at: [right - 2, 15.2], width: 2.2, depth: 2.5, rotation: -90 },
    { type: 'sink', at: [right - 2, 11.25], width: 1.75, depth: 1.6, rotation: -90 },
    { type: 'dishwasher', at: [right - 1.65, 8.6], width: 2, depth: 2.95, rotation: -90 },
    { type: 'fridge', at: [right - 1.77, 2.05], width: 2.8, depth: 2.95, rotation: -90 },
    { type: 'island', at: [14.6, 10.15], width: 2.55, depth: 4.4 },
    { type: 'washer-dryer', at: [8.4, 15.6], width: 2.45, depth: 2.6, rotation: -90 },
    { type: 'bathtub', at: [1.5, 5.58], width: 5.65, depth: 2.6, rotation: 90 },
    { type: 'toilet', at: [5.2, 3.3], width: 1.6, depth: 2.25, rotation: 180 },
    { type: 'linen-cabinet', at: [4.55, 1.03], width: 2.65, depth: 1.6, rotation: 180 },
    { type: 'vanity', at: [8.08, 1.15], width: 3.75, depth: 1.95, rotation: 180 },
  ],
  defaultFurniture: [
    { id: 'loveseat', catalogId: 'loveseat', x: 19.38, z: 28.25, rotation: -90 },
    { id: 'desk', catalogId: 'desk', x: 19.65, z: 21.05, rotation: -90 },
    { id: 'chair', catalogId: 'chair', x: 17.35, z: 21.05, rotation: -90 },
    { id: 'bookcase-1', catalogId: 'bookcase-1', x: 10.89, z: 23.15, rotation: 90 },
    { id: 'bookcase-2', catalogId: 'bookcase-2', x: 10.89, z: 31.68, rotation: 90 },
    { id: 'shoe-rack', catalogId: 'shoe-rack', x: 10.89, z: 2.6, rotation: 90 },
    { id: 'coffee-table', catalogId: 'coffee-table', x: 15.45, z: 28.25, rotation: -90 },
    { id: 'bed', catalogId: 'bed', x: 3.67, z: 25.32, rotation: 90 },
    { id: 'nightstand-1', catalogId: 'nightstand-1', x: 1.03, z: 22, rotation: 90 },
    { id: 'nightstand-2', catalogId: 'nightstand-2', x: 1.03, z: 28.6, rotation: 90 },
    { id: 'dresser', catalogId: 'dresser', x: 9.13, z: 24.0, rotation: -90 },
    { id: 'tall-dresser', catalogId: 'tall-dresser', x: 9.3, z: 27.25, rotation: -90 },
    { id: 'tv', catalogId: 'tv', x: 11.55, z: 28.25, rotation: 90 },
  ],
};
