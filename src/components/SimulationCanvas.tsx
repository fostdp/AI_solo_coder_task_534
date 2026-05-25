import React, { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import { useSimulationStore } from '../store/simulationStore.js';
import { useStressWorker } from '../hooks/useStressWorker.js';
import { createEarthquake } from '../services/api.js';
import { 
  BubbleScaler, 
  createResponsiveBubbleScaler,
  calculateColorByMagnitude,
  calculateGlowIntensity
} from '../utils/visualization.js';

interface Props {
  width?: number;
  height?: number;
}

const SimulationCanvas: React.FC<Props> = ({ width = 800, height = 600 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const [fps, setFps] = useState(0);
  const [workerFps, setWorkerFps] = useState(0);

  const {
    plates,
    earthquakes,
    selectedPlateId,
    stressAccumulation,
    isDragging,
    dragOffset,
    selectPlate,
    updatePlatePosition,
    addStress,
    resetStress,
    addEarthquake,
    setDragging,
    setDragOffset,
  } = useSimulationStore();

  const {
    isWorkerReady,
    workerFps: workerFpsValue,
    initializePlates,
    updatePlates,
    startCalculation,
    stopCalculation,
    setStressUpdateHandler,
    setEarthquakeHandler,
  } = useStressWorker();

  const scale = 2.5;
  const centerX = width / 2;
  const centerY = height / 2;

  const worldToCanvas = (x: number, y: number) => ({
    x: centerX + x * scale,
    y: centerY + y * scale,
  });

  const canvasToWorld = (x: number, y: number) => ({
    x: (x - centerX) / scale,
    y: (y - centerY) / scale,
  });

  const isPointInPolygon = (point: { x: number; y: number }, polygon: { x: number; y: number }[]) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, yi = polygon[i].y;
      const xj = polygon[j].x, yj = polygon[j].y;

      const intersect =
        yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const getPlateAtPosition = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const worldPos = canvasToWorld(x, y);

      for (let i = plates.length - 1; i >= 0; i--) {
        const plate = plates[i];
        const boundary = plate.boundary.map((p) => ({
          x: p.x + plate.position.x,
          y: p.y + plate.position.y,
        }));
        if (isPointInPolygon(worldPos, boundary)) {
          return plate;
        }
      }
      return null;
    },
    [plates]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const plate = getPlateAtPosition(e.clientX, e.clientY);
      if (plate) {
        selectPlate(plate.id);
        setDragging(true);

        const canvas = canvasRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const mousePos = canvasToWorld(e.clientX - rect.left, e.clientY - rect.top);
          setDragOffset(mousePos.x - plate.position.x, mousePos.y - plate.position.y);
        }
      }
    },
    [getPlateAtPosition, selectPlate, setDragging, setDragOffset]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging || selectedPlateId === null) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const mousePos = canvasToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const newX = mousePos.x - dragOffset.x;
      const newY = mousePos.y - dragOffset.y;

      updatePlatePosition(selectedPlateId, newX, newY);
    },
    [isDragging, selectedPlateId, dragOffset, updatePlatePosition]
  );

  const handleMouseUp = useCallback(() => {
    setDragging(false);
  }, [setDragging]);

  useEffect(() => {
    if (isWorkerReady && plates.length > 0) {
      initializePlates(plates);
      startCalculation();
    }

    return () => {
      stopCalculation();
    };
  }, [isWorkerReady, plates.length, initializePlates, startCalculation, stopCalculation]);

  useEffect(() => {
    if (isDragging && isWorkerReady) {
      updatePlates(plates);
    }
  }, [plates, isDragging, isWorkerReady, updatePlates]);

  useEffect(() => {
    if (!isWorkerReady) return;

    setStressUpdateHandler((result) => {
      Object.entries(result.stressAccumulation).forEach(([plateId, stress]) => {
        addStress(parseInt(plateId), stress - (stressAccumulation[parseInt(plateId)] || 0));
      });
    });

    setEarthquakeHandler(async (earthquakeDataList) => {
      for (const eqData of earthquakeDataList) {
        const plate = plates.find((p) => p.id === eqData.plateId);
        if (plate) {
          const earthquake = {
            id: Date.now() + Math.random(),
            latitude: eqData.latitude,
            longitude: eqData.longitude,
            magnitude: eqData.magnitude,
            depth: eqData.depth,
            stressAccumulated: eqData.stressAccumulated,
            plateId: eqData.plateId,
            timestamp: new Date().toISOString(),
          };

          addEarthquake(earthquake);
          resetStress(eqData.plateId);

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
        }
      }
    });
  }, [isWorkerReady, plates, stressAccumulation, addStress, addEarthquake, resetStress, setStressUpdateHandler, setEarthquakeHandler]);

  useEffect(() => {
    setWorkerFps(workerFpsValue);
  }, [workerFpsValue]);

  const bubbleScaler = useMemo(() => {
    const scaler = createResponsiveBubbleScaler(width, height);
    if (earthquakes.length > 0) {
      scaler.updateData(earthquakes.map(e => e.magnitude));
    }
    return scaler;
  }, [width, height, earthquakes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameCount = 0;
    let lastFpsUpdate = performance.now();

    const draw = () => {
      frameCount++;
      const now = performance.now();
      if (now - lastFpsUpdate >= 1000) {
        setFps(frameCount);
        frameCount = 0;
        lastFpsUpdate = now;
      }

      ctx.fillStyle = '#0a1628';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(100, 150, 200, 0.1)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y <= height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      plates.forEach((plate) => {
        const stress = stressAccumulation[plate.id] || 0;
        const stressRatio = Math.min(stress / 100, 1);

        ctx.save();
        ctx.beginPath();

        plate.boundary.forEach((point, index) => {
          const canvasPos = worldToCanvas(
            point.x + plate.position.x,
            point.y + plate.position.y
          );
          if (index === 0) {
            ctx.moveTo(canvasPos.x, canvasPos.y);
          } else {
            ctx.lineTo(canvasPos.x, canvasPos.y);
          }
        });
        ctx.closePath();

        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, plate.color);
        gradient.addColorStop(1, `${plate.color}dd`);
        ctx.fillStyle = gradient;
        ctx.globalAlpha = 0.6 + stressRatio * 0.3;
        ctx.fill();

        ctx.strokeStyle = stressRatio > 0.5 ? '#ff6b35' : '#64b5f6';
        ctx.lineWidth = selectedPlateId === plate.id ? 4 : 2;
        ctx.shadowColor = selectedPlateId === plate.id ? '#ffffff' : plate.color;
        ctx.shadowBlur = selectedPlateId === plate.id ? 20 : 10;
        ctx.globalAlpha = 1;
        ctx.stroke();

        if (stressRatio > 0) {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(255, 107, 53, ${stressRatio})`;
          ctx.lineWidth = 1 + stressRatio * 3;
          ctx.setLineDash([5, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.restore();

        const center = worldToCanvas(plate.position.x, plate.position.y);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.arc(center.x, center.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      const sortedEarthquakes = [...earthquakes]
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 50);

      sortedEarthquakes.forEach((eq) => {
        const pos = worldToCanvas(eq.longitude, eq.latitude);
        const age = Date.now() - new Date(eq.timestamp).getTime();
        
        const bubbleSize = bubbleScaler.calculateAdaptiveRadius(
          eq.magnitude,
          width,
          height,
          sortedEarthquakes.length
        );
        
        const bubbleColor = calculateColorByMagnitude(eq.magnitude);
        const glowIntensity = calculateGlowIntensity(eq.magnitude);
        
        const fadeProgress = Math.min(age / 30000, 1);
        const alpha = 1 - fadeProgress * 0.5;
        
        const rippleProgress = Math.min(age / 1500, 1);
        const rippleSize = bubbleSize * (1 + rippleProgress * 1.5);
        
        if (rippleProgress < 1 && alpha > 0.3) {
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, rippleSize, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 107, 53, ${(1 - rippleProgress) * alpha})`;
          ctx.lineWidth = 1 + rippleProgress;
          ctx.stroke();
        }

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, bubbleSize, 0, Math.PI * 2);
        ctx.fillStyle = bubbleColor;
        ctx.shadowColor = '#ff6b35';
        ctx.shadowBlur = glowIntensity;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;

        if (bubbleSize >= 8) {
          ctx.fillStyle = '#ffffff';
          ctx.font = `bold ${Math.max(9, bubbleSize * 0.4)}px Arial`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.globalAlpha = alpha;
          ctx.fillText(`M${eq.magnitude.toFixed(1)}`, pos.x, pos.y);
          ctx.globalAlpha = 1;
        }
      });

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [plates, earthquakes, selectedPlateId, stressAccumulation, width, height, bubbleScaler]);

  return (
    <div className="relative rounded-xl overflow-hidden shadow-2xl">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="cursor-grab active:cursor-grabbing"
        style={{ background: 'linear-gradient(135deg, #0a1628 0%, #1a2744 100%)' }}
      />
      <div className="absolute top-4 right-4 bg-black bg-opacity-70 text-white text-xs px-3 py-2 rounded-lg">
        <p className="flex items-center gap-2">
          <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse"></span>
          主线程 FPS: {fps}
        </p>
        <p className="flex items-center gap-2 mt-1">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
          Worker FPS: {workerFps}
        </p>
        {!isWorkerReady && (
          <p className="text-yellow-400 mt-1">Worker初始化中...</p>
        )}
      </div>
      <div className="absolute bottom-4 left-4 text-white text-sm bg-black bg-opacity-50 px-3 py-2 rounded-lg">
        <p>🖱️ 拖动板块模拟运动</p>
        <p>🔴 红色边界表示高应力区域</p>
        <p className="text-cyan-400 mt-1">⚡ Web Worker异步计算中</p>
      </div>
    </div>
  );
};

export default SimulationCanvas;
