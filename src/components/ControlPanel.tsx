import React from 'react';
import { Play, Pause, RotateCcw, Globe } from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore.js';

const ControlPanel: React.FC = () => {
  const {
    plates,
    selectedPlateId,
    isSimulating,
    stressThreshold,
    stressAccumulation,
    selectPlate,
    toggleSimulation,
    setStressThreshold,
    resetSimulation,
  } = useSimulationStore();

  const selectedPlate = plates.find((p) => p.id === selectedPlateId);

  return (
    <div className="bg-slate-800 bg-opacity-90 rounded-xl p-5 text-white shadow-xl h-full">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-cyan-400">
        <Globe size={24} />
        控制面板
      </h2>

      <div className="mb-6">
        <h3 className="text-sm font-semibold mb-3 text-gray-300">模拟控制</h3>
        <div className="flex gap-2">
          <button
            onClick={toggleSimulation}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
              isSimulating
                ? 'bg-orange-500 hover:bg-orange-600'
                : 'bg-cyan-500 hover:bg-cyan-600'
            }`}
          >
            {isSimulating ? <Pause size={18} /> : <Play size={18} />}
            {isSimulating ? '暂停' : '开始'}
          </button>
          <button
            onClick={resetSimulation}
            className="px-4 py-2 bg-gray-600 hover:bg-gray-500 rounded-lg font-medium transition-all flex items-center gap-2"
          >
            <RotateCcw size={18} />
            重置
          </button>
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-sm font-semibold mb-3 text-gray-300">应力阈值</h3>
        <input
          type="range"
          min="20"
          max="100"
          value={stressThreshold}
          onChange={(e) => setStressThreshold(Number(e.target.value))}
          className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-cyan-500"
        />
        <div className="flex justify-between text-xs text-gray-400 mt-1">
          <span>20</span>
          <span className="text-cyan-400 font-bold">{stressThreshold}</span>
          <span>100</span>
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-sm font-semibold mb-3 text-gray-300">选择板块</h3>
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {plates.map((plate) => {
            const stress = stressAccumulation[plate.id] || 0;
            const isSelected = selectedPlateId === plate.id;
            const stressRatio = Math.min(stress / stressThreshold, 1);

            return (
              <button
                key={plate.id}
                onClick={() => selectPlate(isSelected ? null : plate.id)}
                className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                  isSelected
                    ? 'bg-cyan-600 ring-2 ring-cyan-400'
                    : 'bg-gray-700 hover:bg-gray-600'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-sm">{plate.nameCn}</span>
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: plate.color }}
                  />
                </div>
                <div className="w-full bg-gray-800 rounded-full h-1.5">
                  <div
                    className="h-1.5 rounded-full transition-all"
                    style={{
                      width: `${stressRatio * 100}%`,
                      backgroundColor:
                        stressRatio >= 1 ? '#ef4444' : stressRatio > 0.5 ? '#f59e0b' : '#22c55e',
                    }}
                  />
                </div>
                <div className="text-xs text-gray-400 mt-1">
                  应力: {stress.toFixed(1)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {selectedPlate && (
        <div className="bg-gray-700 rounded-lg p-4">
          <h3 className="text-sm font-semibold mb-3 text-cyan-400">
            {selectedPlate.nameCn}
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">名称</span>
              <span>{selectedPlate.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">位置 X</span>
              <span>{selectedPlate.position.x.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">位置 Y</span>
              <span>{selectedPlate.position.y.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">应力值</span>
              <span className="text-orange-400 font-bold">
                {(stressAccumulation[selectedPlate.id] || 0).toFixed(1)}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 p-3 bg-slate-700 rounded-lg text-xs text-gray-300">
        <p className="mb-1">💡 使用提示：</p>
        <ul className="list-disc list-inside space-y-1">
          <li>点击并拖动板块模拟构造运动</li>
          <li>板块越接近，应力积累越快</li>
          <li>应力超过阈值会触发地震</li>
        </ul>
      </div>
    </div>
  );
};

export default ControlPanel;
