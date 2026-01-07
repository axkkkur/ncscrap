import { Request, Response } from "express";
import { SavScraper, SavDomainData } from "../../service/domains/sav";
import {
  SavAjaxService,
  SavAjaxOptions,
} from "../../service/domains/sav/SavAjaxService";
import { logger } from "../../config/logger";

/**
 * Scrape domains from Sav.com domain auctions based on provided filters
 */
export const scrapeDomains = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const scraper = new SavScraper();

    const options = {
      type: req.body.type,
      tlds: req.body.tlds,
      endingBefore: req.body.endingBefore,
      currentBidMin: req.body.currentBidMin,
      currentBidMax: req.body.currentBidMax,
      bidsMin: req.body.bidsMin,
      bidsMax: req.body.bidsMax,
      biddersMin: req.body.biddersMin,
      biddersMax: req.body.biddersMax,
      domainNameSearch: req.body.domainNameSearch,
      page: req.body.page,
    };

    logger.info("Starting Sav.com auction scraping", { options });

    const domains = await scraper.scrapeDomains(options);

    // Log summary of results
    if (domains.length > 0) {
      const summary = domains.slice(0, 3).map((d) => ({
        domain: d.domainName,
        currentBid: d.currentBid,
        bidders: d.bidders,
        timeLeft: d.timeLeft,
      }));
      logger.info("✅ Successfully scraped Sav.com auctions:", { summary });
    }

    res.status(200).json({
      success: true,
      count: domains.length,
      data: domains,
    });
  } catch (error) {
    logger.error("Failed to scrape Sav.com auction domains", { error });

    res.status(500).json({
      success: false,
      message: "Error scraping Sav.com auction domains",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

/**
 * Get max bidder information for a specific domain from Sav.com
 */
export const getMaxBidder = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { domainName } = req.body;

    if (!domainName) {
      res.status(400).json({
        success: false,
        message: "Domain name is required",
      });
      return;
    }

    const scraper = new SavScraper();

    logger.info("Starting Sav.com max bidder extraction", { domainName });

    const bidderInfo = await scraper.getMaxBidderInfo({
      domainNameSearch: domainName,
    });

    logger.info("✅ Successfully extracted max bidder info:", { bidderInfo });

    res.status(200).json({
      success: true,
      data: bidderInfo,
    });
  } catch (error) {
    logger.error("Failed to get max bidder info from Sav.com", { error });

    res.status(500).json({
      success: false,
      message: "Error getting max bidder info from Sav.com",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

/**
 * Search domains using Sav.com AJAX endpoint for faster results
 */
export const searchDomainsAjax = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      domainNameSearch,
      type,
      tlds,
      endingBefore,
      currentBidMin,
      currentBidMax,
      bidsMin,
      bidsMax,
      biddersMin,
      biddersMax,
      number_per_page,
      page,
    } = req.body;

    const options: SavAjaxOptions = {
      domainNameSearch,
      type,
      tlds,
      endingBefore,
      currentBidMin,
      currentBidMax,
      bidsMin,
      bidsMax,
      biddersMin,
      biddersMax,
      number_per_page,
      page,
    };

    logger.info("Starting Sav.com AJAX domain search", { options });

    const ajaxService = new SavAjaxService();
    const result = await ajaxService.searchDomains(options);

    logger.info("✅ Successfully retrieved domains via AJAX:", {
      domainsCount: result.domains.length,
      totalCount: result.total_count,
    });

    res.status(200).json({
      success: true,
      count: result.domains.length,
      total_count: result.total_count,
      data: result.domains,
      page,
    });
  } catch (error) {
    logger.error("Failed to search domains via Sav.com AJAX", { error });

    res.status(500).json({
      success: false,
      message: "Error searching domains via Sav.com AJAX",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
