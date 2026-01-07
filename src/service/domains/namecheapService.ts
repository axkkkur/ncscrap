import { logger } from "../../config/logger";
import { scrapingBeeService } from "../../config/scrapingbee";
import * as cheerio from "cheerio";
import type { CheerioAPI } from "cheerio";
// import type { Element } from "cheerio"; // <-- Remove this line if it causes errors

/**
 * Namecheap Service
 * Handles Namecheap auction scraping operations
 */

export interface NamecheapScrapingParams {
  domain: string;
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
 * Scrape Namecheap auction bid history using ScrapingBee
 */
export async function scrapeNamecheapBidHistory(params: NamecheapScrapingParams): Promise<NamecheapBidHistoryResponse> {
  const { domain } = params;

  // Generate URL from domain
  const url = `https://www.namecheap.com/market/${domain}/`;

  logger.info("Scraping Namecheap auction via ScrapingBee", { url, domain });

  try {
    let html: string;
    let $: CheerioAPI;

    // First attempt with premiumProxy: false
    try {
      logger.info("First attempt with standard proxy", { domain });
      html = await scrapingBeeService.scrapeHtml(url, {
        renderJs: true,
        wait: 4000,
        premiumProxy: false,
        blockResources: false,
        countryCode: 'us',
        waitBrowser: 'networkidle0',
      });
      $ = cheerio.load(html);

      // Check if we got valid content
      if (!html || html.length < 100) {
        throw new Error("Insufficient content received");
      }

      logger.info("Standard proxy attempt successful", { domain });
    } catch (firstError) {
      logger.warn("Standard proxy failed, retrying with premium proxy", {
        domain,
        error: firstError instanceof Error ? firstError.message : String(firstError)
      });

      // Second attempt with premiumProxy: true
      html = await scrapingBeeService.scrapeHtml(url, {
        renderJs: true,
        wait: 4000,
        premiumProxy: true,
        blockResources: false,
        countryCode: 'us',
        waitBrowser: 'networkidle0',
      });
      $ = cheerio.load(html);

      logger.info("Premium proxy attempt completed", { domain });
    }

    // Extract bid history from the table structure
    const bidItems: NamecheapBidItem[] = [];

    // Find all bid rows in the table - adjust selectors based on Namecheap's structure
    $('.bid-row, .auction-bid, .bid-item').each((index: number, element: any) => {
      const $row = $(element);

      // Extract bidder name
      const bidderName = $row.find('.bidder-name, .bidder, .user-name').first().text().trim();

      // Extract bid amount
      const amountText = $row.find('.bid-amount, .amount, .price').first().text().trim();
      const amount = parseFloat(amountText.replace(/[$,]/g, '')) || 0;

      // Extract date
      const dateText = $row.find('.bid-date, .date, .timestamp').first().text().trim();

      // Check if it's an auto bid
      const isAuto = $row.find('.auto-bid, .proxy-bid').length > 0 ||
                    $row.text().toLowerCase().includes('auto') ||
                    $row.text().toLowerCase().includes('proxy');

      if (bidderName && amount > 0) {
        bidItems.push({
          name: bidderName,
          bid: amount,
          date: dateText,
          auto: isAuto,
        });
      }
    });

    // Alternative selector if the above doesn't work
    if (bidItems.length === 0) {
      $('tr').each((index: number, element: any) => {
        const $row = $(element);
        const cells = $row.find('td');

        if (cells.length >= 3) {
          const bidderName = $(cells[0]).text().trim();
          const amountText = $(cells[1]).text().trim();
          const dateText = $(cells[2]).text().trim();

          const amount = parseFloat(amountText.replace(/[$,]/g, '')) || 0;
          const isAuto = $row.text().toLowerCase().includes('auto') ||
                       $row.text().toLowerCase().includes('proxy');

          if (bidderName && amount > 0) {
            bidItems.push({
              name: bidderName,
              bid: amount,
              date: dateText,
              auto: isAuto,
            });
          }
        }
      });
    }

    if (bidItems.length === 0) {
      throw new Error("No bid history found for this auction");
    }

    logger.info("Successfully scraped Namecheap auction", {
      domain,
      bidCount: bidItems.length,
    });

    return {
      success: true,
      domain,
      count: bidItems.length,
      data: bidItems,
    };
  } catch (error) {
    logger.error("Failed to scrape Namecheap auction", {
      domain,
      error: error instanceof Error ? error.message : String(error)
    });
    throw new Error(`Namecheap scraping error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Validate Namecheap scraping parameters
 */
export function validateNamecheapParams(params: any): { isValid: boolean; error?: string } {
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