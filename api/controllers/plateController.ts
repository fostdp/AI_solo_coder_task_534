import sqlite3 from 'sqlite3';
import { Plate } from '../../shared/types.js';

export class PlateController {
  private db: sqlite3.Database;

  constructor(db: sqlite3.Database) {
    this.db = db;
  }

  getAllPlates(): Promise<Plate[]> {
    return new Promise((resolve, reject) => {
      this.db.all('SELECT * FROM plates', (err, rows: any[]) => {
        if (err) {
          reject(err);
          return;
        }
        const plates: Plate[] = rows.map((row) => ({
          id: row.id,
          name: row.name,
          nameCn: row.name_cn,
          color: row.color,
          boundary: JSON.parse(row.boundary),
          position: { x: row.pos_x, y: row.pos_y },
          velocity: { x: row.vel_x, y: row.vel_y }
        }));
        resolve(plates);
      });
    });
  }

  getPlateById(id: number): Promise<Plate | null> {
    return new Promise((resolve, reject) => {
      this.db.get('SELECT * FROM plates WHERE id = ?', [id], (err, row: any) => {
        if (err) {
          reject(err);
          return;
        }
        if (!row) {
          resolve(null);
          return;
        }
        const plate: Plate = {
          id: row.id,
          name: row.name,
          nameCn: row.name_cn,
          color: row.color,
          boundary: JSON.parse(row.boundary),
          position: { x: row.pos_x, y: row.pos_y },
          velocity: { x: row.vel_x, y: row.vel_y }
        };
        resolve(plate);
      });
    });
  }

  updatePlatePosition(id: number, x: number, y: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run(
        'UPDATE plates SET pos_x = ?, pos_y = ? WHERE id = ?',
        [x, y, id],
        (err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        }
      );
    });
  }
}
