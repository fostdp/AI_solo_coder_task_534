export interface Plate {
  id: number;
  name: string;
  nameCn: string;
  color: string;
  boundary: { x: number; y: number }[];
  position: { x: number; y: number };
  velocity: { x: number; y: number };
}

export interface Earthquake {
  id: number;
  latitude: number;
  longitude: number;
  magnitude: number;
  depth: number;
  stressAccumulated: number;
  plateId: number;
  timestamp: string;
}

export interface StressHistory {
  id: number;
  plateId: number;
  stressValue: number;
  timestamp: string;
}

export interface EarthquakeRequest {
  latitude: number;
  longitude: number;
  magnitude: number;
  depth: number;
  stressAccumulated: number;
  plateId: number;
}

export interface StressHistoryRequest {
  plateId: number;
  stressValue: number;
}
