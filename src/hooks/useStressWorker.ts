import { useEffect, useRef, useCallback, useState } from 'react';
import { Plate } from '../../shared/types.js';

interface WorkerPlate {
  id: number;
  boundary: { x: number; y: number }[];
  position: { x: number; y: number };
}

interface EarthquakeData {
  plateId: number;
  magnitude: number;
  latitude: number;
  longitude: number;
  depth: number;
  stressAccumulated: number;
}

interface WorkerResult {
  stressAccumulation: { [plateId: number]: number };
  collisions: number[];
  earthquakes: EarthquakeData[];
  fps: number;
}

const STRESS_WORKER_URL = new URL('../workers/stress.worker.ts', import.meta.url);

export function useStressWorker() {
  const workerRef = useRef<Worker | null>(null);
  const [isWorkerReady, setIsWorkerReady] = useState(false);
  const [workerMetrics, setWorkerMetrics] = useState({ fps: 0, lastUpdate: 0 });

  const stressUpdateHandlerRef = useRef<((result: {
    stressAccumulation: { [plateId: number]: number };
    collisions: number[];
  }) => void) | null>(null);

  const earthquakeHandlerRef = useRef<((earthquakes: EarthquakeData[]) => void) | null>(null);

  const initWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
    }

    try {
      const worker = new Worker(STRESS_WORKER_URL, {
        type: 'module',
      });

      worker.onmessage = (event) => {
        const { type, payload } = event.data;

        switch (type) {
          case 'STRESS_UPDATE':
            const now = performance.now();
            const fps = 1000 / (now - (workerMetrics.lastUpdate || now));
            setWorkerMetrics({ fps: Math.round(fps), lastUpdate: now });

            if (stressUpdateHandlerRef.current) {
              stressUpdateHandlerRef.current({
                stressAccumulation: payload.stressAccumulation,
                collisions: payload.collisions,
              });
            }
            break;

          case 'EARTHQUAKE_TRIGGERED':
            if (earthquakeHandlerRef.current) {
              earthquakeHandlerRef.current(payload.earthquakes);
            }
            break;
        }
      };

      worker.onerror = (error) => {
        console.error('Stress Worker error:', error);
      };

      workerRef.current = worker;
      setIsWorkerReady(true);
      console.log('Stress calculation worker initialized');

      return worker;
    } catch (error) {
      console.error('Failed to create stress worker:', error);
      return null;
    }
  }, []);

  const initializePlates = useCallback((plates: Plate[]) => {
    if (!workerRef.current) return;

    const workerPlates: WorkerPlate[] = plates.map((p) => ({
      id: p.id,
      boundary: p.boundary,
      position: p.position,
    }));

    workerRef.current.postMessage({
      type: 'INIT',
      payload: { plates: workerPlates },
    });
  }, []);

  const updatePlates = useCallback((plates: Plate[]) => {
    if (!workerRef.current) return;

    const workerPlates: WorkerPlate[] = plates.map((p) => ({
      id: p.id,
      boundary: p.boundary,
      position: p.position,
    }));

    workerRef.current.postMessage({
      type: 'UPDATE_PLATES',
      payload: { plates: workerPlates },
    });
  }, []);

  const startCalculation = useCallback(() => {
    if (!workerRef.current) return;

    workerRef.current.postMessage({
      type: 'CALCULATE_STRESS',
    });
  }, []);

  const stopCalculation = useCallback(() => {
    if (!workerRef.current) return;

    workerRef.current.postMessage({
      type: 'STOP',
    });
  }, []);

  const setStressUpdateHandler = useCallback((
    handler: (result: {
      stressAccumulation: { [plateId: number]: number };
      collisions: number[];
    }) => void
  ) => {
    stressUpdateHandlerRef.current = handler;
  }, []);

  const setEarthquakeHandler = useCallback((
    handler: (earthquakes: EarthquakeData[]) => void
  ) => {
    earthquakeHandlerRef.current = handler;
  }, []);

  useEffect(() => {
    const worker = initWorker();

    return () => {
      if (worker) {
        worker.terminate();
        setIsWorkerReady(false);
        console.log('Stress calculation worker terminated');
      }
    };
  }, [initWorker]);

  return {
    isWorkerReady,
    workerFps: workerMetrics.fps,
    initializePlates,
    updatePlates,
    startCalculation,
    stopCalculation,
    setStressUpdateHandler,
    setEarthquakeHandler,
  };
}
