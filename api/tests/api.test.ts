import http from 'http';
import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_BASE = 'http://localhost:3002/api';

interface Plate {
  id: number;
  name: string;
  nameCn: string;
  color: string;
  boundary: { x: number; y: number }[];
  position: { x: number; y: number };
  velocity: { x: number; y: number };
}

interface Earthquake {
  id: number;
  latitude: number;
  longitude: number;
  magnitude: number;
  depth: number;
  stressAccumulated: number;
  plateId: number;
  timestamp: string;
}

function httpRequest(options: http.RequestOptions, data?: string): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        resolve({ statusCode: res.statusCode || 500, body });
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function testPlatesAPI() {
  console.log('\n=== 测试板块API ===');
  
  const options = {
    method: 'GET',
    hostname: 'localhost',
    port: 3002,
    path: '/api/plates',
    headers: { 'Content-Type': 'application/json' }
  };

  try {
    const { statusCode, body } = await httpRequest(options);
    const plates = JSON.parse(body) as Plate[];
    
    console.log(`状态码: ${statusCode}`);
    console.log(`板块数量: ${plates.length}`);
    
    if (plates.length === 7) {
      console.log('✅ 板块数量正确（预期7个）');
    } else {
      console.log(`❌ 板块数量不正确（预期7个，实际${plates.length}）`);
    }

    const requiredFields = ['id', 'name', 'nameCn', 'color', 'boundary', 'position', 'velocity'];
    const allFieldsPresent = plates.every(plate => 
      requiredFields.every(field => plate.hasOwnProperty(field as keyof Plate))
    );

    if (allFieldsPresent) {
      console.log('✅ 所有板块字段完整');
    } else {
      console.log('❌ 部分板块字段缺失');
    }

    plates.forEach((plate, index) => {
      console.log(`  ${index + 1}. ${plate.nameCn} (ID: ${plate.id})`);
    });

    return { success: plates.length === 7 && allFieldsPresent, plates };
  } catch (error) {
    console.log('❌ API请求失败:', error);
    return { success: false, plates: [] };
  }
}

async function testSinglePlateAPI() {
  console.log('\n=== 测试单个板块API ===');
  
  try {
    const options = {
      method: 'GET',
      hostname: 'localhost',
      port: 3002,
      path: '/api/plates/1',
      headers: { 'Content-Type': 'application/json' }
    };

    const { statusCode, body } = await httpRequest(options);
    const plate = JSON.parse(body) as Plate;
    
    console.log(`状态码: ${statusCode}`);
    console.log(`板块名称: ${plate.nameCn}`);
    console.log(`板块ID: ${plate.id}`);

    if (plate.id === 1 && plate.name === 'Pacific Plate') {
      console.log('✅ 单个板块查询正确');
      return { success: true };
    } else {
      console.log('❌ 单个板块数据不正确');
      return { success: false };
    }
  } catch (error) {
    console.log('❌ 单个板块API测试失败:', error);
    return { success: false };
  }
}

async function testUpdatePlatePosition() {
  console.log('\n=== 测试板块位置更新API ===');
  
  try {
    const newPosition = { x: 50, y: -30 };
    const options = {
      method: 'PUT',
      hostname: 'localhost',
      port: 3002,
      path: '/api/plates/1/position',
      headers: { 'Content-Type': 'application/json' }
    };

    const { statusCode, body } = await httpRequest(options, JSON.stringify(newPosition));
    const result = JSON.parse(body);
    
    console.log(`状态码: ${statusCode}`);
    console.log(`更新结果: ${result.message}`);

    if (statusCode === 200) {
      console.log('✅ 板块位置更新成功');
      return { success: true };
    } else {
      console.log('❌ 板块位置更新失败');
      return { success: false };
    }
  } catch (error) {
    console.log('❌ 板块位置更新API测试失败:', error);
    return { success: false };
  }
}

