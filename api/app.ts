/**
 * This is a API server
 */

import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import sqlite3 from 'sqlite3'
import authRoutes from './routes/auth.js'
import { initDatabase } from './db/init.js'
import { PlateController } from './controllers/plateController.js'
import { EarthquakeController } from './controllers/earthquakeController.js'
import { createPlateRouter } from './routes/plates.js'
import { createEarthquakeRouter } from './routes/earthquakes.js'

// for esm mode
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// load env
dotenv.config()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

let plateController: PlateController
let earthquakeController: EarthquakeController

// Initialize database and controllers
async function setupDatabase() {
  try {
    const db = await initDatabase()
    plateController = new PlateController(db)
    earthquakeController = new EarthquakeController(db)
    console.log('Database and controllers initialized')
  } catch (error) {
    console.error('Failed to initialize database:', error)
    process.exit(1)
  }
}

setupDatabase()

/**
 * API Routes
 */
app.use('/api/auth', authRoutes)

app.use('/api/plates', (req, res, next) => {
  if (!plateController) {
    res.status(503).json({ error: 'Database not initialized' })
    return
  }
  createPlateRouter(plateController)(req, res, next)
})

app.use('/api/earthquakes', (req, res, next) => {
  if (!earthquakeController) {
    res.status(503).json({ error: 'Database not initialized' })
    return
  }
  createEarthquakeRouter(earthquakeController)(req, res, next)
})

/**
 * health
 */
app.use(
  '/api/health',
  (req: Request, res: Response, next: NextFunction): void => {
    res.status(200).json({
      success: true,
      message: 'ok',
    })
  },
)

/**
 * error handler middleware
 */
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  res.status(500).json({
    success: false,
    error: 'Server internal error',
  })
})

/**
 * 404 handler
 */
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
  })
})

export default app
