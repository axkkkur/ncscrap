import { Request, Response } from "express";
import { logger } from "../../config/logger";
import { scrapeSavBidHistory, validateSavZenrowsParams } from "../../service/domains/savZenrowsService";

/**
 * POST /api/domains/sav/zenrows/bid-history
 * Body: { domain: string, auctionId: string }
 */
export const scrapeSavAuctionDetailsViaZenrows = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { domain, auctionId } = req.body as { domain?: string; auctionId?: string };

    const validation = validateSavZenrowsParams({ domain, auctionId });
    if (!validation.isValid) {
      res.status(400).json({ success: false, message: validation.error });
      return;
    }

    const result = await scrapeSavBidHistory({ domain: domain!, auctionId: String(auctionId!) });
    res.status(200).json(result);
  } catch (error) {
    logger.error("Sav ZenRows controller error", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({
      success: false,
      message: "Error scraping Sav auction via ZenRows",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
