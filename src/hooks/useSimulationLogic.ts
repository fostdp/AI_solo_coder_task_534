import { useEffect, useCallback } from 'react';
import { useSimulationStore } from '../store/simulationStore.js';
import { createEarthquake } from '../services/api.js';
import { Plate } from '../../shared/types.js';

const STRESS_RATE = 0.5;
const MIN_MAGNITUDE = 2.0;
const MAX_MAGNITUDE = 8.5;
const CCD_SUBSTEPS = 5;
const COLLISION_STRESS_BOOST = 3.0;

interface Point {
  x: number;
  y: number;
}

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

  for (let step = 1; step <= CCD_SUBSTEPS; step++) {
    const t = step / CCD_SUBSTEPS;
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

export const useSimulationLogic = () => {
  const {
    plates,
    previousPlatePositions,
    stressThreshold,
    stressAccumulation,
    addStress,
    resetStress,
    addEarthquake,
  } = useSimulationStore();

  const calculateDistance = (plateA: Plate, plateB: Plate): number => {
    const dx = plateA.position.x - plateB.position.x;
    const dy = plateA.position.y - plateB.position.y;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const calculateStressIncrement = useCallback((distance: number): number => {
    const baseStress = STRESS_RATE;
    const distanceFactor = Math.max(0, 1 - distance / 200);
    return baseStress * distanceFactor;
  }, []);

  const triggerEarthquake = useCallback(
    async (plateId: number, stress: number) => {
      const plate = plates.find((p) => p.id === plateId);
      if (!plate) return;

      const magnitudeFactor = Math.min(stress / stressThreshold, 2);
      const magnitude = MIN_MAGNITUDE + (MAX_MAGNITUDE - MIN_MAGNITUDE) * (magnitudeFactor / 2) + (Math.random() - 0.5) * 1.5;
      const clampedMagnitude = Math.max(MIN_MAGNITUDE, Math.min(MAX_MAGNITUDE, magnitude));

      const depth = 10 + Math.random() * 60;

      const earthquake = {
        id: Date.now() + Math.random(),
        latitude: plate.position.y + (Math.random() - 0.5) * 30,
        longitude: plate.position.x + (Math.random() - 0.5) * 30,
        magnitude: clampedMagnitude,
        depth,
        stressAccumulated: stress,
        plateId,
        timestamp: new Date().toISOString(),
      };

      addEarthquake(earthquake);
      resetStress(plateId);

      try {
        await createEarthquake({
          latitude: earthquake.latitude,
          longitude: earthquake.longitude,
          magnitude: earthquake.magnitude,
          depth: earthquake.depth,
          stressAccumulated: earthquake.stressAccumulated,
          plateId: earthquake.plateId,
        });
      } catch (error) {
        console.error('Failed to save earthquake:', error);
      }
    },
    [plates, stressThreshold, addEarthquake, resetStress]
  );

  useEffect(() => {
    let animationFrameId: number;
    let lastTime = performance.now();

    const updateStress = (currentTime: number) => {
      const deltaTime = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      plates.forEach((plateA, indexA) => {
        let totalStressIncrement = 0;
        let hasCollision = false;

        plates.forEach((plateB, indexB) => {
          if (indexA !== indexB) {
            const prevPosA = previousPlatePositions[plateA.id] || plateA.position;
            const prevPosB = previousPlatePositions[plateB.id] || plateB.position;

            if (detectSweptCollision(plateA, prevPosA, plateB, prevPosB)) {
              hasCollision = true;
              totalStressIncrement += COLLISION_STRESS_BOOST;
            }

            const distance = calculateDistance(plateA, plateB);
            const stressIncrement = calculateStressIncrement(distance) * deltaTime * 60;
            totalStressIncrement += stressIncrement;
          }
        });

        if (totalStressIncrement > 0) {
          const currentStress = stressAccumulation[plateA.id] || 0;
          const newStress = currentStress + totalStressIncrement;

          addStress(plateA.id, totalStressIncrement);

          if (newStress >= stressThreshold) {
            triggerEarthquake(plateA.id, newStress);
          }
        }
      });

      animationFrameId = requestAnimationFrame(updateStress);
    };

    animationFrameId = requestAnimationFrame(updateStress);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [plates, previousPlatePositions, stressThreshold, stressAccumulation, calculateStressIncrement, addStress, triggerEarthquake]);

  return {
    calculateDistance,
    calculateStressIncrement,
  };
};
