import { Request, Response } from "express";
import { scrapeDynadotBidHistory, validateDynadotParams } from "../../service/domains/dynadotService";

/**
 * POST /api/domains/auctions/dynadot/bid-history
 * Body: { domain: string }
 * Scrapes Dynadot auction page to fetch bid history.
 */
export const getDynadotBidHistoryViaScrapingBee = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { domain } = req.body as { domain?: string };

    // Validate parameters
    const validation = validateDynadotParams({ domain });
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }

    // Call service to scrape bid history
    const result = await scrapeDynadotBidHistory({
      domain: domain!,
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching Dynadot bid history",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};


