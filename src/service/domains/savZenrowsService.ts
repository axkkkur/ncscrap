import { logger } from "../../config/logger";
import { load as loadHtml } from "cheerio";
import fs from "fs";
import puppeteer from "puppeteer-core";
import { setTimeout as delay } from "timers/promises";
import { ZENROWS_BROWSER_WSS, ZENROWS_BROWSER_WAIT_MS, ZENROWS_BROWSER_SCROLL_WAIT_MS } from "../../config/config";
export interface SavBidItem {
  name: string;
  bid: number;
  date: string;
}

export interface SavBidHistoryResponse {
  success: boolean;
  url: string;
  domain: string;
  auctionId: string;
  count: number;
  data: SavBidItem[];
}

export async function scrapeSavBidHistory(params: { domain: string; auctionId: string }): Promise<SavBidHistoryResponse> {
  const { domain, auctionId } = params;
  const url = `https://www.sav.com/auctions/details/${encodeURIComponent(auctionId)}/${encodeURIComponent(domain)}`;

  logger.info("Scraping Sav auction bid history via ZenRows Scraping Browser", { url, domain, auctionId });

  try {
    const connectionURL = ZENROWS_BROWSER_WSS;
    if (!connectionURL) {
      throw new Error("ZENROWS_BROWSER_WSS is not configured");
    }

    logger.info("[Sav/ZB] Step 1: Connecting to ZenRows Scraping Browser");
    const browser = await puppeteer.connect({ browserWSEndpoint: connectionURL });
    const page = await browser.newPage();

    try {
      // 2) Navigate to the auction page
      logger.info("[Sav/ZB] Step 2: Navigating to target page", { url });
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
      const htmlAfterGoto = await page.content();
      try { fs.writeFileSync("response_step1_goto.html", htmlAfterGoto || ""); } catch {}

      // 3) Bounded wait for JS to settle (up to 5000ms)
      logger.info("[Sav/ZB] Step 3: Waiting up to 5000ms for dynamic content");
      await delay(ZENROWS_BROWSER_WAIT_MS);
      const htmlAfterWait = await page.content();
      try { fs.writeFileSync("response_step2_wait.html", htmlAfterWait || ""); } catch {}

      // 4) Gentle scroll to trigger lazy content and short wait
      logger.info("[Sav/ZB] Step 4: Scrolling to bottom to trigger lazy loads");
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await delay(ZENROWS_BROWSER_SCROLL_WAIT_MS);
      const htmlAfterScroll = await page.content();
      try { fs.writeFileSync("response_step3_scroll.html", htmlAfterScroll || ""); } catch {}


      const $ = loadHtml(htmlAfterScroll || htmlAfterWait || htmlAfterGoto || "");
    const rows = $("table.table.table-striped tbody tr");
    const data: SavBidItem[] = [];

    rows.each((_, row) => {
      const cells = $(row).find("td");
      if (cells.length < 3) return;

      const name = $(cells[0]).text().trim();
      const bidText = $(cells[1]).text().trim();
      const dateText = $(cells[2]).text().trim();

      const bid = parseFloat(bidText.replace(/[^0-9.]/g, ""));
      if (name && Number.isFinite(bid)) {
        data.push({ name, bid, date: dateText });
      }
    });

      return {
        success: true,
        url,
        domain,
        auctionId,
        count: data.length,
        data,
      };
    } finally {
      // 6) Cleanup
      logger.info("[Sav/ZB] Step 6: Closing browser session");
      try { await page.close(); } catch {}
      try { await browser.close(); } catch {}
    }
  } catch (error) {
    logger.error("Failed to scrape Sav auction via ZenRows", {
      domain,
      auctionId,
      error: error instanceof Error ? error.message : String(error),
    });
    throw new Error(`Sav ZenRows scraping error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function validateSavZenrowsParams(params: any): { isValid: boolean; error?: string } {
  const { domain, auctionId } = params || {};
  if (!domain || !auctionId) {
    return { isValid: false, error: "Both 'domain' and 'auctionId' are required" };
  }
  if (typeof domain !== "string" || domain.trim().length === 0) {
    return { isValid: false, error: "Domain must be a non-empty string" };
  }
  if (typeof auctionId !== "string" && typeof auctionId !== "number") {
    return { isValid: false, error: "auctionId must be a string or number" };
  }
  return { isValid: true };
}

