/// <reference lib="webworker" />

interface Point {
  x: number;
  y: number;
}

interface Plate {
  id: number;
  boundary: Point[];
  position: Point;
}

interface WorkerMessage {
  type: 'INIT' | 'UPDATE_PLATES' | 'CALCULATE_STRESS' | 'STOP';
  payload?: any;
}

interface WorkerResult {
  type: 'STRESS_UPDATE' | 'COLLISION_DETECTED' | 'EARTHQUAKE_TRIGGERED';
  payload: any;
}

const STRESS_RATE = 0.5;
const COLLISION_STRESS_BOOST = 3.0;
const STRESS_THRESHOLD = 50;
const MIN_MAGNITUDE = 2.0;
const MAX_MAGNITUDE = 8.5;

let plates: Plate[] = [];
let stressAccumulation: { [plateId: number]: number } = {};
let isRunning = false;
let animationFrameId: number | null = null;
let lastTime = performance.now();

function cross(o: Point, a: Point, b: Point): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function lineSegmentsIntersect(p1: Point, p2: Point, p3: Point, p4: Point): boolean {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);

  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
      ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }

  return false;
}

function isPointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getTransformedBoundary(plate: Plate, offset?: Point): Point[] {
  const baseOffset = offset || plate.position;
  return plate.boundary.map((p) => ({
    x: p.x + baseOffset.x,
    y: p.y + baseOffset.y,
  }));
}

function detectPolygonIntersection(boundaryA: Point[], boundaryB: Point[]): boolean {
  for (const point of boundaryA) {
    if (isPointInPolygon(point, boundaryB)) {
      return true;
    }
  }
  for (const point of boundaryB) {
    if (isPointInPolygon(point, boundaryA)) {
      return true;
    }
  }
  for (let i = 0; i < boundaryA.length; i++) {
    const p1 = boundaryA[i];
    const p2 = boundaryA[(i + 1) % boundaryA.length];
    for (let j = 0; j < boundaryB.length; j++) {
      const p3 = boundaryB[j];
      const p4 = boundaryB[(j + 1) % boundaryB.length];
      if (lineSegmentsIntersect(p1, p2, p3, p4)) {
        return true;
      }
    }
  }
  return false;
}

function detectSweptCollision(
  plateA: Plate,
  prevPosA: Point,
  plateB: Plate,
  prevPosB: Point
): boolean {
  const boundaryA = getTransformedBoundary(plateA);
  const boundaryB = getTransformedBoundary(plateB);

  if (detectPolygonIntersection(boundaryA, boundaryB)) {
    return true;
  }

  const deltaA = {
    x: plateA.position.x - prevPosA.x,
    y: plateA.position.y - prevPosA.y,
  };
  const deltaB = {
    x: plateB.position.x - prevPosB.x,
    y: plateB.position.y - prevPosB.y,
  };

  const maxDelta = Math.max(
    Math.abs(deltaA.x),
    Math.abs(deltaA.y),
    Math.abs(deltaB.x),
    Math.abs(deltaB.y)
  );

  if (maxDelta < 1) {
    return false;
  }

  const subSteps = Math.min(10, Math.max(5, Math.ceil(maxDelta / 2)));

  for (let step = 1; step <= subSteps; step++) {
    const t = step / subSteps;
    const interpolatedPosA = {
      x: prevPosA.x + deltaA.x * t,
      y: prevPosA.y + deltaA.y * t,
    };
    const interpolatedPosB = {
      x: prevPosB.x + deltaB.x * t,
      y: prevPosB.y + deltaB.y * t,
    };

    const interpolatedBoundaryA = getTransformedBoundary(plateA, interpolatedPosA);
    const interpolatedBoundaryB = getTransformedBoundary(plateB, interpolatedPosB);

    if (detectPolygonIntersection(interpolatedBoundaryA, interpolatedBoundaryB)) {
      return true;
    }
  }

  return false;
}

