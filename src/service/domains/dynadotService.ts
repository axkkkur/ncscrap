// import { logger } from "../../config/logger";
// import { scrapingBeeService } from "../../config/scrapingbee";
// import * as cheerio from "cheerio";

// /**
//  * Dynadot Service
//  * Handles all Dynadot auction operations
//  */

// export interface DynadotBidHistoryParams {
//   domain: string;
// }

// export interface DynadotBidItem {
//   name: string;
//   bid: number;
//   date: string;
//   auto: boolean;
// }

// export interface DynadotBidHistoryResponse {
//   success: boolean;
//   url: string;
//   count: number;
//   data: DynadotBidItem[];
//   currency: string | null;
// }

// /**
//  * Scrape Dynadot auction page using ScrapingBee
//  */
// export async function scrapeDynadotBidHistory(
//   params: DynadotBidHistoryParams
// ): Promise<DynadotBidHistoryResponse> {
//   const { domain } = params;

//   const url = `https://www.dynadot.com/market/auction/${encodeURIComponent(
//     domain
//   )}`;

//   logger.info("Scraping Dynadot auction page", { url, domain });

//   try {
//     // // Use ScrapingBee to scrape the page
//     const html = await scrapingBeeService.scrapeHtml(url, {
//       renderJs: false, // Dynadot doesn't need JavaScript rendering
//       wait: 2000,
//       premiumProxy: false,
//     });

//     // Parse HTML with cheerio
//     const $ = cheerio.load(html);

//     // Scope to the bid history tab if present, fallback to whole doc
//     const container = $("#bid-history");
//     const $scope = container.length > 0 ? container : $("body");

//     const rows = $scope.find("div.bid-info-row").toArray();
//     // First row is header (Bidder | Bid | Time)
//     const dataRows = rows.slice(1);

//     type RawBid = {
//       bidderId: string;
//       isProxy: boolean;
//       amount: number;
//       time: string;
//     };
//     const parsed: RawBid[] = [];
//     const currencySet = new Set<string>();

//     for (const rowEl of dataRows) {
//       const cells = $(rowEl).find("span.bid-info-td");
//       if (cells.length < 3) continue;

//       const bidderText = $(cells[0]).text().trim();
//       const bidderMatch = bidderText.match(/bidder\s+(\d+)/i);
//       if (!bidderMatch) continue;
//       const bidderId = bidderMatch[1];

//       const bidCell = $(cells[1]);
//       const isProxy =
//         bidCell.find("a.note").text().trim().toUpperCase() === "P";

//       // Clone and remove non-amount children to isolate price text
//       const priceNode = bidCell.clone();
//       priceNode.find(".bid-info-time, .high-bid, a.note").remove();
//       const priceText = priceNode.text().replace(/\s+/g, " ").trim();
//       const amountMatch = priceText.match(/(?:[$€]|&euro;)?\s*([0-9][0-9.,]*)/);
//       if (!amountMatch) continue;
//       const amount = parseFloat((amountMatch[1] || "").replace(/,/g, ""));
//       if (!Number.isFinite(amount)) continue;

//       // Detect and track currency for response metadata
//       const symbolMatch = priceText.match(/([$€]|&euro;)/);
//       if (symbolMatch) {
//         const sym = symbolMatch[1];
//         if (sym === "$") currencySet.add("USD");
//         else currencySet.add("EUR");
//       }

//       // Time: prefer hidden time inside price cell; else visible time cell
//       let time = bidCell.find(".bid-info-time").first().text().trim();
//       if (!time) {
//         time = $(cells[2]).text().replace(/\s+/g, " ").trim();
//       }
//       if (!time) continue;

//       parsed.push({ bidderId, isProxy, amount, time });
//     }

//     const items: DynadotBidItem[] = parsed.map((b) => ({
//       name: b.bidderId ? `Bidder ${b.bidderId}` : "",
//       bid: b.amount,
//       date: b.time,
//       auto: b.isProxy,
//     }));

//     // Decide top-level currency label
//     let currency: string | null = null;
//     if (currencySet.size === 1) {
//       currency = Array.from(currencySet)[0] || null;
//     } else if (currencySet.size > 1) {
//       currency = "MIXED";
//     }

