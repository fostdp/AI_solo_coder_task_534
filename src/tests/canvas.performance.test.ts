interface PerformanceMetrics {
  fps: number;
  frameTime: number;
  drawCalls: number;
  memoryUsage?: number;
}

interface Earthquake {
  id: number;
  x: number;
  y: number;
  magnitude: number;
  progress: number;
}

export class CanvasPerformanceTest {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private frameCount = 0;
  private lastTime = performance.now();
  private metrics: PerformanceMetrics[] = [];
  private animationId: number | null = null;

  constructor(width: number = 800, height: number = 600) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d')!;
  }

  private generateEarthquakes(count: number): Earthquake[] {
    const earthquakes: Earthquake[] = [];
    for (let i = 0; i < count; i++) {
      earthquakes.push({
        id: i,
        x: Math.random() * this.canvas.width,
        y: Math.random() * this.canvas.height,
        magnitude: 2 + Math.random() * 6.5,
        progress: Math.random()
      });
    }
    return earthquakes;
  }

  private drawEarthquake(eq: Earthquake): number {
    let drawCalls = 0;

    const rippleRadius = eq.progress * eq.magnitude * 15;
    
    this.ctx.beginPath();
    this.ctx.arc(eq.x, eq.y, rippleRadius, 0, Math.PI * 2);
    this.ctx.strokeStyle = `rgba(255, 107, 53, ${1 - eq.progress})`;
    this.ctx.lineWidth = 3;
    this.ctx.stroke();
    drawCalls++;

    this.ctx.beginPath();
    this.ctx.arc(eq.x, eq.y, rippleRadius * 0.6, 0, Math.PI * 2);
    this.ctx.strokeStyle = `rgba(255, 160, 100, ${(1 - eq.progress) * 0.7})`;
    this.ctx.lineWidth = 2;
    this.ctx.stroke();
    drawCalls++;

    const bubbleSize = eq.magnitude * 5;
    this.ctx.beginPath();
    this.ctx.arc(eq.x, eq.y, bubbleSize, 0, Math.PI * 2);
    this.ctx.fillStyle = 'rgba(255, 107, 53, 0.8)';
    this.ctx.fill();
    drawCalls++;

    this.ctx.fillStyle = '#ffffff';
    this.ctx.font = 'bold 10px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(`M${eq.magnitude.toFixed(1)}`, eq.x, eq.y);
    drawCalls++;

    return drawCalls;
  }

  private drawBackground(): number {
    const gradient = this.ctx.createLinearGradient(0, 0, this.canvas.width, this.canvas.height);
    gradient.addColorStop(0, '#0a1628');
    gradient.addColorStop(1, '#1a2744');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.ctx.strokeStyle = 'rgba(100, 150, 200, 0.1)';
    this.ctx.lineWidth = 1;
    
    let drawCalls = 1;
    for (let x = 0; x <= this.canvas.width; x += 40) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.canvas.height);
      this.ctx.stroke();
      drawCalls++;
    }
    for (let y = 0; y <= this.canvas.height; y += 40) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.canvas.width, y);
      this.ctx.stroke();
      drawCalls++;
    }

    return drawCalls;
  }

  private recordFrame(drawCalls: number) {
    this.frameCount++;
    const currentTime = performance.now();
    
    if (currentTime - this.lastTime >= 1000) {
      const fps = this.frameCount;
      const frameTime = (currentTime - this.lastTime) / this.frameCount;
      
      this.metrics.push({
        fps,
        frameTime,
        drawCalls
      });

      console.log(`FPS: ${fps.toFixed(1)}, Frame Time: ${frameTime.toFixed(2)}ms, Draw Calls: ${drawCalls}`);

      this.frameCount = 0;
      this.lastTime = currentTime;
    }
  }

  async runTest(earthquakeCount: number, durationSeconds: number = 10): Promise<{
    avgFps: number;
    minFps: number;
    maxFps: number;
    avgFrameTime: number;
    earthquakeCount: number;
  }> {
    console.log(`\n=== Canvas性能测试: ${earthquakeCount}个震中渲染 ===`);
    
    const earthquakes = this.generateEarthquakes(earthquakeCount);
    
    return new Promise((resolve) => {
      const startTime = performance.now();
      let totalDrawCalls = 0;

      const animate = () => {
        let drawCalls = this.drawBackground();
        
        earthquakes.forEach(eq => {
          eq.progress += 0.02;
          if (eq.progress > 1) {
            eq.progress = 0;
            eq.x = Math.random() * this.canvas.width;
            eq.y = Math.random() * this.canvas.height;
          }
          drawCalls += this.drawEarthquake(eq);
        });

        totalDrawCalls += drawCalls;
        this.recordFrame(drawCalls);

        const elapsed = (performance.now() - startTime) / 1000;
        if (elapsed < durationSeconds) {
          this.animationId = requestAnimationFrame(animate);
        } else {
          const fpsValues = this.metrics.map(m => m.fps);
          const avgFps = fpsValues.reduce((a, b) => a + b, 0) / fpsValues.length;
          const minFps = Math.min(...fpsValues);
          const maxFps = Math.max(...fpsValues);
          const avgFrameTime = this.metrics.reduce((a, b) => a + b.frameTime, 0) / this.metrics.length;

          console.log(`\n测试结果 (${earthquakeCount}个震中):`);
          console.log(`平均FPS: ${avgFps.toFixed(1)}`);
          console.log(`最低FPS: ${minFps.toFixed(1)}`);
          console.log(`最高FPS: ${maxFps.toFixed(1)}`);
          console.log(`平均帧时间: ${avgFrameTime.toFixed(2)}ms`);

          const passThreshold = earthquakeCount > 500 ? 30 : 50;
          if (avgFps >= passThreshold) {
            console.log(`✅ 性能测试通过 (FPS >= ${passThreshold})`);
          } else {
            console.log(`❌ 性能测试未通过 (FPS < ${passThreshold})`);
          }

          resolve({
            avgFps,
            minFps,
            maxFps,
            avgFrameTime,
            earthquakeCount
          });
        }
      };

      animate();
    });
  }

  stop() {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
    }
  }

  destroy() {
    this.stop();
    this.canvas.remove();
  }
}

