// src/kafka/scraper/producer.ts
import { kafka } from "../../config/kafka";
import { SCRAPER_RESPONSE_TOPIC } from "../../config/config";
import { logger } from "../../config/logger";
import { ScraperResponseEvent } from "./dto/ScraperResponseEvent";

class ScraperProducer {
  private producer = kafka.producer();

  async connect(): Promise<void> {
    await this.producer.connect();
  }

  async disconnect(): Promise<void> {
    await this.producer.disconnect();
  }

  async sendResponse(event: ScraperResponseEvent): Promise<void> {
    await this.producer.send({
      topic: SCRAPER_RESPONSE_TOPIC,
      messages: [
        {
          key: event.request_id,
          value: JSON.stringify(event),
        },
      ],
    });

    logger.info("📤 Scraper response sent", {
      request_id: event.request_id,
      platform: event.target.platform,
      strategy: event.target.strategy,
      success: event.success,
    });
  }
}

export const scraperProducer = new ScraperProducer();