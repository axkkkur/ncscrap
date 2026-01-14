import { kafka } from "../../config/kafka";
import {
  SCRAPER_REQUEST_TOPIC,
  SCRAPER_RESPONSE_TOPIC,
} from "../../config/config";
import { logger } from "../../config/logger";
import { dispatchScrape } from "./dispatcher";
import { scraperProducer } from "./producer";
import { ScraperRequestEvent } from "./dto/ScraperRequestEvent";
import { ScraperResponseEvent } from "./dto/ScraperResponseEvent";

const queue: ScraperRequestEvent[] = [];
let processing = false;

/* ---------------- Queue helpers ---------------- */

function addToQueue(event: ScraperRequestEvent) {
  queue.push(event);
  queue.sort((a, b) => b.priority - a.priority); // high priority first
  processQueue();
}
async function processQueue() {
  if (processing) return;
  processing = true;

  while (queue.length > 0) {
    const job = queue.shift()!;
    const startedAt = Date.now();

    try {
      const data = await dispatchScrape(job);

      const responseEvent: ScraperResponseEvent = {
        event: "SCRAPER_RESPONSE",
        version: "1.0",
        request_id: job.request_id,
        success: true,
        target: job.target,
        data,
        meta: {
          finished_at: new Date().toISOString(),
          duration_ms: Date.now() - startedAt,
        },
      };

      await scraperProducer.sendResponse(responseEvent);

      logger.info("📤 Scraper response emitted", {
        request_id: job.request_id,
      });
    } catch (err) {
      const responseEvent: ScraperResponseEvent = {
        event: "SCRAPER_RESPONSE",
        version: "1.0",
        request_id: job.request_id,
        success: false,
        target: job.target,
        error: err instanceof Error ? err.message : String(err),
        meta: {
          finished_at: new Date().toISOString(),
          duration_ms: Date.now() - startedAt,
        },
      };

      await scraperProducer.sendResponse(responseEvent);

      logger.error("❌ Scrape failed & response emitted", {
        request_id: job.request_id,
        error: responseEvent.error,
      });
    }
  }

  processing = false;
}

/* ---------------- Kafka Consumer ---------------- */

class ScraperConsumer {
  private consumer = kafka.consumer({ groupId: "nk-scraper-consumer" });
  private running = false;

  async start(): Promise<void> {
    if (this.running) return;

    await scraperProducer.connect();
    await this.consumer.connect();

    await this.consumer.subscribe({
      topic: SCRAPER_REQUEST_TOPIC,
      fromBeginning: false,
    });

    this.running = true;

    await this.consumer.run({
      autoCommit: true, // OK for now
      eachMessage: async ({ message }) => {
        const raw = message.value?.toString();
        if (!raw) return;

        let event: ScraperRequestEvent;
        try {
          event = JSON.parse(raw);
        } catch {
          logger.warn("Invalid JSON in scraper_request", { raw });
          return;
        }

        if (event.event !== "SCRAPER_REQUEST") {
          logger.warn("Skipping non SCRAPER_REQUEST event", { event });
          return;
        }

        logger.info("📥 Scraper request received", {
          request_id: event.request_id,
          platform: event.target.platform,
          priority: event.priority,
        });

        addToQueue(event);
      },
    });

    logger.info(`ScraperConsumer running on ${SCRAPER_REQUEST_TOPIC}`);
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
