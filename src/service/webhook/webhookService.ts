import Webhook from '../../models/Webhook';
import { logger } from '../../config/logger';

/**
 * Save webhook data to the database
 * @param url The URL associated with the webhook data
 * @param data The data to be stored
 * @returns The saved webhook document
 */
export const saveWebhookData = async (url: string, data: any) => {
  try {
    const webhook = new Webhook({
      url,
      data
    });

    const saved = await webhook.save();
    logger.info(`Webhook data saved to database for URL: ${url}`);
    return saved;
  } catch (error) {
    logger.error(`Error saving webhook data: ${error}`);
    throw error;
  }
};

/**
 * Retrieve webhook data for a specific URL
 * @param url The URL to search for
 * @param limit Optional limit for number of results
 * @returns Array of webhook data for the URL
 */
export const getWebhookDataByUrl = async (url: string, limit = 10) => {
  try {
    const webhooks = await Webhook.find({ url })
      .sort({ createdAt: -1 })
      .limit(limit);

    return webhooks;
  } catch (error) {
    logger.error(`Error retrieving webhook data: ${error}`);
    throw error;
  }
};

/**
 * Get the latest webhook data for a URL
 * @param url The URL to search for
 * @returns The most recent webhook data for the URL or null if none exists
 */
export const getLatestWebhookData = async (url: string) => {
  try {
    const webhook = await Webhook.findOne({ url })
      .sort({ createdAt: -1 });

    return webhook;
  } catch (error) {
    logger.error(`Error retrieving latest webhook data: ${error}`);
    throw error;
  }
};

/**
 * Get all stored webhook URLs (distinct)
 * @returns Array of unique URLs
 */
export const getAllWebhookUrls = async () => {
  try {
    const urls = await Webhook.distinct('url');
    return urls;
  } catch (error) {
    logger.error(`Error retrieving webhook URLs: ${error}`);
    throw error;
  }
};