function calculateDistance(plateA: Plate, plateB: Plate): number {
  const dx = plateA.position.x - plateB.position.x;
  const dy = plateA.position.y - plateB.position.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function calculateMagnitude(stress: number): number {
  const stressRatio = stress / STRESS_THRESHOLD;
  const clampedRatio = Math.min(Math.max(stressRatio, 0.5), 3);
  const baseMagnitude = MIN_MAGNITUDE + (clampedRatio - 0.5) * ((MAX_MAGNITUDE - MIN_MAGNITUDE) / 2.5);
  const randomFactor = (Math.random() - 0.5) * 0.8;
  return Math.max(MIN_MAGNITUDE, Math.min(MAX_MAGNITUDE, baseMagnitude + randomFactor));
}

let previousPlatePositions: { [plateId: number]: Point } = {};

function updateStress(): void {
  if (!isRunning || plates.length < 2) return;

  const currentTime = performance.now();
  const deltaTime = (currentTime - lastTime) / 1000;
  lastTime = currentTime;

  const newStressAccumulation: { [plateId: number]: number } = { ...stressAccumulation };
  const collisions: number[] = [];
  const earthquakes: any[] = [];

  plates.forEach((plateA, indexA) => {
    let totalStressIncrement = 0;
    const prevPosA = previousPlatePositions[plateA.id] || plateA.position;

    plates.forEach((plateB, indexB) => {
      if (indexA !== indexB) {
        const prevPosB = previousPlatePositions[plateB.id] || plateB.position;

        if (detectSweptCollision(plateA, prevPosA, plateB, prevPosB)) {
          if (!collisions.includes(plateA.id)) collisions.push(plateA.id);
          if (!collisions.includes(plateB.id)) collisions.push(plateB.id);
          totalStressIncrement += COLLISION_STRESS_BOOST;
        }

        const distance = calculateDistance(plateA, plateB);
        const distanceFactor = Math.max(0, 1 - distance / 200);
        const stressIncrement = STRESS_RATE * distanceFactor * deltaTime * 60;
        totalStressIncrement += stressIncrement;
      }
    });

    if (totalStressIncrement > 0) {
      const currentStress = newStressAccumulation[plateA.id] || 0;
      const newStress = currentStress + totalStressIncrement;
      newStressAccumulation[plateA.id] = newStress;

      if (newStress >= STRESS_THRESHOLD) {
        const magnitude = calculateMagnitude(newStress);
        earthquakes.push({
          plateId: plateA.id,
          magnitude,
          latitude: plateA.position.y + (Math.random() - 0.5) * 30,
          longitude: plateA.position.x + (Math.random() - 0.5) * 30,
          depth: 10 + Math.random() * 60,
          stressAccumulated: newStress,
        });
        newStressAccumulation[plateA.id] = 0;
      }
    }
  });

  plates.forEach((plate) => {
    previousPlatePositions[plate.id] = { ...plate.position };
  });

  stressAccumulation = newStressAccumulation;

  postMessage({
    type: 'STRESS_UPDATE',
    payload: {
      stressAccumulation,
      collisions,
      timestamp: currentTime,
    },
  } as WorkerResult);

  if (earthquakes.length > 0) {
    postMessage({
      type: 'EARTHQUAKE_TRIGGERED',
      payload: {
        earthquakes,
        timestamp: currentTime,
      },
    } as WorkerResult);
  }

  animationFrameId = requestAnimationFrame(updateStress);
}

self.onmessage = (event: MessageEvent<WorkerMessage>) => {
  const { type, payload } = event.data;

  switch (type) {
    case 'INIT':
      plates = payload.plates || [];
      stressAccumulation = {};
      previousPlatePositions = {};
      plates.forEach((plate) => {
        stressAccumulation[plate.id] = 0;
        previousPlatePositions[plate.id] = { ...plate.position };
      });
      break;

    case 'UPDATE_PLATES':
      plates = payload.plates || [];
      break;

    case 'CALCULATE_STRESS':
      if (!isRunning) {
        isRunning = true;
        lastTime = performance.now();
        updateStress();
      }
      break;

    case 'STOP':
      isRunning = false;
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      break;
  }
};

export {};
