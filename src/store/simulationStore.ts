import { create } from 'zustand';
import { Plate, Earthquake } from '../../shared/types.js';

interface SimulationState {
  plates: Plate[];
  previousPlatePositions: { [plateId: number]: { x: number; y: number } };
  earthquakes: Earthquake[];
  selectedPlateId: number | null;
  isSimulating: boolean;
  stressThreshold: number;
  stressAccumulation: { [plateId: number]: number };
  isDragging: boolean;
  dragOffset: { x: number; y: number };
  
  setPlates: (plates: Plate[]) => void;
  setEarthquakes: (earthquakes: Earthquake[]) => void;
  selectPlate: (id: number | null) => void;
  toggleSimulation: () => void;
  setStressThreshold: (threshold: number) => void;
  updatePlatePosition: (id: number, x: number, y: number) => void;
  addStress: (plateId: number, amount: number) => void;
  resetStress: (plateId: number) => void;
  addEarthquake: (earthquake: Earthquake) => void;
  setDragging: (dragging: boolean) => void;
  setDragOffset: (x: number, y: number) => void;
  resetSimulation: () => void;
}

export const useSimulationStore = create<SimulationState>((set) => ({
  plates: [],
  previousPlatePositions: {},
  earthquakes: [],
  selectedPlateId: null,
  isSimulating: false,
  stressThreshold: 50,
  stressAccumulation: {},
  isDragging: false,
  dragOffset: { x: 0, y: 0 },

  setPlates: (plates) => {
    const stressAccumulation: { [key: number]: number } = {};
    const previousPositions: { [key: number]: { x: number; y: number } } = {};
    plates.forEach((p) => {
      stressAccumulation[p.id] = 0;
      previousPositions[p.id] = { ...p.position };
    });
    set({ plates, stressAccumulation, previousPlatePositions: previousPositions });
  },

  setEarthquakes: (earthquakes) => set({ earthquakes }),

  selectPlate: (id) => set({ selectedPlateId: id }),

  toggleSimulation: () => set((state) => ({ isSimulating: !state.isSimulating })),

  setStressThreshold: (threshold) => set({ stressThreshold: threshold }),

  updatePlatePosition: (id, x, y) =>
    set((state) => {
      const currentPlate = state.plates.find((p) => p.id === id);
      const previousPositions = { ...state.previousPlatePositions };
      if (currentPlate) {
        previousPositions[id] = { ...currentPlate.position };
      }
      return {
        plates: state.plates.map((p) =>
          p.id === id ? { ...p, position: { x, y } } : p
        ),
        previousPlatePositions: previousPositions,
      };
    }),

  addStress: (plateId, amount) =>
    set((state) => ({
      stressAccumulation: {
        ...state.stressAccumulation,
        [plateId]: (state.stressAccumulation[plateId] || 0) + amount,
      },
    })),

  resetStress: (plateId) =>
    set((state) => ({
      stressAccumulation: {
        ...state.stressAccumulation,
        [plateId]: 0,
      },
    })),

  addEarthquake: (earthquake) =>
    set((state) => ({
      earthquakes: [earthquake, ...state.earthquakes],
    })),

  setDragging: (dragging) => set({ isDragging: dragging }),

  setDragOffset: (x, y) => set({ dragOffset: { x, y } }),

  resetSimulation: () =>
    set((state) => {
      const stressAccumulation: { [key: number]: number } = {};
      state.plates.forEach((p) => {
        stressAccumulation[p.id] = 0;
      });
      return {
        stressAccumulation,
        earthquakes: [],
        isSimulating: false,
        selectedPlateId: null,
      };
    }),
}));
