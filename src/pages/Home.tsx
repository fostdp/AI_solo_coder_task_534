import React, { useEffect, useState } from 'react';
import SimulationCanvas from '../components/SimulationCanvas.js';
import ControlPanel from '../components/ControlPanel.js';
import DataPanel from '../components/DataPanel.js';
import { useSimulationStore } from '../store/simulationStore.js';
import { useSimulationLogic } from '../hooks/useSimulationLogic.js';
import { fetchPlates, fetchEarthquakes } from '../services/api.js';
import { Earthquake } from '../../shared/types.js';

const Home: React.FC = () => {
  const { setPlates, setEarthquakes } = useSimulationStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useSimulationLogic();

  useEffect(() => {
    const loadData = async () => {
      try {
        const [platesData, earthquakesData] = await Promise.all([
          fetchPlates(),
          fetchEarthquakes().catch(() => [] as Earthquake[]),
        ]);
        setPlates(platesData);
        setEarthquakes(earthquakesData);
        setLoading(false);
      } catch (err) {
        console.error('Failed to load data:', err);
        setError('加载数据失败，请刷新页面重试');
        setLoading(false);
      }
    };

    loadData();
  }, [setPlates, setEarthquakes]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-center">
          <div className="w-16 h-16 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-lg">加载中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-center">
          <p className="text-red-400 text-lg mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg transition-colors"
          >
            刷新页面
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 p-4">
      <header className="text-center mb-6">
        <h1 className="text-3xl font-bold text-white mb-2">
          🌍 板块构造与地震带模拟
        </h1>
        <p className="text-gray-400">
          拖动板块模拟构造运动，观察应力积累与地震触发过程
        </p>
      </header>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[280px_1fr_300px] gap-4">
        <div className="lg:col-span-1 order-2 lg:order-1">
          <ControlPanel />
        </div>

        <div className="lg:col-span-1 order-1 lg:order-2 flex justify-center">
          <SimulationCanvas width={800} height={600} />
        </div>

        <div className="lg:col-span-1 order-3">
          <DataPanel />
        </div>
      </div>

      <footer className="text-center mt-8 text-gray-500 text-sm">
        <p>板块构造模拟器 - 用于教育目的的交互式演示</p>
      </footer>
    </div>
  );
};

export default Home;
