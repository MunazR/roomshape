export type Point = [x: number, z: number];
export type FloorMaterial = 'wood' | 'tile' | 'concrete';
export type OpeningType = 'window' | 'door' | 'balcony-door';
export type FurnitureDimensions = [width: number, depth: number, height: number];
export type FixtureType = 'counter' | 'island' | 'stove' | 'sink' | 'dishwasher' | 'fridge' | 'washer-dryer' | 'bathtub' | 'toilet' | 'vanity' | 'linen-cabinet' | 'railing';
export const wallSides = ['South', 'North', 'West', 'East'] as const;

export interface RoomDraft {
  label: string;
  width: number;
  depth: number;
  material: FloorMaterial;
  x?: number;
  z?: number;
  openings?: { side: typeof wallSides[number]; type: OpeningType; offset: number; width: number }[];
}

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
  hinge?: 'start' | 'end';
  swing?: 'left' | 'right';
  panes?: number;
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
  dimensions?: FurnitureDimensions;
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
  roomDrafts?: RoomDraft[];
}
