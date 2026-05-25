import { Router, Request, Response } from 'express';
import { PlateController } from '../controllers/plateController.js';

export function createPlateRouter(plateController: PlateController): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    try {
      const plates = await plateController.getAllPlates();
      res.json(plates);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch plates' });
    }
  });

  router.get('/:id', async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const plate = await plateController.getPlateById(id);
      if (!plate) {
        res.status(404).json({ error: 'Plate not found' });
        return;
      }
      res.json(plate);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch plate' });
    }
  });

  router.put('/:id/position', async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const { x, y } = req.body;
      
      if (typeof x !== 'number' || typeof y !== 'number') {
        res.status(400).json({ error: 'Invalid position coordinates' });
        return;
      }

      await plateController.updatePlatePosition(id, x, y);
      res.json({ success: true, message: 'Plate position updated' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update plate position' });
    }
  });

  return router;
}
