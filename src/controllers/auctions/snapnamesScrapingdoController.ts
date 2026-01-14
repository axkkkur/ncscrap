import { Request, Response } from "express";
import { kafka } from "../../config/kafka";
import { SCRAPER_REQUEST_TOPIC } from "../../config/config";
import { v4 as uuid } from "uuid";
import { ScraperRequestEvent } from "../../kafka/scraper/dto/ScraperRequestEvent";
import { validateSnapnamesParams } from "../../service/domains/snapnamesService";

export const proxySnapnamesViaScrapedo = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const payload = req.body || {};
    const { priority } = payload;

    const validation = validateSnapnamesParams(payload);
    if (!validation.isValid) {
      res.status(400).json({ success: false, message: validation.error });
      return;
    }

    if (typeof priority !== "number" || priority < 1 || priority > 10) {
      res.status(400).json({
        success: false,
        message: "priority must be between 1 and 10",
      });
      return;
    }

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
        ...req.body,
        provider: "scrapedo",
      },

      meta: {
        source: "api",
        route: "/domains/snapnames/scrapedo/scrape",
        requested_at: new Date().toISOString(),
      },
    };

    const producer = kafka.producer();
    await producer.connect();
    await producer.send({
      topic: SCRAPER_REQUEST_TOPIC,
      messages: [{ key: event.request_id, value: JSON.stringify(event) }],
    });
    await producer.disconnect();

    res.status(202).json({
      success: true,
      message: "SnapNames ScrapeDo request queued",
      request_id: event.request_id,
      priority,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to queue SnapNames request",
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
