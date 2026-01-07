import axios from "axios";
import { logger } from "../../config/logger";
import { scrapingBeeService } from "../../config/scrapingbee";
import * as cheerio from "cheerio";

/**
 * DropCatch Service
 * Handles all DropCatch API operations
 */

export interface DropCatchBidHistoryParams {
  domain: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface DropCatchBidItem {
  name: string;
  bid: number;
  date: string;
  auto: boolean;
}

export interface DropCatchBidHistoryResponse {
  success: boolean;
  domain: string;
  count: number;
  data: DropCatchBidItem[];
}

export interface DropCatchScrapingParams {
  domain: string;
}

/**
 * Fetch bid history from DropCatch API
 */
export async function getDropCatchBidHistory(params: DropCatchBidHistoryParams): Promise<DropCatchBidHistoryResponse> {
  const { domain, pageNumber = 1, pageSize = 50 } = params;

  const url = "https://client.dropcatch.com/GetAuctionBidHistory";

  logger.info("Calling DropCatch bid history API", {
    url,
    domain,
    pageNumber,
    pageSize,
  });

  try {
    const response = await axios.get(url, {
      params: {
        name: domain,
        PageNumber: pageNumber,
        PageSize: pageSize,
      },
      headers: {
        Accept: "application/json, text/plain, */*",
      },
      timeout: 25000,
    });

    const apiData = response?.data || {};
    const rawItems: Array<any> = apiData?.result?.items || [];

    // Normalize to common DTO: name, bid, date
    const items: DropCatchBidItem[] = rawItems.map((r: any) => ({
      name: String(r?.alias ?? ""),
      bid: Number(r?.amount ?? 0),
      date: String(r?.created ?? ""),
      auto: Boolean(r?.isProxy === true),
    }));

    return {
      success: true,
      domain,
      count: items.length,
      data: items,
    };
  } catch (error) {
    logger.error("Failed to fetch DropCatch bid history via API", { error });
    throw new Error(`DropCatch API error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Validate DropCatch request parameters
 */
export function validateDropCatchParams(params: any): { isValid: boolean; error?: string } {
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


  return { isValid: true };
}

/**
 * Scrape DropCatch domain page using ScrapingBee service
 */
export async function scrapeDropCatchDomain(params: DropCatchScrapingParams): Promise<DropCatchBidHistoryResponse> {
  const { domain } = params;

  const url = `https://www.dropcatch.com/domain/${domain}`;

  logger.info("Scraping DropCatch domain page with ScrapingBee service", { url, domain });

  try {
    // Use the existing ScrapingBee service
    const html = await scrapingBeeService.scrapeHtml(url, {
      renderJs: true,
      wait: 4000,
      premiumProxy: false,
    });


    // Parse HTML with cheerio
    const $ = cheerio.load(html);

    // Extract bid history from the updated table structure
    const bidItems: DropCatchBidItem[] = [];

    // Find all bid rows in the table using the new class names
    $('.dc-table__list-item').each((index, element) => {
      const $row = $(element);

      // Extract bidder name from the updated structure
      const bidderName = $row.find('.dc-table__domain-row .ng-tns-c228-6').first().text().trim();

      // Extract bid amount
      const amountText = $row.find('.amount').text().trim();
      const amount = parseFloat(amountText.replace(/[$,]/g, '')) || 0;

      // Extract date
      const dateText = $row.find('.created').text().trim();

      // Check if it's an auto bid (has "P" bubble) - updated selector
      const isAuto = $row.find('.dc-tool-tip').length > 0;

      if (bidderName && amount > 0) {
        bidItems.push({
          name: bidderName,
          bid: amount,
          date: dateText,
          auto: isAuto,
        });
      }
    });

    logger.info("Successfully scraped DropCatch domain page", {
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
    logger.error("Failed to scrape DropCatch domain page", {
      domain,
      error: error instanceof Error ? error.message : String(error)
    });
    throw new Error(`DropCatch scraping error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Validate DropCatch scraping parameters
 */
export function validateDropCatchScrapingParams(params: any): { isValid: boolean; error?: string } {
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
