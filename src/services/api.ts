import { Plate, Earthquake, EarthquakeRequest } from '../../shared/types.js';

const API_BASE = '/api';

export async function fetchPlates(): Promise<Plate[]> {
  const response = await fetch(`${API_BASE}/plates`);
  if (!response.ok) {
    throw new Error('Failed to fetch plates');
  }
  return response.json();
}

export async function fetchPlateById(id: number): Promise<Plate> {
  const response = await fetch(`${API_BASE}/plates/${id}`);
  if (!response.ok) {
    throw new Error('Failed to fetch plate');
  }
  return response.json();
}

export async function updatePlatePosition(id: number, x: number, y: number): Promise<void> {
  const response = await fetch(`${API_BASE}/plates/${id}/position`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ x, y }),
  });
  if (!response.ok) {
    throw new Error('Failed to update plate position');
  }
}

export async function fetchEarthquakes(limit: number = 50): Promise<Earthquake[]> {
  const response = await fetch(`${API_BASE}/earthquakes?limit=${limit}`);
  if (!response.ok) {
    throw new Error('Failed to fetch earthquakes');
  }
  return response.json();
}

export async function createEarthquake(data: EarthquakeRequest): Promise<number> {
  const response = await fetch(`${API_BASE}/earthquakes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error('Failed to create earthquake');
  }
  const result = await response.json();
  return result.id;
}

export async function fetchStressHistory(plateId?: number, limit: number = 100) {
  let url = `${API_BASE}/earthquakes/stress-history?limit=${limit}`;
  if (plateId !== undefined) {
    url += `&plateId=${plateId}`;
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Failed to fetch stress history');
  }
  return response.json();
}

export async function addStressHistory(plateId: number, stressValue: number): Promise<number> {
  const response = await fetch(`${API_BASE}/earthquakes/stress-history`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ plateId, stressValue }),
  });
  if (!response.ok) {
    throw new Error('Failed to add stress history');
  }
  const result = await response.json();
  return result.id;
}