//     logger.info("Successfully scraped Dynadot auction page", {
//       domain,
//       bidCount: items.length,
//       currency,
//     });

//     return {
//       success: true,
//       url,
//       count: items.length,
//       data: items,
//       currency,
//     };
//   } catch (error) {
//     logger.error("Failed to scrape Dynadot auction page", {
//       domain,
//       error: error instanceof Error ? error.message : String(error),
//     });
//     throw new Error(
//       `Dynadot scraping error: ${
//         error instanceof Error ? error.message : String(error)
//       }`
//     );
//   }
// }

// /**
//  * Validate Dynadot scraping parameters
//  */
// export function validateDynadotParams(params: any): {
//   isValid: boolean;
//   error?: string;
// } {
//   const { domain } = params;

//   if (!domain) {
//     return {
//       isValid: false,
//       error: "Domain is required",
//     };
//   }

//   if (typeof domain !== "string" || domain.trim().length === 0) {
//     return {
//       isValid: false,
//       error: "Domain must be a non-empty string",
//     };
//   }

//   // Basic domain validation
//   const domainRegex =
//     /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.([a-zA-Z]{2,})$/;
//   if (!domainRegex.test(domain)) {
//     return {
//       isValid: false,
//       error: "Domain must be a valid domain name",
//     };
//   }

//   return { isValid: true };
// }
// src/service/domains/dynadotService.tsimport { logger } from "../../config/logger"; // ✅ FIXED// src/service/domains/dynadotService.ts
import { logger } from "../../config/logger";
import * as cheerio from "cheerio";
import { scrapedoGetHtml } from "../../config/scrapedo";

/** Interfaces */
export interface DynadotBidHistoryParams {
  domain: string;
}

export interface DynadotBidItem {
  name: string;
  bid: number;
  date: string;
  auto: boolean;
}

export interface DynadotBidHistoryResponse {
  success: boolean;
  url: string;
  count: number;
  data: DynadotBidItem[];
  currency: string | null;
}

