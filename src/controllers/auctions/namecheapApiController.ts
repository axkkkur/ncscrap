import { Request, Response } from "express";
import { scrapeNamecheapBidHistory, validateNamecheapParams } from "../../service/domains/namecheapService";

/**
 * POST /api/domains/auctions/namecheap/scrape
 * Body: { domain: string }
 * Scrapes Namecheap auction page to fetch bid history.
 */
export const getNamecheapScrapingBeeController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { domain } = req.body as {
      domain?: string;
    };
    // Validate parameters
    const validation = validateNamecheapParams({ domain });
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }
    // Call service to scrape auction
    const result = await scrapeNamecheapBidHistory({
      domain: domain!,
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error scraping Namecheap auction",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
