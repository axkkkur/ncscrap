import { Request, Response } from "express";
import { scrapeSnapnamesAuction, validateSnapnamesParams } from "../../service/domains/snapnamesService";

/**
 * POST /api/domains/snapnames/scrapingbee/scrape
 * Body: { orderByDateValue?: string, itemsPerPage?: string, listingTypes?: any }
 * Scrapes SnapNames auction data.
 */
export const scrapeSnapnamesViaScrapingBee = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const params = req.body || {};

    // Validate parameters
    const validation = validateSnapnamesParams(params);
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }

    // Call service to scrape auction
    const result = await scrapeSnapnamesAuction(params);

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error scraping SnapNames auction",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
