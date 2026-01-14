import * as cheerio from "cheerio";
import { scrapedoGetHtml } from "../../config/scrapedo";
import { logger } from "../../config/logger";

export interface DynadotBidItem {
  name: string;
  bid: number;
  date: string;
  auto: boolean;
}

export async function scrapeDynadotBidHistoryViaScrapeDo(domain: string) {
  const targetUrl = `https://www.dynadot.com/market/auction/${encodeURIComponent(
    domain
  )}`;

  try {
    const html = await scrapedoGetHtml(targetUrl, {
      _preferSuper: true,
      _retries: 3,
      // Wait for the main auction container instead of the hidden history table
      waitSelector: ".auction-info-container",
      // JavaScript to force-click the Bid History tab
      js: `
        (function() {
          const bidTab = Array.from(document.querySelectorAll('.info-title-item'))
                              .find(el => el.textContent.includes('Bid History'));
          if (bidTab) {
            bidTab.click();
          }
        })();
      `,
    });

    const $ = cheerio.load(html);
    const items: DynadotBidItem[] = [];

    // Target the specific bid rows
    const rows = $("#bid-history .bid-info-row");

    rows.each((_, row) => {
      const cells = $(row).find(".bid-info-td");
      if (cells.length < 3) return;

      const bidder = $(cells.get(0)).text().trim();
      const priceRaw = $(cells.get(1)).text().trim();
      const date = $(cells.get(2)).text().trim();

      if (bidder.toLowerCase() === "bidder" || !bidder) return;

      const isAuto = priceRaw.includes("(P)");
      const bid = parseFloat(priceRaw.replace(/[^0-9.]/g, ""));

      if (!isNaN(bid)) {
        items.push({ name: bidder, bid, date, auto: isAuto });
      }
    });

    logger.info(`📊 Scrape Result for ${domain}: Found ${items.length} bids.`);

    return {
      success: true,
      url: targetUrl,
      count: items.length,
      data: items,
    };
  } catch (error) {
    logger.error(`❌ Scrape Error for ${domain}: ${error}`);
    return {
      success: false,
      url: targetUrl,
      count: 0,
      data: [],
      error: String(error),
    };
  }
}
