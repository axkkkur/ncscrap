import { logger } from "../../config/logger";
import { scrapingBeeService } from "../../config/scrapingbee";
import * as cheerio from "cheerio";

/**
 * Dynadot Service
 * Handles all Dynadot auction operations
 */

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

/**
 * Scrape Dynadot auction page using ScrapingBee
 */
export async function scrapeDynadotBidHistory(params: DynadotBidHistoryParams): Promise<DynadotBidHistoryResponse> {
  const { domain } = params;

  const url = `https://www.dynadot.com/market/auction/${encodeURIComponent(domain)}`;

  logger.info("Scraping Dynadot auction page", { url, domain });

  try {
    // Use ScrapingBee to scrape the page
    const html = await scrapingBeeService.scrapeHtml(url, {
      renderJs: false, // Dynadot doesn't need JavaScript rendering
      wait: 2000,
      premiumProxy: false,
    });

    // Parse HTML with cheerio
    const $ = cheerio.load(html);

    // Scope to the bid history tab if present, fallback to whole doc
    const container = $("#bid-history");
    const $scope = container.length > 0 ? container : $("body");

    const rows = $scope.find("div.bid-info-row").toArray();
    // First row is header (Bidder | Bid | Time)
    const dataRows = rows.slice(1);

    type RawBid = { bidderId: string; isProxy: boolean; amount: number; time: string };
    const parsed: RawBid[] = [];
    const currencySet = new Set<string>();

    for (const rowEl of dataRows) {
      const cells = $(rowEl).find("span.bid-info-td");
      if (cells.length < 3) continue;

      const bidderText = $(cells[0]).text().trim();
      const bidderMatch = bidderText.match(/bidder\s+(\d+)/i);
      if (!bidderMatch) continue;
      const bidderId = bidderMatch[1];

      const bidCell = $(cells[1]);
      const isProxy = bidCell.find("a.note").text().trim().toUpperCase() === "P";

      // Clone and remove non-amount children to isolate price text
      const priceNode = bidCell.clone();
      priceNode.find(".bid-info-time, .high-bid, a.note").remove();
      const priceText = priceNode.text().replace(/\s+/g, " ").trim();
      const amountMatch = priceText.match(/(?:[$€]|&euro;)?\s*([0-9][0-9.,]*)/);
      if (!amountMatch) continue;
      const amount = parseFloat((amountMatch[1] || "").replace(/,/g, ""));
      if (!Number.isFinite(amount)) continue;

      // Detect and track currency for response metadata
      const symbolMatch = priceText.match(/([$€]|&euro;)/);
      if (symbolMatch) {
        const sym = symbolMatch[1];
        if (sym === "$") currencySet.add("USD");
        else currencySet.add("EUR");
      }

      // Time: prefer hidden time inside price cell; else visible time cell
      let time = bidCell.find(".bid-info-time").first().text().trim();
      if (!time) {
        time = $(cells[2]).text().replace(/\s+/g, " ").trim();
      }
      if (!time) continue;

      parsed.push({ bidderId, isProxy, amount, time });
    }

    const items: DynadotBidItem[] = parsed.map((b) => ({
      name: b.bidderId ? `Bidder ${b.bidderId}` : "",
      bid: b.amount,
      date: b.time,
      auto: b.isProxy,
    }));

    // Decide top-level currency label
    let currency: string | null = null;
    if (currencySet.size === 1) {
      currency = Array.from(currencySet)[0] || null;
    } else if (currencySet.size > 1) {
      currency = "MIXED";
    }

    logger.info("Successfully scraped Dynadot auction page", {
      domain,
      bidCount: items.length,
      currency,
    });

    return {
      success: true,
      url,
      count: items.length,
      data: items,
      currency,
    };
  } catch (error) {
    logger.error("Failed to scrape Dynadot auction page", {
      domain,
      error: error instanceof Error ? error.message : String(error)
    });
    throw new Error(`Dynadot scraping error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Validate Dynadot scraping parameters
 */
export function validateDynadotParams(params: any): { isValid: boolean; error?: string } {
  const { domain } = params;

  if (!domain) {
    return {
      isValid: false,
      error: "Domain is required"
    };
  }

  if (typeof domain !== 'string' || domain.trim().length === 0) {
    return {
      isValid: false,
      error: "Domain must be a non-empty string"
    };
  }

  // Basic domain validation
  const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.([a-zA-Z]{2,})$/;
  if (!domainRegex.test(domain)) {
    return {
      isValid: false,
      error: "Domain must be a valid domain name"
    };
  }

  return { isValid: true };
}
