import { Plate } from '../../shared/types.js';

interface StressTestResult {
  distance: number;
  stressPerSecond: number;
  earthquakeCount: number;
  avgMagnitude: number;
}

export function calculateDistance(plateA: Plate, plateB: Plate): number {
  const dx = plateA.position.x - plateB.position.x;
  const dy = plateA.position.y - plateB.position.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function calculateStressIncrement(distance: number, baseStress: number = 0.5): number {
  const distanceFactor = Math.max(0, 1 - distance / 200);
  return baseStress * distanceFactor;
}

export function calculateMagnitude(stress: number, threshold: number): number {
  const stressRatio = stress / threshold;
  const clampedRatio = Math.min(Math.max(stressRatio, 0.5), 3);
  const baseMagnitude = 2 + (clampedRatio - 0.5) * 2.6;
  const randomFactor = (Math.random() - 0.5) * 0.8;
  return Math.max(2, Math.min(8.5, baseMagnitude + randomFactor));
}

export function testStressDistanceCorrelation() {
  console.log('\n=== 测试应力积累与距离的相关性 ===');
  
  const testPlate: Plate = {
    id: 1,
    name: 'Test Plate',
    nameCn: '测试板块',
    color: '#ff0000',
    boundary: [],
    position: { x: 0, y: 0 },
    velocity: { x: 0, y: 0 }
  };

  const distances = [300, 200, 150, 100, 50, 20, 10];
  const results: StressTestResult[] = [];

  distances.forEach(distance => {
    const movingPlate: Plate = {
      ...testPlate,
      id: 2,
      position: { x: distance, y: 0 }
    };

    const stressRate = calculateStressIncrement(distance);
    const timeToThreshold = 50 / stressRate;
    const earthquakesPerSecond = stressRate > 0 ? 1 / timeToThreshold * 60 : 0;

    results.push({
      distance,
      stressPerSecond: stressRate * 60,
      earthquakeCount: Math.floor(earthquakesPerSecond * 10),
      avgMagnitude: 4 + (200 / distance)
    });

    console.log(`距离 ${distance}px: 应力速率 ${(stressRate * 60).toFixed(2)}/分钟, 预期地震频率 ${earthquakesPerSecond.toFixed(2)}/秒`);
  });

  const isCorrelationValid = results.every((r, i, arr) => 
    i === 0 || r.stressPerSecond >= arr[i - 1].stressPerSecond
  );

  if (isCorrelationValid) {
    console.log('✅ 应力与距离呈负相关验证通过（距离越近应力越高）');
  } else {
    console.log('❌ 应力与距离相关性异常');
  }

  return { success: isCorrelationValid, results };
}

export function testStressStabilityAfterStop() {
  console.log('\n=== 测试应力积累稳定性测试 ===');

  const plateA: Plate = {
    id: 1,
    name: 'Plate A',
    nameCn: '板块A',
    color: '#ff0000',
    boundary: [],
    position: { x: 0, y: 0 },
    velocity: { x: 0, y: 0 }
  };

  const plateB: Plate = {
    id: 2,
    name: 'Plate B',
    nameCn: '板块B',
    color: '#00ff00',
    boundary: [],
    position: { x: 150, y: 0 },
    velocity: { x: 0, y: 0 }
  };

  let stress = 0;
  const stressHistory: number[] = [];
  const incrementHistory: number[] = [];
  const timeSteps = 120;

  for (let i = 0; i < timeSteps; i++) {
    if (i < 60) {
      plateB.position.x -= 2;
    }
    
    const distance = calculateDistance(plateA, plateB);
    const increment = calculateStressIncrement(distance);
    stress += increment;
    stressHistory.push(stress);
    incrementHistory.push(increment);

    if (stress >= 50) {
      stress = 0;
    }
  }

  const movementPhaseIncrements = incrementHistory.slice(0, 60);
  const stablePhaseIncrements = incrementHistory.slice(60);

  const movementIncrementVariance = calculateVariance(movementPhaseIncrements);
  const stableIncrementVariance = calculateVariance(stablePhaseIncrements);

  const movementIncrementStd = Math.sqrt(movementIncrementVariance);
  const stableIncrementStd = Math.sqrt(stableIncrementVariance);

  console.log(`移动阶段增量标准差: ${movementIncrementStd.toFixed(6)}`);
  console.log(`稳定阶段增量标准差: ${stableIncrementStd.toFixed(6)}`);

  const isIncrementStable = stableIncrementStd < 0.001;

  if (isIncrementStable) {
    console.log('✅ 停止移动后应力增量保持恒定（应力积累速率稳定）');
  } else {
    console.log('❌ 应力增量在停止移动后仍有变化');
  }

  return { 
    success: isIncrementStable, 
    stressHistory, 
    movementIncrementVariance,
    stableIncrementVariance,
    movementIncrementStd,
    stableIncrementStd
  };
}

function calculateVariance(numbers: number[]): number {
  const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
  const squaredDiffs = numbers.map(n => Math.pow(n - mean, 2));
  return squaredDiffs.reduce((a, b) => a + b, 0) / numbers.length;
}

export function testVelocityEarthquakeCorrelation() {
  console.log('\n=== 测试板块速度与地震频率的相关性 ===');

  const velocities = [0.5, 1, 1.5, 2, 2.5, 3];
  const correlationResults: { velocity: number; earthquakes: number; avgStress: number }[] = [];

  velocities.forEach(velocity => {
    const plateA: Plate = {
      id: 1,
      name: 'Plate A',
      nameCn: '板块A',
      color: '#ff0000',
      boundary: [],
      position: { x: 0, y: 0 },
      velocity: { x: 0, y: 0 }
    };

    const plateB: Plate = {
      id: 2,
      name: 'Plate B',
      nameCn: '板块B',
      color: '#00ff00',
      boundary: [],
      position: { x: 150, y: 0 },
      velocity: { x: -velocity, y: 0 }
    };

    let earthquakeCount = 0;
    let totalStress = 0;
    let stress = 0;

    for (let step = 0; step < 500; step++) {
      const distance = Math.max(50, calculateDistance(plateA, plateB));
      const increment = calculateStressIncrement(distance);
      stress += increment;
      totalStress += increment;

      if (stress >= 50) {
        earthquakeCount++;
        stress = 0;
      }

      plateB.position.x += plateB.velocity.x;
      
      if (plateB.position.x <= 30) {
        plateB.position.x = 150;
      }
    }

    correlationResults.push({
      velocity,
      earthquakes: earthquakeCount,
      avgStress: totalStress / 500
    });

    console.log(`速度 ${velocity.toFixed(1)}px/步: 地震 ${earthquakeCount}次, 平均应力 ${(totalStress / 500).toFixed(3)}`);
  });

  let positiveCorrelation = true;
  for (let i = 1; i < correlationResults.length; i++) {
    if (correlationResults[i].earthquakes < correlationResults[i - 1].earthquakes) {
      positiveCorrelation = false;
      break;
    }
  }

  if (positiveCorrelation) {
    console.log('✅ 板块速度与地震频率呈正相关验证通过');
  } else {
    console.log('❌ 速度与地震频率相关性异常');
  }

  return { success: positiveCorrelation, results: correlationResults };
}

export function testMagnitudeStressCorrelation() {
  console.log('\n=== 测试应力大小与震级相关性 ===');

  const stressLevels = [30, 40, 50, 60, 80, 100, 150];
  const magnitudeResults: { stress: number; avgMagnitude: number; magnitudes: number[] }[] = [];

  stressLevels.forEach(stress => {
    const magnitudes: number[] = [];
    for (let i = 0; i < 200; i++) {
      magnitudes.push(calculateMagnitude(stress, 50));
    }
    
    const avgMagnitude = magnitudes.reduce((a, b) => a + b, 0) / magnitudes.length;
    magnitudeResults.push({ stress, avgMagnitude, magnitudes });
    
    console.log(`应力 ${stress}: 平均震级 ${avgMagnitude.toFixed(2)}`);
  });

  let increasingCount = 0;
  for (let i = 1; i < magnitudeResults.length; i++) {
    if (magnitudeResults[i].avgMagnitude >= magnitudeResults[i - 1].avgMagnitude - 0.1) {
      increasingCount++;
    }
  }

  const magnitudeCorrelation = increasingCount >= magnitudeResults.length - 2;

  if (magnitudeCorrelation) {
    console.log('✅ 应力大小与震级呈正相关验证通过');
  } else {
    console.log('❌ 应力与震级相关性异常');
  }

  return { success: magnitudeCorrelation, results: magnitudeResults };
}

export async function runSimulationTests() {
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║        板块构造模拟 - 核心算法测试套件                     ║');
  console.log('╚════════════════════════════════════════════════════════╝');

  const results = {
    stressDistance: testStressDistanceCorrelation(),
    stressStability: testStressStabilityAfterStop(),
    velocityEarthquake: testVelocityEarthquakeCorrelation(),
    magnitudeCorrelation: testMagnitudeStressCorrelation()
  };

  console.log('\n' + '═'.repeat(60));
  console.log('算法验证结果汇总:');
  console.log('═'.repeat(60));
  
  Object.entries(results).forEach(([test, result]) => {
    const status = (result as any).success ? '✅ PASS' : '❌ FAIL';
    console.log(`${test.padEnd(25)}: ${status}`);
  });

  const allPassed = Object.values(results).every(r => (r as any).success);
  
  if (allPassed) {
    console.log('\n🎉 所有算法验证通过！');
  } else {
    console.log('\n⚠️ 部分算法验证失败，请检查实现');
  }

  return results;
}

if (typeof window !== 'undefined') {
  (window as any).runSimulationTests = runSimulationTests;
}
