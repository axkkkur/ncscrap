import { Request, Response } from "express";
import {
  getDropCatchBidHistory,
  validateDropCatchParams,
} from "../../service/domains/dropcatchService";
import { kafka } from "../../config/kafka";
import { SCRAPER_REQUEST_TOPIC } from "../../config/config";
import { v4 as uuid } from "uuid";
import { ScraperRequestEvent } from "../../kafka/scraper/dto/ScraperRequestEvent";
/**
 * POST /api/domains/auctions/dropcatch/bid-history
 * Body: { domain: string, auctionId: string | number, pageNumber?: number, pageSize?: number }
 * Calls DropCatch public API to fetch auction bid history.
 */
export const getDropcatchScrapingBeeController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      domain,
      pageNumber = 1,
      pageSize = 50,
      priority,
    } = req.body as {
      domain?: string;
      pageNumber?: number;
      pageSize?: number;
      priority?: number;
    };

    // Validate parameters
    const validation = validateDropCatchParams({ domain });
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }
    if (typeof priority !== "number" || priority < 1 || priority > 10) {
      res.status(400).json({
        success: false,
        message: "priority must be a number between 1 and 10",
      });
      return;
    }
    // Build Kafka event
    const event: ScraperRequestEvent = {
      event: "SCRAPER_REQUEST",
      version: "1.0",
      request_id: uuid(),
      priority,
      target: {
        platform: "dropcatch",
        strategy: "bid_history",
      },
      payload: {
        domain: domain!,
        pageNumber,
        pageSize,
      },
      meta: {
        source: "api",
        route: "/auctions/dropcatch/bid-history",
        requested_at: new Date().toISOString(),
      },
    };
    // Send event to Kafka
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

    res.status(202).json({
      success: true,
      message: "Scrape request queued successfully",
      request_id: event.request_id,
      priority,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to queue DropCatch scrape request",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
