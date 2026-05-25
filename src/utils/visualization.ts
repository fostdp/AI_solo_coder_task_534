export interface BubbleScaleConfig {
  minRadius: number;
  maxRadius: number;
  minMagnitude: number;
  maxMagnitude: number;
  useLogScale: boolean;
  exponent: number;
}

export interface Statistics {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  percentiles: { p25: number; p50: number; p75: number };
}

const DEFAULT_CONFIG: BubbleScaleConfig = {
  minRadius: 4,
  maxRadius: 40,
  minMagnitude: 2.0,
  maxMagnitude: 8.5,
  useLogScale: true,
  exponent: 1.5,
};

export function calculateStatistics(values: number[]): Statistics {
  if (values.length === 0) {
    return {
      min: 0, max: 0, mean: 0, median: 0, stdDev: 0,
      percentiles: { p25: 0, p50: 0, p75: 0 }
    };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / sorted.length;
  
  const median = sorted.length % 2 === 0
    ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : sorted[Math.floor(sorted.length / 2)];

  const variance = sorted.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / sorted.length;
  const stdDev = Math.sqrt(variance);

  const p25 = sorted[Math.floor(sorted.length * 0.25)];
  const p50 = median;
  const p75 = sorted[Math.floor(sorted.length * 0.75)];

  return { min, max, mean, median, stdDev, percentiles: { p25, p50, p75 } };
}

export function normalizeValue(
  value: number,
  min: number,
  max: number,
  targetMin: number,
  targetMax: number
): number {
  if (max === min) return (targetMin + targetMax) / 2;
  
  const clamped = Math.max(min, Math.min(max, value));
  const ratio = (clamped - min) / (max - min);
  return targetMin + ratio * (targetMax - targetMin);
}

export function logScaleNormalize(
  value: number,
  min: number,
  max: number,
  targetMin: number,
  targetMax: number,
  base: number = Math.E
): number {
  if (max === min) return (targetMin + targetMax) / 2;
  
  const clamped = Math.max(min, Math.min(max, value));
  const logMin = min <= 0 ? 0 : Math.log(min);
  const logMax = Math.log(max);
  const logValue = clamped <= 0 ? 0 : Math.log(clamped);
  
  const ratio = (logValue - logMin) / (logMax - logMin);
  return targetMin + ratio * (targetMax - targetMin);
}

export function powerScaleNormalize(
  value: number,
  min: number,
  max: number,
  targetMin: number,
  targetMax: number,
  exponent: number = 1.5
): number {
  if (max === min) return (targetMin + targetMax) / 2;
  
  const clamped = Math.max(min, Math.min(max, value));
  const ratio = Math.pow((clamped - min) / (max - min), exponent);
  return targetMin + ratio * (targetMax - targetMin);
}

export class BubbleScaler {
  private config: BubbleScaleConfig;
  private stats: Statistics | null = null;
  private useAdaptiveRange: boolean = true;

  constructor(config: Partial<BubbleScaleConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  updateConfig(config: Partial<BubbleScaleConfig>): void {
    this.config = { ...this.config, ...config };
  }

  updateData(magnitudes: number[]): void {
    if (magnitudes.length > 0) {
      this.stats = calculateStatistics(magnitudes);
    }
  }

  setAdaptiveRange(enabled: boolean): void {
    this.useAdaptiveRange = enabled;
  }

  getEffectiveRange(): { min: number; max: number } {
    if (this.useAdaptiveRange && this.stats) {
      return {
        min: Math.max(this.config.minMagnitude, this.stats.min),
        max: Math.min(this.config.maxMagnitude, this.stats.max)
      };
    }
    return {
      min: this.config.minMagnitude,
      max: this.config.maxMagnitude
    };
  }

  calculateRadius(magnitude: number): number {
    const range = this.getEffectiveRange();
    
    if (this.config.useLogScale) {
      return logScaleNormalize(
        magnitude,
        range.min,
        range.max,
        this.config.minRadius,
        this.config.maxRadius
      );
    }
    
    return powerScaleNormalize(
      magnitude,
      range.min,
      range.max,
      this.config.minRadius,
      this.config.maxRadius,
      this.config.exponent
    );
  }

  calculateAdaptiveRadius(
    magnitude: number,
    canvasWidth: number,
    canvasHeight: number,
    bubbleCount: number
  ): number {
    const baseRadius = this.calculateRadius(magnitude);
    
    const canvasArea = canvasWidth * canvasHeight;
    const densityFactor = Math.sqrt(canvasArea / Math.max(1, bubbleCount / 1000));
    const clampedDensity = Math.max(0.5, Math.min(2.0, densityFactor));
    
    const minCanvasSize = Math.min(canvasWidth, canvasHeight);
    const maxAllowedRadius = minCanvasSize * 0.08;
    const minAllowedRadius = Math.max(2, minCanvasSize * 0.01);
    
    return Math.max(
      minAllowedRadius,
      Math.min(maxAllowedRadius, baseRadius * clampedDensity)
    );
  }

  getStatistics(): Statistics | null {
    return this.stats;
  }
}

export function calculateColorByMagnitude(
  magnitude: number,
  minMagnitude: number = 2.0,
  maxMagnitude: number = 8.5
): string {
  const ratio = (magnitude - minMagnitude) / (maxMagnitude - minMagnitude);
  const clampedRatio = Math.max(0, Math.min(1, ratio));

  const r = Math.round(255 * clampedRatio);
  const g = Math.round(165 + 90 * (1 - clampedRatio));
  const b = Math.round(53 * (1 - clampedRatio));

  return `rgba(${r}, ${g}, ${b}, 0.85)`;
}

export function calculateGlowIntensity(magnitude: number, maxMagnitude: number = 8.5): number {
  return 10 + (magnitude / maxMagnitude) * 25;
}

export function createResponsiveBubbleScaler(
  canvasWidth: number,
  canvasHeight: number
): BubbleScaler {
  const minDimension = Math.min(canvasWidth, canvasHeight);
  
  return new BubbleScaler({
    minRadius: Math.max(3, minDimension * 0.01),
    maxRadius: minDimension * 0.08,
    useLogScale: true,
    exponent: 1.5,
  });
}
