import { Request, Response } from "express";
import { validateNamecheapParams } from "../../service/domains/namecheapService";
import { kafka } from "../../config/kafka";
import { SCRAPER_REQUEST_TOPIC } from "../../config/config";
import { v4 as uuid } from "uuid";
import { ScraperRequestEvent } from "../../kafka/scraper/dto/ScraperRequestEvent";

/**
 * POST /api/domains/auctions/namecheap/scrape
 * Body: { domain: string, priority: number }
 *
 * Queues Namecheap auction scrape via Kafka
 */
export const scrapeNamecheapAuction = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { domain, priority } = req.body as {
      domain?: string;
      priority?: number;
    };

    // 1️⃣ Validate domain
    const validation = validateNamecheapParams({ domain });
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }

    // 2️⃣ Validate user-defined priority (1–10)
    if (
      typeof priority !== "number" ||
      priority < 1 ||
      priority > 10
    ) {
      res.status(400).json({
        success: false,
        message: "priority must be a number between 1 and 10",
      });
      return;
    }

    // 3️⃣ Build Kafka event
    const event: ScraperRequestEvent = {
      event: "SCRAPER_REQUEST",
      version: "1.0",

      request_id: uuid(),
      priority, // 👈 USER PROVIDED

      target: {
        platform: "namecheap",
        strategy: "bid_history",
      },

      payload: {
        domain: domain!,
        provider: "scrapingbee", // 👈 DEFAULT provider for this route
      },

      meta: {
        source: "api",
        route: "/auctions/namecheap/scrape",
        requested_at: new Date().toISOString(),
      },
    };

    // 4️⃣ Send to Kafka
    const producer = kafka.producer();
    await producer.connect();

    await producer.send({
      topic: SCRAPER_REQUEST_TOPIC,
      messages: [
        {
          key: event.request_id,
          value: JSON.stringify(event),
        },
      ],
    });

    await producer.disconnect();

    // 5️⃣ Immediate async response
    res.status(202).json({
      success: true,
      message: "Namecheap scrape request queued successfully",
      request_id: event.request_id,
      priority,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to queue Namecheap scrape request",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
