import React from 'react';
import { Activity, BarChart3, AlertTriangle } from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore.js';

const DataPanel: React.FC = () => {
  const { earthquakes, stressAccumulation, stressThreshold } = useSimulationStore();

  const recentEarthquakes = earthquakes.slice(0, 10);
  const magnitudeDistribution = earthquakes.reduce(
    (acc, eq) => {
      const mag = Math.floor(eq.magnitude);
      acc[mag] = (acc[mag] || 0) + 1;
      return acc;
    },
    {} as { [key: number]: number }
  );

  const maxCount = Math.max(...Object.values(magnitudeDistribution), 1);
  const totalStress = Object.values(stressAccumulation).reduce((a, b) => a + b, 0);
  const avgStress = Object.keys(stressAccumulation).length > 0
    ? totalStress / Object.keys(stressAccumulation).length
    : 0;

  return (
    <div className="bg-slate-800 bg-opacity-90 rounded-xl p-5 text-white shadow-xl h-full overflow-y-auto">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-orange-400">
        <BarChart3 size={24} />
        数据统计
      </h2>

      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="bg-slate-700 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-cyan-400">{earthquakes.length}</div>
          <div className="text-xs text-gray-400">总地震数</div>
        </div>
        <div className="bg-slate-700 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-orange-400">
            {earthquakes.length > 0
              ? Math.max(...earthquakes.map((e) => e.magnitude)).toFixed(1)
              : '0.0'}
          </div>
          <div className="text-xs text-gray-400">最大震级</div>
        </div>
        <div className="bg-slate-700 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-yellow-400">{avgStress.toFixed(1)}</div>
          <div className="text-xs text-gray-400">平均应力</div>
        </div>
        <div className="bg-slate-700 rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-green-400">{stressThreshold}</div>
          <div className="text-xs text-gray-400">应力阈值</div>
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-sm font-semibold mb-3 text-gray-300 flex items-center gap-2">
          <Activity size={16} />
          震级分布
        </h3>
        <div className="bg-slate-700 rounded-lg p-4">
          <div className="space-y-2">
            {[2, 3, 4, 5, 6, 7, 8].map((mag) => {
              const count = magnitudeDistribution[mag] || 0;
              const percentage = (count / maxCount) * 100;
              const colors = ['#22c55e', '#84cc16', '#eab308', '#f59e0b', '#f97316', '#ef4444', '#dc2626'];
              const colorIndex = Math.min(mag - 2, colors.length - 1);

              return (
                <div key={mag} className="flex items-center gap-2">
                  <span className="w-8 text-xs text-gray-400">M{mag}</span>
                  <div className="flex-1 bg-slate-800 rounded-full h-4 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: colors[colorIndex],
                      }}
                    />
                  </div>
                  <span className="w-6 text-xs text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-3 text-gray-300 flex items-center gap-2">
          <AlertTriangle size={16} />
          最近地震记录
        </h3>
        {recentEarthquakes.length === 0 ? (
          <div className="bg-slate-700 rounded-lg p-6 text-center text-gray-400 text-sm">
            暂无地震记录
            <br />
            拖动板块积累应力以触发地震
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {recentEarthquakes.map((eq, index) => {
              const severityColor =
                eq.magnitude >= 7
                  ? 'bg-red-500'
                  : eq.magnitude >= 5
                  ? 'bg-orange-500'
                  : eq.magnitude >= 4
                  ? 'bg-yellow-500'
                  : 'bg-green-500';

              return (
                <div
                  key={eq.id}
                  className={`bg-slate-700 rounded-lg p-3 border-l-4 ${
                    index === 0 ? 'border-orange-400' : 'border-transparent'
                  }`}
                  style={{
                    animation: index === 0 ? 'pulse 2s infinite' : 'none',
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <div className={`w-6 h-6 ${severityColor} rounded-full flex items-center justify-center text-xs font-bold`}>
                        {eq.magnitude.toFixed(1)}
                      </div>
                      <span className="text-sm font-medium">M{eq.magnitude.toFixed(1)} 地震</span>
                    </div>
                    <span className="text-xs text-gray-400">
                      {new Date(eq.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="flex gap-4 text-xs text-gray-400">
                    <span>位置: ({eq.latitude.toFixed(0)}, {eq.longitude.toFixed(0)})</span>
                    <span>深度: {eq.depth}km</span>
                    <span>应力: {eq.stressAccumulated.toFixed(1)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
      `}</style>
    </div>
  );
};

export default DataPanel;
