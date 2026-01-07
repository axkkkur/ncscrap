import { kafka } from '../../config/kafka';
import { SCRAPER_RESPONSE_TOPIC } from '../../config/config';
import { logger } from '../../config/logger';
import { ScraperResponse } from './types';

class ScraperProducer {
  private producer = kafka.producer();

  async connect(): Promise<void> {
    await this.producer.connect();
  }

  async disconnect(): Promise<void> {
    await this.producer.disconnect();
  }

  async sendResponse(resp: ScraperResponse): Promise<void> {
    await this.producer.send({
      topic: SCRAPER_RESPONSE_TOPIC,
      messages: [{
        key: resp.request_id,
        value: JSON.stringify(resp),
      }],
    });
    logger.info('Scraper response sent', { request_id: resp.request_id, platform: resp.platform, strategy: resp.strategy });
  }
}

export const scraperProducer = new ScraperProducer();