export async function runCanvasPerformanceTests() {
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║           Canvas地震气泡渲染性能测试套件                  ║');
  console.log('╚════════════════════════════════════════════════════════╝');

  const testCases = [50, 100, 200, 500, 1000];
  const results = [];

  for (const count of testCases) {
    const tester = new CanvasPerformanceTest();
    const result = await tester.runTest(count, 5);
    results.push(result);
    tester.destroy();
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.log('\n' + '═'.repeat(60));
  console.log('性能测试结果汇总:');
  console.log('═'.repeat(60));
  console.log('震中数量 | 平均FPS | 最低FPS | 最高FPS | 平均帧时间(ms)');
  console.log('─'.repeat(60));
  
  results.forEach(r => {
    const status = r.avgFps >= (r.earthquakeCount > 500 ? 30 : 50) ? '✅' : '❌';
    console.log(
      `${r.earthquakeCount.toString().padStart(8)} | ` +
      `${r.avgFps.toFixed(1).padStart(7)} | ` +
      `${r.minFps.toFixed(1).padStart(7)} | ` +
      `${r.maxFps.toFixed(1).padStart(7)} | ` +
      `${r.avgFrameTime.toFixed(2).padStart(12)} ${status}`
    );
  });

  const allPassed = results.every(r => 
    r.avgFps >= (r.earthquakeCount > 500 ? 30 : 50)
  );

  if (allPassed) {
    console.log('\n🎉 所有Canvas性能测试通过！');
  } else {
    console.log('\n⚠️ 部分性能测试未通过，建议优化渲染逻辑');
  }

  return results;
}

if (typeof window !== 'undefined') {
  (window as any).runCanvasPerformanceTests = runCanvasPerformanceTests;
}
