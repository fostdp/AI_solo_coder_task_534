import sqlite3 from 'sqlite3';
import { Earthquake, EarthquakeRequest, StressHistory } from '../../shared/types.js';

export interface BatchResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  batchIndex: number;
  processedCount: number;
}

export class EarthquakeController {
  private db: sqlite3.Database;
  private readonly DEFAULT_BATCH_SIZE = 50;
  private readonly MAX_RETRY_ATTEMPTS = 3;

  constructor(db: sqlite3.Database) {
    this.db = db;
  }

  private beginTransaction(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run('BEGIN TRANSACTION', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  private commitTransaction(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run('COMMIT', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  private rollbackTransaction(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run('ROLLBACK', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  private async executeInTransaction<T>(
    operation: () => Promise<T>
  ): Promise<T> {
    await this.beginTransaction();
    try {
      const result = await operation();
      await this.commitTransaction();
      return result;
    } catch (error) {
      await this.rollbackTransaction();
      throw error;
    }
  }

  private async withRetry<T>(
    operation: () => Promise<T>,
    attempts: number = this.MAX_RETRY_ATTEMPTS
  ): Promise<T> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        console.warn(`Transaction attempt ${attempt} failed:`, lastError.message);
        if (attempt < attempts) {
          await new Promise(resolve => setTimeout(resolve, attempt * 100));
        }
      }
    }
    
    throw lastError;
  }

  createEarthquake(data: EarthquakeRequest): Promise<number> {
    return new Promise((resolve, reject) => {
      const timestamp = new Date().toISOString();
      this.db.run(
        'INSERT INTO earthquakes (latitude, longitude, magnitude, depth, stress_accumulated, plate_id, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [data.latitude, data.longitude, data.magnitude, data.depth, data.stressAccumulated, data.plateId, timestamp],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.lastID);
          }
        }
      );
    });
  }

  async createEarthquakesBatch(
    data: EarthquakeRequest[],
    batchSize: number = this.DEFAULT_BATCH_SIZE
  ): Promise<BatchResult<number[]>> {
    if (data.length === 0) {
      return {
        success: true,
        data: [],
        batchIndex: 0,
        processedCount: 0
      };
    }

    const allResults: number[] = [];
    const totalBatches = Math.ceil(data.length / batchSize);

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const start = batchIndex * batchSize;
      const batch = data.slice(start, start + batchSize);

      try {
        const batchIds = await this.withRetry(async () => {
          return await this.executeInTransaction(async () => {
            const ids: number[] = [];
            
            for (const item of batch) {
              const id = await this.createEarthquake(item);
              ids.push(id);
            }
            
            return ids;
          });
        });

        allResults.push(...batchIds);
        console.log(`Batch ${batchIndex + 1}/${totalBatches} committed: ${batchIds.length} records`);

      } catch (error) {
        const err = error as Error;
        console.error(`Batch ${batchIndex + 1} failed after retries:`, err.message);
        
        return {
          success: false,
          error: err,
          batchIndex,
          processedCount: allResults.length
        };
      }
    }

    return {
      success: true,
      data: allResults,
      batchIndex: totalBatches - 1,
      processedCount: allResults.length
    };
  }

  async createEarthquakesAtomic(data: EarthquakeRequest[]): Promise<number[]> {
    if (data.length === 0) return [];

    return await this.executeInTransaction(async () => {
      const ids: number[] = [];
      
      for (const item of data) {
        const id = await this.createEarthquake(item);
        ids.push(id);
      }
      
      return ids;
    });
  }

  getAllEarthquakes(limit: number = 50): Promise<Earthquake[]> {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM earthquakes ORDER BY timestamp DESC LIMIT ?',
        [limit],
        (err, rows: any[]) => {
          if (err) {
            reject(err);
            return;
          }
          const earthquakes: Earthquake[] = rows.map((row) => ({
            id: row.id,
            latitude: row.latitude,
            longitude: row.longitude,
            magnitude: row.magnitude,
            depth: row.depth,
            stressAccumulated: row.stress_accumulated,
            plateId: row.plate_id,
            timestamp: row.timestamp
          }));
          resolve(earthquakes);
        }
      );
    });
  }

  getEarthquakesByPlateId(plateId: number, limit: number = 20): Promise<Earthquake[]> {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM earthquakes WHERE plate_id = ? ORDER BY timestamp DESC LIMIT ?',
        [plateId, limit],
        (err, rows: any[]) => {
          if (err) {
            reject(err);
            return;
          }
          const earthquakes: Earthquake[] = rows.map((row) => ({
            id: row.id,
            latitude: row.latitude,
            longitude: row.longitude,
            magnitude: row.magnitude,
            depth: row.depth,
            stressAccumulated: row.stress_accumulated,
            plateId: row.plate_id,
            timestamp: row.timestamp
          }));
          resolve(earthquakes);
        }
      );
    });
  }

  addStressHistory(plateId: number, stressValue: number): Promise<number> {
    return new Promise((resolve, reject) => {
      this.db.run(
        'INSERT INTO stress_history (plate_id, stress_value) VALUES (?, ?)',
        [plateId, stressValue],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve(this.lastID);
          }
        }
      );
    });
  }

  getStressHistory(plateId?: number, limit: number = 100): Promise<StressHistory[]> {
    return new Promise((resolve, reject) => {
      let query = 'SELECT * FROM stress_history';
      let params: any[] = [];
      
      if (plateId !== undefined) {
        query += ' WHERE plate_id = ?';
        params.push(plateId);
      }
      
      query += ' ORDER BY timestamp DESC LIMIT ?';
      params.push(limit);

      this.db.all(query, params, (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }
        const history: StressHistory[] = rows.map((row) => ({
          id: row.id,
          plateId: row.plate_id,
          stressValue: row.stress_value,
          timestamp: row.timestamp
        }));
        resolve(history);
      });
    });
  }
}
