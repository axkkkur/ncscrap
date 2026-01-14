// src/controllers/domains/savScrapeDoController.ts
import { Request, Response } from "express";
import { kafka } from "../../config/kafka";
import { SCRAPER_REQUEST_TOPIC } from "../../config/config";
import { v4 as uuid } from "uuid";
import { ScraperRequestEvent } from "../../kafka/scraper/dto/ScraperRequestEvent";
// import * as cheerio from "cheerio";
// import type { AnyNode } from "domhandler";
// import { scrapedoGetHtml } from "../../config/scrapedo";

/** ====== Config (parsing only) ====== */
// Optional: pass logged-in cookies if SAV gates Bid History
// const COOKIE = process.env.COOKIE ?? ""; // e.g. 'cf_clearance=...; sessionid=...'

// const WAIT_SELECTOR = ".card-body table tbody tr";
// const WIDTH = 1920;
// const HEIGHT = 1080;

// export type SavBidRow = { bidder: string; bid: string; date: string };

/**
 * POST /api/domains/sav/scrapeDo/details
 * Body: { domain: string, auctionId: string }
 * Scrapes Bid History using Scrape.do (network handled by scrapedoGetHtml).
 */
export async function getSavAuctionDetailsViaScrapeDo(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const { domain, auctionId, priority } = req.body as {
      domain?: string;
      auctionId?: string;
      priority?: number;
    };

    if (!domain || !auctionId) {
      res.status(400).json({
        success: false,
        message: "Both 'domain' and 'auctionId' are required",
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
        domain,
        auctionId,
        provider: "scrapedo",
      },
      meta: {
        source: "api",
        route: "/domains/sav/scrapeDo/details",
        requested_at: new Date().toISOString(),
      },
    };

    //Send to Kafka
    const producer = kafka.producer();
    await producer.connect();
    await producer.send({
      topic: SCRAPER_REQUEST_TOPIC,
      messages: [{ key: event.request_id, value: JSON.stringify(event) }],
    });
    await producer.disconnect();
    res.status(202).json({
      success: true,
      message: "SAV scrape request queued successfully",
      request_id: event.request_id,
      priority,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Failed to queue SAV scrape request",
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

// const targetUrl = `https://www.sav.com/auctions/details/${encodeURIComponent(
//   String(auctionId).trim()
// )}/${encodeURIComponent(String(domain).trim())}`;

// // 1) Fetch rendered HTML via Scrape.do (all network bits handled by client)
// const html = await scrapedoGetHtml(
//   targetUrl,
//   {
//     waitSelector: WAIT_SELECTOR,
//     width: WIDTH,
//     height: HEIGHT,
//   },
//   {
//     "User-Agent":
//       "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36",
//     "Accept-Language": "en-US,en;q=0.9",
//     Referer: "https://www.google.com",
//     ...(COOKIE ? { Cookie: COOKIE } : {}),
//   }
// );

// // 2) Load Cheerio
// const $ = cheerio.load(html);

// // 3) Locate the **Bid History** table (robust but faithful to your working script)
// const allTables = $("table").toArray() as AnyNode[];
// let table: cheerio.Cheerio<AnyNode> | null = null;
// let idxBidder = 0,
//   idxBid = 1,
//   idxDate = 2;

// // Pass 1: prefer a table under a card titled “Bid History”
// for (const t of allTables) {
//   const $t = $(t as any);
//   const headers = $t
//     .find("thead th, thead td, tr th")
//     .toArray()
//     .map((el) =>
//       $(el as any)
//         .text()
//         .trim()
//         .toLowerCase()
//     );

//   const hasBidder = headers.some((h) => /bidder|user/.test(h));
//   const hasBid =
//     headers.some((h) => /^(bid|amount|price)$/.test(h)) ||
//     headers.some((h) => /(amount|price)/.test(h));
//   const hasDate = headers.some((h) => /date|time/.test(h));

//   if (
//     (hasBidder && hasBid) ||
//     (hasBid && hasDate) ||
//     (hasBidder && hasDate)
//   ) {
//     const card = $t.closest(".card");
//     const cardTitle = card
//       .find(".card-header, h2, h3")
//       .first()
//       .text()
//       .trim()
//       .toLowerCase();
//     if (/bid\s*history/.test(cardTitle)) {
//       const ib = headers.findIndex((h) => /bidder|user/.test(h));
//       const iaExact = headers.findIndex((h) =>
//         /^(bid|amount|price)$/.test(h)
//       );
//       const iaLoose = headers.findIndex((h) => /(amount|price)/.test(h));
//       const id = headers.findIndex((h) => /date|time/.test(h));
//       if (ib >= 0) idxBidder = ib;
//       if (iaExact >= 0) idxBid = iaExact;
//       else if (iaLoose >= 0) idxBid = iaLoose;
//       if (id >= 0) idxDate = id;

//       table = $t;
//       break;
//     }
//   }
// }

// // Fallback: first table inside a card that mentions “Bid History”
// if (!table || !table.length) {
//   const bidCard = $(".card").filter((_, el) =>
//     /bid\s*history/i.test($(el).find(".card-header, h2, h3").text())
//   );
//   const candidate = bidCard.find("table").first();
//   if (candidate.length) table = candidate as any;
// }

// if (!table || !table.length) {
//   res.status(200).json({
//     success: true,
//     url: targetUrl,
//     count: 0,
//     data: [],
//     note: "Could not locate the Bid History table.",
//   });
//   return;
// }

// // 4) Extract rows from that table
// const rowsEl = table.find("tbody tr").toArray() as AnyNode[];

// // Try to detect column indices from thead, if available
// const headerCells = table.find("thead th, thead td, tr th").toArray();
// if (headerCells.length) {
//   const heads = headerCells.map((h) =>
//     $(h as any)
//       .text()
//       .trim()
//       .toLowerCase()
//   );
//   const ib = heads.findIndex((h) => /bidder|user/.test(h));
//   const iaExact = heads.findIndex((h) => /^(bid|amount|price)$/.test(h));
//   const iaLoose = heads.findIndex((h) => /(amount|price)/.test(h));
//   const id = heads.findIndex((h) => /date|time/.test(h));
//   if (ib >= 0) idxBidder = ib;
//   if (iaExact >= 0) idxBid = iaExact;
//   else if (iaLoose >= 0) idxBid = iaLoose;
//   if (id >= 0) idxDate = id;
// }

// const text = (el?: AnyNode) =>
//   (el ? $(el as any).text() : "").replace(/\s+/g, " ").trim();

// const items = rowsEl
//   .map((tr) => {
//     const tds = $(tr as any)
//       .find("td, th")
//       .toArray() as AnyNode[];
//     if (tds.length < 2) return null;

//     const bIdx = Math.min(idxBidder, tds.length - 1);
//     const aIdx = Math.min(idxBid, tds.length - 1);
//     const dIdx = Math.min(idxDate, tds.length - 1);

//     const bidder = text(tds[bIdx]);
//     const bid = text(tds[aIdx]);
//     const date = text(tds[dIdx]);

//     const looksLikeBid = /\$|€|£|₹|¥|[0-9]/.test(bid) && !!bidder && !!date;
//     return looksLikeBid ? { bidder, bid, date } : null;
//   })
//   .filter(Boolean) as SavBidRow[];

// const normalized = items.map((it) => ({
//   name: it.bidder,
//   bid: (() => {
//     const n = parseFloat(String(it.bid).replace(/[^0-9.]/g, ""));
//     return Number.isFinite(n) ? n : 0;
//   })(),
//   date: (() => {
//     const m = String(it.date)
//       .trim()
//       .match(
//         /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(am|pm)\s+(CDT|CST)$/i
//       );
//     if (!m) return String(it.date);
//     const mm = parseInt(m[1], 10);
//     const dd = parseInt(m[2], 10);
//     const yyyy = parseInt(m[3], 10);
//     let hh = parseInt(m[4], 10);
//     const min = parseInt(m[5], 10);
//     const ap = m[6].toLowerCase();
//     const tz = m[7].toUpperCase();
//     if (ap === "pm" && hh < 12) hh += 12;
//     if (ap === "am" && hh === 12) hh = 0;
//     const offset = tz === "CDT" ? 5 : 6; // CDT=UTC-5, CST=UTC-6
//     const utcMs = Date.UTC(yyyy, mm - 1, dd, hh + offset, min, 0);
//     return new Date(utcMs).toISOString();
//   })(),
//   auto: false,
// }));

// res.status(200).json({
//   success: true,
//   domain: String(domain),
//   count: normalized.length,
//   data: normalized,
// });
//   } catch (err) {
//     const message = err instanceof Error ? err.message : String(err);
//     res.status(502).json({
//       success: false,
//       error: message,
//     });
//   }
// }