/** MAIN FUNCTION - ScrapeDo + robust parsing */
export async function scrapeDynadotBidHistory(
  params: DynadotBidHistoryParams
): Promise<DynadotBidHistoryResponse> {
  const { domain } = params;
  const url = `https://www.dynadot.com/market/auction/${encodeURIComponent(
    domain
  )}`;

  logger.info("Scraping Dynadot via ScrapeDo", { url, domain });

  try {
    const html = await scrapedoGetHtml(url, {
      super: true,
      render: true,
      waitSelector: "#bid-history, .bid-history, table, body",
      wait: 10000,
      _preferSuper: true,
      _retries: 3,
    });

    const $ = cheerio.load(html);

    // ---- DEBUG LOGS (check these in your console) ----
    const title = $("title").text().trim();
    const bodySample = $("body").text().replace(/\s+/g, " ").slice(0, 300);

    logger.info("Dynadot DEBUG: basic page info", {
      title,
      bodySample,
      tables: $("table").length,
      divs: $("div").length,
      bidHistoryId: $("#bid-history").length,
      bidHistoryClass: $(".bid-history").length,
      auctionBidsClass: $(".auction-bids").length,
    });

    // If page clearly says auction not found / no bids, short-circuit
    const lowerBody = $("body").text().toLowerCase();
    if (
      lowerBody.includes("auction not found") ||
      lowerBody.includes("this auction has ended") ||
      lowerBody.includes("no bids yet")
    ) {
      logger.info("Dynadot: no auction or no bids detected from text", {
        domain,
      });
      return {
        success: true,
        url,
        count: 0,
        data: [],
        currency: "USD",
      };
    }

    // ---- 1. Try specific containers ----
    let bidContainer =
      $("#bid-history").first() ||
      $(".bid-history").first() ||
      $(".auction-bids").first() ||
      $(".bids-table").first();

    // If that still looks empty, fallback to any table with 3+ columns
    if (!bidContainer || bidContainer.length === 0) {
      const candidateTables: any[] = []; // ✅ FIXED: Use any[] instead
      $("table").each((_, t) => {
        const $t = $(t);
        // Heuristic: at least 3 columns in header or first row
        const headerCols = $t.find("thead tr").first().find("th,td").length;
        const firstRowCols = $t.find("tbody tr").first().find("td").length;
        if (headerCols >= 3 || firstRowCols >= 3) {
          candidateTables.push($t);
        }
      });

      if (candidateTables.length > 0) {
        bidContainer = candidateTables[0];
        logger.info("Dynadot DEBUG: using heuristic table as bidContainer", {
          rows: bidContainer.find("tr").length,
        });
      }
    }

    if (!bidContainer || bidContainer.length === 0) {
      logger.warn("Dynadot: no bid container found", { domain });
      return {
        success: true,
        url,
        count: 0,
        data: [],
        currency: "USD",
      };
    }

    // ---- 2. Collect rows from different possible structures ----
    let rowElements: any[] = []; // ✅ FIXED: Use any[] instead

    // Common dynadot style: div rows
    rowElements = rowElements.concat(
      bidContainer.find("div.bid-info-row").toArray()
    );

    // Table rows
    rowElements = rowElements.concat(bidContainer.find("tr").toArray());

    // Generic bid row class
    rowElements = rowElements.concat(bidContainer.find(".bid-row").toArray());

    // Remove duplicates
    rowElements = Array.from(new Set(rowElements));

    // Drop header row if present
    if (rowElements.length > 0) {
      rowElements = rowElements.slice(1);
    }

    logger.info("Dynadot DEBUG: total candidate rows", {
      domain,
      rows: rowElements.length,
    });

    const items: DynadotBidItem[] = [];

    for (const row of rowElements) {
      const $row = $(row);

      // Cells can be span/td
      let cells = $row.find("span.bid-info-td, td");
      if (cells.length < 3) {
        // Try any text-bearing children as fallback
        cells = $row
          .children()
          .filter((_, el) => $(el).text().trim().length > 0);
      }
      if (cells.length < 3) continue;

      const bidderCell = $(cells[0]);
      const bidCell = $(cells[1]);
      const timeCell = $(cells[2]);

      const bidderText = bidderCell.text().replace(/\s+/g, " ").trim();
      if (!bidderText) continue;

      const bidderMatch =
        bidderText.match(/bidder\s+(\d+)/i) || bidderText.match(/#(\d+)/i);
      const bidderId = bidderMatch ? bidderMatch[1] : bidderText;

      const bidText = bidCell.text().replace(/\s+/g, " ").trim();
      // Extract something that looks like money
      const bidMatch = bidText.match(/([\$€])?\s*([\d,]+(?:\.\d+)?)/);
      if (!bidMatch) continue;

      const rawAmount = bidMatch[2];
      const bidAmount = parseFloat(rawAmount.replace(/,/g, ""));
      if (!Number.isFinite(bidAmount)) continue;

      const time = timeCell.text().replace(/\s+/g, " ").trim();
      if (!time) continue;

      const isAuto =
        bidText.toLowerCase().includes("proxy") ||
        bidText.toUpperCase().includes("P");

      items.push({
        name: bidderId ? `Bidder ${bidderId}` : "Anonymous",
        bid: bidAmount,
        date: time,
        auto: isAuto,
      });
    }

    logger.info("✅ Dynadot ScrapeDo parsed", {
      domain,
      url,
      bidCount: items.length,
    });

    return {
      success: true,
      url,
      count: items.length,
      data: items,
      currency: "USD",
    };
  } catch (error: any) {
    logger.error("❌ Dynadot ScrapeDo failed", {
      domain,
      url,
      error: error?.message ?? String(error),
    });

    return {
      success: false,
      url,
      count: 0,
      data: [],
      currency: null,
    };
  }
}

/** Validation */
export function validateDynadotParams(params: any): {
  isValid: boolean;
  error?: string;
} {
  const { domain } = params;

  if (!domain) {
    return { isValid: false, error: "Domain is required" };
  }

  if (typeof domain !== "string" || domain.trim().length === 0) {
    return { isValid: false, error: "Domain must be a non-empty string" };
  }

  const domainRegex =
    /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.([a-zA-Z]{2,})$/;
  if (!domainRegex.test(domain)) {
    return {
      isValid: false,
      error: "Domain must be a valid domain name",
    };
  }

  return { isValid: true };
}
