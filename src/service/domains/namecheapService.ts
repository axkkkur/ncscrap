import { logger } from "../../config/logger";
import { scrapingBeeService } from "../../config/scrapingbee";
import { scrapedoGetHtml } from "../../config/scrapedo";
import * as cheerio from "cheerio";
import type { CheerioAPI } from "cheerio";

/**
 * Namecheap Service
 * Handles Namecheap auction scraping operations
 */

export interface NamecheapScrapingParams {
  domain: string;
  provider?: "scrapingbee" | "scrapedo";
}

export interface NamecheapBidItem {
  name: string;
  bid: number;
  date: string;
  auto: boolean;
}

export interface NamecheapBidHistoryResponse {
  success: boolean;
  domain: string;
  count: number;
  data: NamecheapBidItem[];
}

/**
 * MAIN ENTRY: Scrape Namecheap bid history
 * Provider decided by dispatcher
 */
export async function scrapeNamecheapBidHistory(
  params: NamecheapScrapingParams
): Promise<NamecheapBidHistoryResponse> {
  const { domain, provider = "scrapingbee" } = params;

  if (provider === "scrapedo") {
    return scrapeViaScrapeDo(domain);
  }

  return scrapeViaScrapingBee(domain);
}

/* ===================== SCRAPINGBEE ===================== */

async function scrapeViaScrapingBee(
  domain: string
): Promise<NamecheapBidHistoryResponse> {
  const url = `https://www.namecheap.com/market/${domain}/`;
  logger.info("Scraping Namecheap via ScrapingBee", { domain, url });

  let html: string;
  let $: CheerioAPI;

  try {
    try {
      logger.info("ScrapingBee standard proxy", { domain });
      html = await scrapingBeeService.scrapeHtml(url, {
        renderJs: true,
        wait: 4000,
        premiumProxy: false,
        blockResources: false,
        countryCode: "us",
        waitBrowser: "networkidle0",
      });

      if (!html || html.length < 100) {
        throw new Error("Empty HTML");
      }

      $ = cheerio.load(html);
    } catch (err) {
      logger.warn("Retrying with premium proxy", { domain });
      html = await scrapingBeeService.scrapeHtml(url, {
        renderJs: true,
        wait: 4000,
        premiumProxy: true,
        blockResources: false,
        countryCode: "us",
        waitBrowser: "networkidle0",
      });
      $ = cheerio.load(html);
    }

    return extractBidHistory($, domain);
  } catch (error) {
    logger.error("ScrapingBee failed", { domain, error });
    throw new Error(`Namecheap ScrapingBee error: ${String(error)}`);
  }
}

/* ===================== SCRAPEDO ===================== */

async function scrapeViaScrapeDo(
  domain: string
): Promise<NamecheapBidHistoryResponse> {
  const url = `https://www.namecheap.com/market/${domain}/`;
  logger.info("Scraping Namecheap via ScrapeDo", { domain, url });

  try {
    // const html = await scrapedoGetHtml(
    //   url,
    //   {
    //     waitSelector: ".bid-row, .auction-bid, .bid-item, table tbody tr",
    //     width: 1920,
    //     height: 1080,
    //   },
    //   {
    //     "User-Agent":
    //       "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36",
    //     "Accept-Language": "en-US,en;q=0.9",
    //   }
    // );
    // scrapeViaScrapeDo
    const html = await scrapedoGetHtml(
      url,
      {
        waitSelector: "table tbody tr",
        waitTime: 5000,
        width: 1920,
        height: 1080,
      },
      {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      }
    );
    logger.info("HTML length", { length: html.length });

    const $ = cheerio.load(html);
    return extractBidHistory($, domain);
  } catch (error) {
    logger.error("ScrapeDo failed", { domain, error });
    throw new Error(`Namecheap ScrapeDo error: ${String(error)}`);
  }
}

/* ===================== COMMON PARSER ===================== */

// function extractBidHistory(
//   $: CheerioAPI,
//   domain: string
// ): NamecheapBidHistoryResponse {
//   const bidItems: NamecheapBidItem[] = [];

//   $(".bid-row, .auction-bid, .bid-item").each((_, el) => {
//     const $row = $(el);

//     const name = $row.find(".bidder-name, .bidder, .user-name").text().trim();
//     const amountText = $row.find(".bid-amount, .amount, .price").text().trim();
//     const bid = parseFloat(amountText.replace(/[$,]/g, "")) || 0;
//     const date = $row.find(".bid-date, .date, .timestamp").text().trim();
//     const auto =
//       $row.text().toLowerCase().includes("auto") ||
//       $row.text().toLowerCase().includes("proxy");

//     if (name && bid > 0) {
//       bidItems.push({ name, bid, date, auto });
//     }
//   });

//   if (bidItems.length === 0) {
//     throw new Error("No bid history found for this auction");
//   }

//   logger.info("Namecheap bids extracted", {
//     domain,
//     count: bidItems.length,
//   });

//   return {
//     success: true,
//     domain,
//     count: bidItems.length,
//     data: bidItems,
//   };
// }
function extractBidHistory(
  $: CheerioAPI,
  domain: string
): NamecheapBidHistoryResponse {
  const bidItems: NamecheapBidItem[] = [];

  $("table tbody tr").each((_, row) => {
    const cols = $(row).find("td");

    if (cols.length < 3) return;

    const name = $(cols[0]).text().trim();
    const amountText = $(cols[1]).text().trim();
    const date = $(cols[2]).text().trim();

    const bid = parseFloat(amountText.replace(/[$,]/g, ""));
    const auto =
      $(row).text().toLowerCase().includes("auto") ||
      $(row).text().toLowerCase().includes("proxy");

    if (name && !isNaN(bid)) {
      bidItems.push({
        name,
        bid,
        date,
        auto,
      });
    }
  });

  if (bidItems.length === 0) {
    logger.warn("No bid rows parsed", {
      domain,
      htmlSnippet: $.html().slice(0, 500),
    });
    throw new Error("No bid history found for this auction");
  }

  logger.info("Namecheap bids extracted", {
    domain,
    count: bidItems.length,
  });

  return {
    success: true,
    domain,
    count: bidItems.length,
    data: bidItems,
  };
}

/* ===================== VALIDATION ===================== */

export function validateNamecheapParams(params: any): {
  isValid: boolean;
  error?: string;
} {
  const { domain } = params;

  if (!domain || typeof domain !== "string") {
    return { isValid: false, error: "Valid domain is required" };
  }

  const domainRegex =
    /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.[a-zA-Z]{2,}$/;

  if (!domainRegex.test(domain)) {
    return { isValid: false, error: "Invalid domain format" };
  }

  return { isValid: true };
}
