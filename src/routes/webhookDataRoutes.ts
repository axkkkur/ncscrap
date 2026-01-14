import express, { Request, Response, NextFunction } from 'express';
import { getUrls, getDataByUrl, getLatestData } from '../controllers/webhookDataController';

const router = express.Router();

// Get all unique URLs
router.get('/urls', getUrls as express.RequestHandler);

// Get webhook data history for a specific URL (encoded in request body)
router.post( '/data', (req: Request, res: Response, next: NextFunction): void => {
  const { url } = req.body;
  if (!url) {
    res.status(400).json({ success: false, error: 'URL is required' });
    return;
  }
  req.params.url = url;
  next();
}, getDataByUrl as express.RequestHandler);

// Get latest webhook data for a URL (encoded in request body)
router.post('/latest', (req: Request, res: Response, next: NextFunction): void => {
  const { url } = req.body;
  if (!url) {
    res.status(400).json({ success: false, error: 'URL is required' });
    return;
  }
  req.params.url = url;
  next();
}, getLatestData as express.RequestHandler);

export default router; 