import { Request, Response } from "express";
import { validateGoDaddyParams } from "../../service/domains/godaddyService";
import { kafka } from "../../config/kafka";
import { SCRAPER_REQUEST_TOPIC } from "../../config/config";
import { v4 as uuid } from "uuid";
import { ScraperRequestEvent } from "../../kafka/scraper/dto/ScraperRequestEvent";

export const getGodaddyBidHistoryViaScrapingBee = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { domain, auctionId, priority } = req.body as {
      domain?: string;
      auctionId?: string;
      priority?: number;
    };

    // 1️⃣ Validate parameters
    const validation = validateGoDaddyParams({ domain, auctionId });
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }

    // 2️⃣ Validate priority (USER DEFINED)
    if (typeof priority !== "number" || priority < 1 || priority > 10) {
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
        platform: "godaddy",
        strategy: "bid_history",
      },

      payload: {
        domain: domain!,
        auctionId: auctionId!,
      },

      meta: {
        source: "api",
        route: "/auctions/godaddy/bid-history-scrapingbee",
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

    // 5️⃣ Respond immediately
    res.status(202).json({
      success: true,
      message: "Scrape request queued successfully",
      request_id: event.request_id,
      priority,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to queue GoDaddy scrape request",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