async function testEarthquakeBatchWrite(count: number = 100) {
  console.log(`\n=== 测试地震记录批量写入 (${count}条) ===`);
  
  const plateIds = [1, 2, 3, 4, 5, 6, 7];
  const writePromises: Promise<{ statusCode: number; body: string }>[] = [];
  const startTime = Date.now();

  for (let i = 0; i < count; i++) {
    const earthquakeData = {
      latitude: (Math.random() - 0.5) * 180,
      longitude: (Math.random() - 0.5) * 360,
      magnitude: 2 + Math.random() * 7,
      depth: 10 + Math.random() * 60,
      stressAccumulated: 30 + Math.random() * 70,
      plateId: plateIds[Math.floor(Math.random() * plateIds.length)]
    };

    const options = {
      method: 'POST',
      hostname: 'localhost',
      port: 3002,
      path: '/api/earthquakes',
      headers: { 'Content-Type': 'application/json' }
    };

    writePromises.push(httpRequest(options, JSON.stringify(earthquakeData)));
  }

  try {
    const results = await Promise.all(writePromises);
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    const successCount = results.filter(r => r.statusCode === 201).length;
    const successRate = (successCount / count * 100).toFixed(2);
    
    console.log(`批量写入耗时: ${duration}ms`);
    console.log(`成功: ${successCount}/${count} (${successRate}%)`);
    console.log(`平均每条: ${(duration / count).toFixed(2)}ms`);

    const verifyOptions = {
      method: 'GET',
      hostname: 'localhost',
      port: 3002,
      path: `/api/earthquakes?limit=${count + 50}`,
      headers: { 'Content-Type': 'application/json' }
    };

    const { body } = await httpRequest(verifyOptions);
    const earthquakes = JSON.parse(body) as Earthquake[];
    
    console.log(`验证查询结果: ${earthquakes.length}条记录`);
    
    const magnitudes = earthquakes.map(e => e.magnitude);
    const avgMagnitude = magnitudes.reduce((a, b) => a + b, 0) / magnitudes.length;
    const maxMagnitude = Math.max(...magnitudes);
    const minMagnitude = Math.min(...magnitudes);
    
    console.log(`震级范围: ${minMagnitude.toFixed(2)} - ${maxMagnitude.toFixed(2)}`);
    console.log(`平均震级: ${avgMagnitude.toFixed(2)}`);

    const hasValidData = earthquakes.every(e => 
      e.magnitude >= 2 && e.magnitude <= 9 &&
      e.depth >= 10 && e.depth <= 70 &&
      e.stressAccumulated >= 0
    );

    if (hasValidData && successRate === '100.00') {
      console.log('✅ 批量写入数据一致性验证通过');
      return { 
        success: true, 
        duration, 
        successRate: Number(successRate),
        avgMagnitude,
        recordCount: earthquakes.length
      };
    } else {
      console.log('❌ 数据一致性验证失败');
      return { success: false, duration, successRate: Number(successRate) };
    }
  } catch (error) {
    console.log('❌ 批量写入测试失败:', error);
    return { success: false, duration: 0, successRate: 0 };
  }
}

async function testStressHistoryAPI() {
  console.log('\n=== 测试应力历史API ===');
  
  try {
    const historyPromises = [];
    for (let i = 1; i <= 7; i++) {
      const options = {
        method: 'POST',
        hostname: 'localhost',
        port: 3002,
        path: '/api/earthquakes/stress-history',
        headers: { 'Content-Type': 'application/json' }
      };
      const data = JSON.stringify({ plateId: i, stressValue: 30 + Math.random() * 50 });
      historyPromises.push(httpRequest(options, data));
    }

    await Promise.all(historyPromises);

    const getOptions = {
      method: 'GET',
      hostname: 'localhost',
      port: 3002,
      path: '/api/earthquakes/stress-history?limit=20',
      headers: { 'Content-Type': 'application/json' }
    };

    const { statusCode, body } = await httpRequest(getOptions);
    const history = JSON.parse(body);
    
    console.log(`状态码: ${statusCode}`);
    console.log(`应力历史记录数: ${history.length}`);

    if (history.length > 0 && statusCode === 200) {
      console.log('✅ 应力历史API测试通过');
      return { success: true };
    } else {
      console.log('❌ 应力历史API测试失败');
      return { success: false };
    }
  } catch (error) {
    console.log('❌ 应力历史API测试失败:', error);
    return { success: false };
  }
}

async function testDatabaseDirect() {
  console.log('\n=== 数据库直接连接测试 ===');
  
  const dbPath = path.join(__dirname, '../../data/database.db');
  
  try {
    const db = new sqlite3.Database(dbPath);
    
    const tables = await new Promise<any[]>((resolve, reject) => {
      db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

    console.log(`数据库表数量: ${tables.length}`);
    tables.forEach(t => console.log(`  - ${t.name}`));

    const expectedTables = ['plates', 'earthquakes', 'stress_history'];
    const allTablesExist = expectedTables.every(
      expected => tables.some(t => t.name === expected)
    );

    const earthquakeCount = await new Promise<number>((resolve, reject) => {
      db.get("SELECT COUNT(*) as count FROM earthquakes", (err, row: any) => {
        if (err) reject(err);
        else resolve(row.count);
      });
    });

    console.log(`地震记录总数: ${earthquakeCount}`);

    db.close();

    if (allTablesExist && earthquakeCount > 0) {
      console.log('✅ 数据库结构和数据验证通过');
      return { success: true, earthquakeCount };
    } else {
      console.log('❌ 数据库验证失败');
      return { success: false };
    }
  } catch (error) {
    console.log('❌ 数据库测试失败:', error);
    return { success: false };
  }
}

export async function runBackendTests() {
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║          板块构造模拟 - 后端API测试套件                   ║');
  console.log('╚════════════════════════════════════════════════════════╝');

  const results = {
    platesAPI: await testPlatesAPI(),
    singlePlate: await testSinglePlateAPI(),
    updatePosition: await testUpdatePlatePosition(),
    batchWrite: await testEarthquakeBatchWrite(100),
    stressHistory: await testStressHistoryAPI(),
    database: await testDatabaseDirect()
  };

  console.log('\n' + '═'.repeat(60));
  console.log('测试结果汇总:');
  console.log('═'.repeat(60));
  
  Object.entries(results).forEach(([test, result]) => {
    const status = (result as any).success ? '✅ PASS' : '❌ FAIL';
    console.log(`${test.padEnd(25)}: ${status}`);
  });

  const allPassed = Object.values(results).every(r => (r as any).success);
  
  if (allPassed) {
    console.log('\n🎉 所有后端测试通过！');
  } else {
    console.log('\n⚠️ 部分测试失败，请检查日志');
  }

  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runBackendTests().catch(console.error);
}
