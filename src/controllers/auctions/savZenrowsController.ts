// src/controllers/domains/savZenrowsController.ts
import { Request, Response } from "express";
import { kafka } from "../../config/kafka";
import { SCRAPER_REQUEST_TOPIC } from "../../config/config";
import { v4 as uuid } from "uuid";
import { ScraperRequestEvent } from "../../kafka/scraper/dto/ScraperRequestEvent";
import { validateSavZenrowsParams } from "../../service/domains/savZenrowsService";

export const scrapeSavAuctionDetailsViaZenrows = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { domain, auctionId, priority } = req.body as {
      domain?: string;
      auctionId?: string;
      priority?: number;
    };

    // 1️⃣ Validate input
    const validation = validateSavZenrowsParams({ domain, auctionId });
    if (!validation.isValid) {
      res.status(400).json({ success: false, message: validation.error });
      return;
    }

    if (typeof priority !== "number" || priority < 1 || priority > 10) {
      res.status(400).json({
        success: false,
        message: "priority must be a number between 1 and 10",
      });
      return;
    }

    // 2️⃣ Build Kafka Event
    const event: ScraperRequestEvent = {
      event: "SCRAPER_REQUEST",
      version: "1.0",

      request_id: uuid(),
      priority,

      target: {
        platform: "sav",
        strategy: "bid_history",
      },

      payload: {
        domain: domain!, // 👈 tell TS: "ye undefined nahi hoga"
        auctionId: auctionId!,
        provider: "zenrows",
      },

      meta: {
        source: "api",
        route: "/domains/sav/zenrows/bid-history",
        requested_at: new Date().toISOString(),
      },
    };

    // 3️⃣ Send to Kafka
    const producer = kafka.producer();
    await producer.connect();
    await producer.send({
      topic: SCRAPER_REQUEST_TOPIC,
      messages: [{ key: event.request_id, value: JSON.stringify(event) }],
    });
    await producer.disconnect();

    // 4️⃣ Respond immediately
    res.status(202).json({
      success: true,
      message: "SAV ZenRows scrape request queued successfully",
      request_id: event.request_id,
      priority,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to queue SAV ZenRows scrape request",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
