import { Router, Request, Response } from 'express';
import { EarthquakeController } from '../controllers/earthquakeController.js';
import { EarthquakeRequest } from '../../shared/types.js';

export function createEarthquakeRouter(earthquakeController: EarthquakeController): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const earthquakes = await earthquakeController.getAllEarthquakes(limit);
      res.json(earthquakes);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch earthquakes' });
    }
  });

  router.post('/', async (req: Request, res: Response) => {
    try {
      const data: EarthquakeRequest = req.body;
      
      if (!data.latitude || !data.longitude || !data.magnitude) {
        res.status(400).json({ error: 'Missing required fields' });
        return;
      }

      const id = await earthquakeController.createEarthquake(data);
      res.status(201).json({ success: true, id, message: 'Earthquake record created' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to create earthquake record' });
    }
  });

  router.post('/batch', async (req: Request, res: Response) => {
    try {
      const { data, batchSize, atomic } = req.body;
      
      if (!Array.isArray(data)) {
        res.status(400).json({ 
          success: false, 
          error: 'Data must be an array of earthquake records' 
        });
        return;
      }

      const invalidRecords = data.filter((item: EarthquakeRequest) => 
        !item.latitude || !item.longitude || !item.magnitude
      );

      if (invalidRecords.length > 0) {
        res.status(400).json({ 
          success: false, 
          error: `Found ${invalidRecords.length} invalid records missing required fields` 
        });
        return;
      }

      let result;
      
      if (atomic) {
        const ids = await earthquakeController.createEarthquakesAtomic(data);
        result = {
          success: true,
          data: ids,
          processedCount: ids.length,
          atomic: true
        };
      } else {
        result = await earthquakeController.createEarthquakesBatch(
          data, 
          batchSize ? parseInt(batchSize) : undefined
        );
      }

      if (result.success) {
        res.status(201).json({
          success: true,
          message: `Successfully processed ${result.processedCount} earthquake records`,
          ...result
        });
      } else {
        res.status(500).json({
          success: false,
          message: `Batch failed at index ${result.batchIndex}`,
          ...result
        });
      }

    } catch (error) {
      const err = error as Error;
      res.status(500).json({ 
        success: false, 
        error: 'Batch transaction failed',
        details: err.message 
      });
    }
  });

  router.get('/plate/:plateId', async (req: Request, res: Response) => {
    try {
      const plateId = parseInt(req.params.plateId);
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const earthquakes = await earthquakeController.getEarthquakesByPlateId(plateId, limit);
      res.json(earthquakes);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch earthquakes for plate' });
    }
  });

  router.get('/stress-history', async (req: Request, res: Response) => {
    try {
      const plateId = req.query.plateId ? parseInt(req.query.plateId as string) : undefined;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      const history = await earthquakeController.getStressHistory(plateId, limit);
      res.json(history);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch stress history' });
    }
  });

  router.post('/stress-history', async (req: Request, res: Response) => {
    try {
      const { plateId, stressValue } = req.body;
      
      if (typeof plateId !== 'number' || typeof stressValue !== 'number') {
        res.status(400).json({ error: 'Invalid stress history data' });
        return;
      }

      const id = await earthquakeController.addStressHistory(plateId, stressValue);
      res.status(201).json({ success: true, id, message: 'Stress history added' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to add stress history' });
    }
  });

  return router;
}
