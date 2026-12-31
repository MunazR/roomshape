import type { FurnitureDimensions } from '../types/apartment';

export interface FurnitureItem {
  id: string;
  name: string;
  shortName: string;
  group: 'Living' | 'Entry' | 'Bedroom';
  dimensions: FurnitureDimensions;
  model: 'loveseat' | 'desk' | 'chair' | 'bookcase' | 'shoe-rack' | 'coffee-table' | 'bed' | 'nightstand' | 'dresser' | 'tall-dresser' | 'tv';
}

export const catalog: FurnitureItem[] = [
  { id: 'loveseat', name: 'Loveseat (Suede Tan)', shortName: 'Suede loveseat', group: 'Living', dimensions: [64, 35, 33], model: 'loveseat' },
  { id: 'desk', name: '60″ White Desk + Dual 27″ Monitors', shortName: 'Desk & monitors', group: 'Living', dimensions: [60, 28, 30], model: 'desk' },
  { id: 'chair', name: 'Computer Chair', shortName: 'Computer chair', group: 'Living', dimensions: [24, 24, 38], model: 'chair' },
  { id: 'bookcase-1', name: 'Bookshelf #1', shortName: 'Bookshelf 01', group: 'Living', dimensions: [31.5, 11.5, 79], model: 'bookcase' },
  { id: 'bookcase-2', name: 'Bookshelf #2', shortName: 'Bookshelf 02', group: 'Living', dimensions: [31.5, 11.5, 79], model: 'bookcase' },
  { id: 'shoe-rack', name: 'IKEA BRUSALI shoe cabinet', shortName: 'BRUSALI shoe cabinet', group: 'Entry', dimensions: [24, 11.75, 51.1], model: 'shoe-rack' },
  { id: 'coffee-table', name: 'Coffee Table', shortName: 'Coffee table', group: 'Living', dimensions: [44, 24, 17], model: 'coffee-table' },
  { id: 'bed', name: 'Queen Bed (Casper Metal Frame & Box)', shortName: 'Casper queen bed', group: 'Bedroom', dimensions: [62, 82, 24], model: 'bed' },
  { id: 'nightstand-1', name: 'IKEA MALM Nightstand #1', shortName: 'MALM nightstand 01', group: 'Bedroom', dimensions: [15.75, 19, 21.6], model: 'nightstand' },
  { id: 'nightstand-2', name: 'IKEA MALM Nightstand #2', shortName: 'MALM nightstand 02', group: 'Bedroom', dimensions: [15.75, 19, 21.6], model: 'nightstand' },
  { id: 'dresser', name: 'IKEA MALM 4-Drawer Dresser', shortName: 'MALM 4-drawer dresser', group: 'Bedroom', dimensions: [31.5, 19, 39.4], model: 'dresser' },
  { id: 'tall-dresser', name: 'IKEA 5-Drawer Tall Dresser (KULLEN size)', shortName: 'IKEA 5-drawer dresser', group: 'Bedroom', dimensions: [27.5, 15.75, 44.1], model: 'tall-dresser' },
  { id: 'tv', name: '55″ TV on Rolling TV Stand', shortName: '55″ TV & rolling stand', group: 'Living', dimensions: [49, 24, 60], model: 'tv' },
];

export const furnitureById = new Map(catalog.map(item => [item.id, item]));
