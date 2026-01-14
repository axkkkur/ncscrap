import { Request, Response } from 'express';
import { logger } from '../config/logger';
import {
  getAllWebhookUrls,
  getWebhookDataByUrl,
  getLatestWebhookData
} from '../service/webhook/webhookService';

/**
 * Get all unique webhook URLs
 */
export const getUrls = async (req: Request, res: Response): Promise<void> => {
  try {
    const urls = await getAllWebhookUrls();

    res.status(200).json({
      success: true,
      count: urls.length,
      data: urls
    });
  } catch (error) {
    logger.error('Error getting webhook URLs:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });  
  }
};

/**
 * Get webhook data history for a specific URL
 */
export const getDataByUrl = async (req: Request, res: Response): Promise<void> => {
  try { 
    const { url } = req.params;
    const { limit } = req.query;

    // Default limit to 10 or parse from query                                                                                             
    const parsedLimit = limit ? parseInt(limit as string, 10) : 10;

    const webhooks = await getWebhookDataByUrl(url, parsedLimit);

    res.status(200).json({
      success: true,
      count: webhooks.length,
      data: webhooks
    });
  } catch (error) {
    logger.error('Error getting webhook data by URL:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};

/**
 * Get the latest webhook data for a URL
 */
export const getLatestData = async (req: Request, res: Response): Promise<void> => {
  try {
    const { url } = req.params;

    const webhook = await getLatestWebhookData(url);

    if (!webhook) {
      res.status(404).json({
        success: false,
        error: 'No webhook data found for this URL'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: webhook
    });
  } catch (error) {                                                                            
    logger.error('Error getting latest webhook data:', error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
};
