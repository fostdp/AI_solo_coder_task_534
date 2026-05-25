import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '../../data/database.db');

const platesData = [
  {
    name: 'Pacific Plate',
    nameCn: '太平洋板块',
    color: '#1e88e5',
    boundary: [
      { x: -180, y: -60 }, { x: -120, y: -60 }, { x: -80, y: -30 },
      { x: -80, y: 10 }, { x: -120, y: 40 }, { x: -180, y: 60 },
      { x: 180, y: 60 }, { x: 140, y: 40 }, { x: 140, y: -30 },
      { x: 180, y: -60 }
    ],
    position: { x: 0, y: 0 },
    velocity: { x: 0.5, y: -0.2 }
  },
  {
    name: 'North American Plate',
    nameCn: '北美板块',
    color: '#43a047',
    boundary: [
      { x: -180, y: 60 }, { x: -120, y: 40 }, { x: -80, y: 10 },
      { x: -60, y: 10 }, { x: -40, y: 60 }, { x: -80, y: 80 },
      { x: -120, y: 80 }
    ],
    position: { x: -200, y: -50 },
    velocity: { x: -0.3, y: 0.1 }
  },
  {
    name: 'Eurasian Plate',
    nameCn: '欧亚板块',
    color: '#f4511e',
    boundary: [
      { x: -10, y: 30 }, { x: 40, y: 30 }, { x: 80, y: 10 },
      { x: 140, y: 40 }, { x: 180, y: 60 }, { x: 80, y: 80 },
      { x: 0, y: 70 }, { x: -30, y: 50 }
    ],
    position: { x: 100, y: -100 },
    velocity: { x: 0.2, y: 0.15 }
  },
  {
    name: 'African Plate',
    nameCn: '非洲板块',
    color: '#ffb300',
    boundary: [
      { x: -30, y: -30 }, { x: 10, y: -30 }, { x: 40, y: 0 },
      { x: 50, y: 30 }, { x: 20, y: 40 }, { x: -10, y: 35 },
      { x: -20, y: 10 }
    ],
    position: { x: 0, y: 100 },
    velocity: { x: 0.1, y: -0.3 }
  },
  {
    name: 'South American Plate',
    nameCn: '南美板块',
    color: '#8e24aa',
    boundary: [
      { x: -80, y: 10 }, { x: -30, y: 10 }, { x: -30, y: -50 },
      { x: -70, y: -55 }, { x: -80, y: -20 }
    ],
    position: { x: -250, y: 100 },
    velocity: { x: -0.4, y: -0.1 }
  },
  {
    name: 'Australian Plate',
    nameCn: '澳大利亚板块',
    color: '#00897b',
    boundary: [
      { x: 80, y: -10 }, { x: 140, y: -30 }, { x: 150, y: -50 },
      { x: 120, y: -50 }, { x: 90, y: -30 }
    ],
    position: { x: 200, y: 150 },
    velocity: { x: 0.6, y: 0.2 }
  },
  {
    name: 'Antarctic Plate',
    nameCn: '南极洲板块',
    color: '#546e7a',
    boundary: [
      { x: -180, y: -60 }, { x: 180, y: -60 }, { x: 180, y: -90 },
      { x: -180, y: -90 }
    ],
    position: { x: 0, y: 250 },
    velocity: { x: 0, y: -0.5 }
  }
];

export function initDatabase(): Promise<sqlite3.Database> {
  return new Promise((resolve, reject) => {
    const dataDir = path.join(__dirname, '../../data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        reject(err);
        return;
      }
      console.log('Connected to SQLite database');
    });

    db.serialize(() => {
      db.run(`
        CREATE TABLE IF NOT EXISTS plates (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          name_cn TEXT NOT NULL,
          color TEXT NOT NULL,
          boundary TEXT NOT NULL,
          pos_x REAL DEFAULT 0,
          pos_y REAL DEFAULT 0,
          vel_x REAL DEFAULT 0,
          vel_y REAL DEFAULT 0
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS earthquakes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          latitude REAL NOT NULL,
          longitude REAL NOT NULL,
          magnitude REAL NOT NULL,
          depth REAL DEFAULT 10,
          stress_accumulated REAL NOT NULL,
          plate_id INTEGER,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (plate_id) REFERENCES plates(id)
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS stress_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          plate_id INTEGER,
          stress_value REAL NOT NULL,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (plate_id) REFERENCES plates(id)
        )
      `);

      db.get('SELECT COUNT(*) as count FROM plates', (err, row: { count: number }) => {
        if (err) {
          reject(err);
          return;
        }

        if (row.count === 0) {
          const stmt = db.prepare(
            'INSERT INTO plates (name, name_cn, color, boundary, pos_x, pos_y, vel_x, vel_y) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          );
          
          platesData.forEach((plate) => {
            stmt.run(
              plate.name,
              plate.nameCn,
              plate.color,
              JSON.stringify(plate.boundary),
              plate.position.x,
              plate.position.y,
              plate.velocity.x,
              plate.velocity.y
            );
          });
          
          stmt.finalize((err) => {
            if (err) {
              reject(err);
            } else {
              console.log('Initial plates data inserted');
              resolve(db);
            }
          });
        } else {
          resolve(db);
        }
      });
    });
  });
}

export default dbPath;
