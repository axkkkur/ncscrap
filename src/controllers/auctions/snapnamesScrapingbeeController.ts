// src/controllers/domains/snapnamesScrapingbeeController.ts
import { Request, Response } from "express";
import { kafka } from "../../config/kafka";
import { SCRAPER_REQUEST_TOPIC } from "../../config/config";
import { v4 as uuid } from "uuid";
import { ScraperRequestEvent } from "../../kafka/scraper/dto/ScraperRequestEvent";
import { validateSnapnamesParams } from "../../service/domains/snapnamesService";

export const scrapeSnapnamesViaScrapingBee = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const params = req.body || {};
    const { priority } = params as { priority?: number };

    // 1️⃣ Validate scraping params
    const validation = validateSnapnamesParams(params);
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }

    // 2️⃣ Validate priority
    if (typeof priority !== "number" || priority < 1 || priority > 10) {
      res.status(400).json({
        success: false,
        message: "priority must be a number between 1 and 10",
      });
      return;
    }

    // 3️⃣ Build Kafka Event
    const event: ScraperRequestEvent = {
      event: "SCRAPER_REQUEST",
      version: "1.0",

      request_id: uuid(),
      priority,

      target: {
        platform: "snapnames",
        strategy: "active_auction",
      },

      payload: {
        ...params,
        provider: "scrapingbee",
      },

      meta: {
        source: "api",
        route: "/domains/snapnames/scrapingbee/scrape",
        requested_at: new Date().toISOString(),
      },
    };

    // 4️⃣ Send to Kafka
    const producer = kafka.producer();
    await producer.connect();
    await producer.send({
      topic: SCRAPER_REQUEST_TOPIC,
      messages: [{ key: event.request_id, value: JSON.stringify(event) }],
    });
    await producer.disconnect();

    // 5️⃣ Immediate response
    res.status(202).json({
      success: true,
      message: "SnapNames scrape request queued successfully",
      request_id: event.request_id,
      priority,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to queue SnapNames scrape request",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
