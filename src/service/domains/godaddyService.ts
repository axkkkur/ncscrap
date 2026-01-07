import { logger } from "../../config/logger";
import { scrapingBeeService } from "../../config/scrapingbee";
import * as cheerio from "cheerio";

/**
 * GoDaddy Service
 * Handles GoDaddy auction scraping operations
 */

export interface GoDaddyScrapingParams {
  domain: string;
  auctionId: string;
}

export interface GoDaddyBidItem {
  name: string;
  bid: number;
  date: string;
  auto: boolean;
}

export interface GoDaddyBidHistoryResponse {
  success: boolean;
  domain: string;
  auctionId: string;
  count: number;
  data: GoDaddyBidItem[];
  estimatedValue?: number;
  currency?: string;
}

// Parse currency string to number
const parseCurrencyToNumber = (value: string): number => {
  try {
    const normalized = String(value)
      .replace(/[^\d.,-]/g, "")
      .replace(/,(?=\d{3})/g, "")
      .replace(/[,]/g, ".");
    const num = parseFloat(normalized);
    return Number.isNaN(num) ? 0 : Math.round(num * 100) / 100;
  } catch {
    return 0;
  }
};

// Parse date string to ISO format
const parseDate = (dateStr: string): string => {
  try {
    const cleanDate = dateStr.replace(/^\s+|\s+$/g, "");
    const d = new Date(cleanDate);
    if (!isNaN(d.getTime())) {
      return d.toISOString();
    }
    return cleanDate;
  } catch {
    return dateStr;
  }
};

/**
 * Scrape GoDaddy auction bid history using ScrapingBee
 */
export async function scrapeGoDaddyBidHistory(params: GoDaddyScrapingParams): Promise<GoDaddyBidHistoryResponse> {
  const { domain, auctionId } = params;

  // Convert domain format from "beco.com" to "beco-com"
  const domainForUrl = domain.replace(/\./g, '-').toLowerCase();
  const url = `https://in.godaddy.com/domain-auctions/${domainForUrl}-${auctionId}`;

  logger.info("Scraping GoDaddy auction via ScrapingBee", { url, domain, auctionId });

  try {
    let html: string;
    let $: cheerio.CheerioAPI;

    // First attempt with premiumProxy: true, stealthProxy: false
    try {
      logger.info("First attempt with premium proxy (no stealth)", { domain, auctionId });
      html = await scrapingBeeService.scrapeHtml(url, {
        renderJs: true,
        wait: 5000,
        premiumProxy: true,
        stealthProxy: false,
        countryCode: 'us',
        waitFor: '#sort-action_sld',
        waitBrowser: 'networkidle0',
        blockResources: false,
      });
      $ = cheerio.load(html);

      // Check if we got valid content
      if (!html || html.length < 100) {
        throw new Error("Insufficient content received");
      }

      logger.info("Premium proxy attempt successful", { domain, auctionId });
    } catch (firstError) {
      logger.warn("Premium proxy failed, retrying with stealth proxy", {
        domain,
        auctionId,
        error: firstError instanceof Error ? firstError.message : String(firstError)
      });

      // Second attempt with stealthProxy: true
      html = await scrapingBeeService.scrapeHtml(url, {
        renderJs: true,
        wait: 5000,
        premiumProxy: true,
        stealthProxy: true,
        countryCode: 'us',
        waitFor: '#sort-action_sld',
        waitBrowser: 'networkidle0',
        blockResources: false,
      });
      $ = cheerio.load(html);

      logger.info("Stealth proxy attempt completed", { domain, auctionId });
    }

    // Extract estimated valuation
    const valuationElement = $('#valuation strong').first();
    const valuationText = valuationElement.text().trim();
    const estimatedValue = parseCurrencyToNumber(valuationText);

    // Extract currency from valuation span
    const currencyElement = $('#valuation span').first();
    const currencyText = currencyElement.text().trim();
    const currency = currencyText.replace(/\s+/g, '');

    const bidHistory: GoDaddyBidItem[] = [];

    // Find all bid rows in the table - looking for tbody within bid_history_table
    let bidRows = $("#bid_history_table tbody tr");

    // If no rows found, try alternative selector
    if (bidRows.length === 0) {
      // Look for table rows directly within #bid_history_table
      bidRows = $("#bid_history_table tr");
    }

    console.log("Found bid rows:", bidRows.length);

    if (bidRows.length === 0) {
      throw new Error("No bid history found for this auction");
    }

    bidRows.each((index: number, row: any) => {
      const $row = $(row);

      // Skip header row (first row with "Bid History")
      if (index === 0 && $row.find("th").length > 0) {
        return;
      }

      // Extract bidder name and auto status from second column
      const bidderCell = $row.find("td").eq(1);
      const bidderText = bidderCell.text().trim();

      // Extract full bidder name (e.g., "Bidder 12", "Bidder 13")
      const bidderNameMatch = bidderText.match(/^(Bidder\s+\d+)/);
      const bidderName = bidderNameMatch ? bidderNameMatch[1] : '';
      const isAuto = bidderText.includes('(Auto)');

      // Extract date from small tag within bidder cell
      const dateElement = bidderCell.find("small.text-muted").first();
      const dateText = dateElement.text().trim();

      // Parse date to ISO format
      let bidDate = '';
      if (dateText) {
        const dateMatch = dateText.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(am|pm)/i);
        if (dateMatch) {
          const [, month, day, year, hour, minute, ampm] = dateMatch;
          let hour24 = parseInt(hour);
          if (ampm.toLowerCase() === 'pm' && hour24 !== 12) {
            hour24 += 12;
          } else if (ampm.toLowerCase() === 'am' && hour24 === 12) {
            hour24 = 0;
          }
          const isoDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day), hour24, parseInt(minute)).toISOString();
          bidDate = isoDate;
        }
      }

      // Extract bid amount from third column
      const bidCell = $row.find("td").eq(2);
      const bidAmountElement = bidCell.find("strong").first();
      const bidAmountText = bidAmountElement.text().trim();
      const bidAmount = parseFloat(bidAmountText.replace(/[$,]/g, ''));

      console.log("Processing bid:", {
        bidderName,
        bidAmount,
        dateText,
        bidDate,
        isAuto
      });

      if (bidderName && !isNaN(bidAmount) && bidDate) {
        bidHistory.push({
          name: bidderName,
          bid: bidAmount,
          date: bidDate,
          auto: isAuto,
        });
      }
    });

    if (bidHistory.length === 0) {
      throw new Error("No valid bid history found for this auction");
    }

    logger.info("Successfully scraped GoDaddy auction", {
      domain,
      auctionId,
      bidCount: bidHistory.length,
    });

    return {
      success: true,
      domain,
      auctionId,
      count: bidHistory.length,
      data: bidHistory,
    };
  } catch (error) {
    logger.error("Failed to scrape GoDaddy auction", {
      domain,
      auctionId,
      error: error instanceof Error ? error.message : String(error)
    });
    throw new Error(`GoDaddy scraping error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Validate GoDaddy scraping parameters
 */
export function validateGoDaddyParams(params: any): { isValid: boolean; error?: string } {
  const { domain, auctionId } = params;

  if (!domain || !auctionId) {
    return {
      isValid: false,
      error: "Both 'domain' and 'auctionId' are required"
    };
  }

  if (typeof domain !== 'string' || domain.trim().length === 0) {
    return {
      isValid: false,
      error: "Domain must be a non-empty string"
    };
  }

  if (typeof auctionId !== 'string' || auctionId.trim().length === 0) {
    return {
      isValid: false,
      error: "AuctionId must be a non-empty string"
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