import { runBackendTests } from './api/tests/api.test.js';
import { runSimulationTests } from './src/tests/simulation.test.js';

interface TestReport {
  backendTests: any;
  simulationTests: any;
  timestamp: string;
  summary: {
    total: number;
    passed: number;
    failed: number;
    successRate: string;
  };
}

async function runAllTests() {
  console.log('\n');
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                    板块构造与地震带模拟 - 完整测试套件                        ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  console.log('\n');

  const backendResults = await runBackendTests();
  console.log('\n');
  
  const simulationResults = await runSimulationTests();
  console.log('\n');

  const allResults = { backendResults, simulationResults };
  
  let totalTests = 0;
  let passedTests = 0;

  Object.values(backendResults).forEach((result: any) => {
    totalTests++;
    if (result.success) passedTests++;
  });

  Object.values(simulationResults).forEach((result: any) => {
    totalTests++;
    if (result.success) passedTests++;
  });

  const report: TestReport = {
    backendTests: backendResults,
    simulationTests: simulationResults,
    timestamp: new Date().toISOString(),
    summary: {
      total: totalTests,
      passed: passedTests,
      failed: totalTests - passedTests,
      successRate: `${((passedTests / totalTests) * 100).toFixed(1)}%`
    }
  };

  printFinalReport(report);
  
  return report;
}

function printFinalReport(report: TestReport) {
  console.log('\n' + '═'.repeat(80));
  console.log('📊 最终测试报告');
  console.log('═'.repeat(80));
  console.log(`测试时间: ${new Date(report.timestamp).toLocaleString('zh-CN')}`);
  console.log(`总测试数: ${report.summary.total}`);
  console.log(`通过: ${report.summary.passed} ✅`);
  console.log(`失败: ${report.summary.failed} ❌`);
  console.log(`成功率: ${report.summary.successRate}`);
  console.log('─'.repeat(80));
  
  console.log('\n📡 后端API测试结果:');
  Object.entries(report.backendTests).forEach(([name, result]: [string, any]) => {
    const status = result.success ? '✅ PASS' : '❌ FAIL';
    console.log(`  ${name.padEnd(20)}: ${status}`);
    
    if (result.duration !== undefined) {
      console.log(`    性能: ${result.duration}ms, 成功率: ${result.successRate}%`);
    }
  });

  console.log('\n⚙️ 算法验证结果:');
  Object.entries(report.simulationTests).forEach(([name, result]: [string, any]) => {
    const status = result.success ? '✅ PASS' : '❌ FAIL';
    console.log(`  ${name.padEnd(20)}: ${status}`);
  });

  console.log('\n' + '═'.repeat(80));
  
  if (report.summary.failed === 0) {
    console.log('🎉 恭喜！所有测试通过！系统功能正常。');
  } else {
    console.log(`⚠️  有 ${report.summary.failed} 个测试失败，请检查相关功能实现。`);
  }
  
  console.log('═'.repeat(80));
}

runAllTests().catch(console.error);
