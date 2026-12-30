export type Point = [x: number, z: number];
export type FloorMaterial = 'wood' | 'tile' | 'concrete';
export type OpeningType = 'window' | 'door' | 'balcony-door';
export type FixtureType = 'counter' | 'island' | 'stove' | 'sink' | 'dishwasher' | 'fridge' | 'washer-dryer' | 'bathtub' | 'toilet' | 'vanity' | 'railing';

export interface Room {
  id: string;
  label: string;
  dimensionText: string;
  vertices: Point[];
  material: FloorMaterial;
  labelAt?: Point;
}
export interface Opening {
  type: OpeningType;
  offset: number;
  width: number;
  bottom: number;
  height: number;
}
export interface Wall {
  start: Point;
  end: Point;
  thickness: number;
  height: number;
  openings?: Opening[];
}
export interface Fixture {
  type: FixtureType;
  at: Point;
  width: number;
  depth: number;
  rotation?: number;
}
export interface Placement {
  id: string;
  catalogId: string;
  x: number;
  z: number;
  rotation: number;
  hidden?: boolean;
}
export interface ApartmentPlan {
  id: string;
  name: string;
  building: string;
  unit: string;
  planCode: string;
  sqft: number;
  beds: number;
  baths: number;
  rent: number | null;
  listingUrl: string;
  wallHeight: number;
  rooms: Room[];
  walls: Wall[];
  fixtures: Fixture[];
  defaultFurniture: Placement[];
}
