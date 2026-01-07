import { kafka } from '../../config/kafka';
import { SCRAPER_REQUEST_TOPIC } from '../../config/config';
import { logger } from '../../config/logger';
import { ScraperRequest, ScraperResponse } from './types';
import { dispatchScrape } from './dispatcher';
import { scraperProducer } from './producer';

class ScraperConsumer {
  private consumer = kafka.consumer({ groupId: 'nk-scraper-consumer' });
  private running = false;

  async start(): Promise<void> {
    if (this.running) return;
    await scraperProducer.connect();
    await this.consumer.connect();
    await this.consumer.subscribe({ topic: SCRAPER_REQUEST_TOPIC, fromBeginning: false });
    this.running = true;

    await this.consumer.run({
      autoCommit: true,
      eachMessage: async ({ message }) => {
        const raw = message.value?.toString();
        if (!raw) return;
        let req: ScraperRequest;
        try {
          req = JSON.parse(raw);
        } catch {
          logger.warn('Invalid JSON in scraper_request', { raw });
          return;
        }

        if (req.request_type !== 'scraper_request' || !req.request_id) {
          logger.warn('Skipping non-scraper_request message', { req });
          return;
        }

        const base: Omit<ScraperResponse, 'result'> = {
          request_type: 'scraper_response',
          request_id: req.request_id,
          platform: req.platform,
          strategy: req.strategy,
          metadata: req.metadata,
          processedAt: new Date().toISOString(),
        };

        try {
          const data = await dispatchScrape(req);
          const resp: ScraperResponse = { ...base, result: { success: true, data } };
          await scraperProducer.sendResponse(resp);
        } catch (err: any) {
          const resp: ScraperResponse = { ...base, result: { success: false, error: err?.message || String(err) } };
          await scraperProducer.sendResponse(resp);
        }
      },
    });

    logger.info(`ScraperConsumer running on topic ${SCRAPER_REQUEST_TOPIC}`);
  }

  async stop(): Promise<void> {
    if (!this.running) return;
    await this.consumer.stop();
    await this.consumer.disconnect();
    await scraperProducer.disconnect();
    this.running = false;
  }
}

export const scraperConsumer = new ScraperConsumer();
