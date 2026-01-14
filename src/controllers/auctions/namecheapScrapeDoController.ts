// src/controllers/auctions/namecheapScrapeDoController.ts
import { Request, Response } from "express";
import { validateNamecheapParams } from "../../service/domains/namecheapService";
import { kafka } from "../../config/kafka";
import { SCRAPER_REQUEST_TOPIC } from "../../config/config";
import { v4 as uuid } from "uuid";
import { ScraperRequestEvent } from "../../kafka/scraper/dto/ScraperRequestEvent";

// export interface NamecheapBidItem {
//   name: string;
//   bid: number;
//   date: string;
//   auto: boolean;
// }

/**
 * POST /api/domains/auctions/namecheap/bid-history-scrapedo
 * Body: { domain: string }
 * Scrapes Namecheap auction page to fetch bid history using ScrapeDo.
 */
export const getNamecheapScrapeDoController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { domain, priority } = req.body as {
      domain?: string;
      priority?: number;
    };

    const validation = validateNamecheapParams({ domain });
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }

    // 2️⃣ Validate user-defined priority (1–10)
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
      priority, // 👈 USER DEFINED

      target: {
        platform: "namecheap",
        strategy: "bid_history",
      },

      payload: {
        domain: domain!,
        provider: "scrapedo", // 👈 IMPORTANT DIFFERENTIATOR
      },

      meta: {
        source: "api",
        route: "/auctions/namecheap/bid-history-scrapedo",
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
      message: "Scrape request queued successfully (ScrapeDo)",
      request_id: event.request_id,
      priority,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to queue Namecheap ScrapeDo scrape request",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

// // Generate URL from domain
// const url = `https://www.namecheap.com/market/${domain}/`;

// logger.info("Scraping Namecheap auction via ScrapeDo", { url, domain });

// try {
//   // Fetch HTML using ScrapeDo
//   const html = await scrapedoGetHtml(
//     url,
//     {
//       waitSelector: ".bid-row, .auction-bid, .bid-item, table tbody tr",
//       width: 1920,
//       height: 1080,
//     },
//     {
//       "User-Agent":
//         "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36",
//       "Accept-Language": "en-US,en;q=0.9",
//       Referer: "https://www.google.com",
//     }
//   );

//   const $: CheerioAPI = cheerio.load(html);

//   // Extract bid history from the table structure
//   const bidItems: NamecheapBidItem[] = [];

//   // Find all bid rows in the table - adjust selectors based on Namecheap's structure
//   $(".bid-row, .auction-bid, .bid-item").each(
//     (index: number, element: any) => {
//       const $row = $(element);

//       // Extract bidder name
//       const bidderName = $row
//         .find(".bidder-name, .bidder, .user-name")
//         .first()
//         .text()
//         .trim();

//       // Extract bid amount
//       const amountText = $row
//         .find(".bid-amount, .amount, .price")
//         .first()
//         .text()
//         .trim();
//       const amount = parseFloat(amountText.replace(/[$,]/g, "")) || 0;

//       // Extract date
//       const dateText = $row
//         .find(".bid-date, .date, .timestamp")
//         .first()
//         .text()
//         .trim();

//       // Check if it's an auto bid
//       const isAuto =
//         $row.find(".auto-bid, .proxy-bid").length > 0 ||
//         $row.text().toLowerCase().includes("auto") ||
//         $row.text().toLowerCase().includes("proxy");

//       if (bidderName && amount > 0) {
//         bidItems.push({
//           name: bidderName,
//           bid: amount,
//           date: dateText,
//           auto: isAuto,
//         });
//       }
//     }
//   );

//   // Alternative selector if the above doesn't work
//   if (bidItems.length === 0) {
//     $("tr").each((index: number, element: any) => {
//       const $row = $(element);
//       const cells = $row.find("td");

//       if (cells.length >= 3) {
//         const bidderName = $(cells[0]).text().trim();
//         const amountText = $(cells[1]).text().trim();
//         const dateText = $(cells[2]).text().trim();

//         const amount = parseFloat(amountText.replace(/[$,]/g, "")) || 0;
//         const isAuto =
//           $row.text().toLowerCase().includes("auto") ||
//           $row.text().toLowerCase().includes("proxy");

//         if (bidderName && amount > 0) {
//           bidItems.push({
//             name: bidderName,
//             bid: amount,
//             date: dateText,
//             auto: isAuto,
//           });
//         }
//       }
//     });
//   }

//   if (bidItems.length === 0) {
//     res.status(200).json({
//       success: true,
//       domain: domain!,
//       count: 0,
//       data: [],
//       note: "No bid history found for this auction.",
//     });
//     return;
//   }

//   logger.info("Successfully scraped Namecheap auction via ScrapeDo", {
//     domain,
//     bidCount: bidItems.length,
//   });

//   res.status(200).json({
//     success: true,
//     domain: domain!,
//     count: bidItems.length,
//     data: bidItems,
//   });
// } catch (error) {
//   logger.error("Failed to scrape Namecheap auction via ScrapeDo", {
//     domain,
//     error: error instanceof Error ? error.message : String(error),
//   });
//   throw error;
// }
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       message: "Error scraping Namecheap auction via ScrapeDo",
//       error: error instanceof Error ? error.message : String(error),
//     });
//   }
// };
