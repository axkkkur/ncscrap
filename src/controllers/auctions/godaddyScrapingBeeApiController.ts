import { Request, Response } from "express";
import { scrapeGoDaddyBidHistory, validateGoDaddyParams } from "../../service/domains/godaddyService";

/**
 * POST /api/domains/auctions/godaddy/bid-history-scrapingbee
 * Body: { domain: string, auctionId: string }
 */
export const getGodaddyBidHistoryViaScrapingBee = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { domain, auctionId } = req.body as {
      domain?: string;
      auctionId?: string;
    };

    // Validate parameters
    const validation = validateGoDaddyParams({ domain, auctionId });
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }

    // Call service to scrape auction
    const result = await scrapeGoDaddyBidHistory({
      domain: domain!,
      auctionId: auctionId!,
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching GoDaddy bid history",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
