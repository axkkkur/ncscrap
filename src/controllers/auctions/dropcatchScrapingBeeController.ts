import { Request, Response } from "express";
import { getDropCatchBidHistory, validateDropCatchParams } from "../../service/domains/dropcatchService";

/**
 * POST /api/domains/auctions/dropcatch/bid-history
 * Body: { domain: string, auctionId: string | number, pageNumber?: number, pageSize?: number }
 * Calls DropCatch public API to fetch auction bid history.
 */
export const getDropcatchScrapingBeeController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      domain,
      pageNumber = 1,
      pageSize = 50,
    } = req.body as {
      domain?: string;
      pageNumber?: number;
      pageSize?: number;
    };

    // Validate parameters
    const validation = validateDropCatchParams({ domain });
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: validation.error,
      });
      return;
    }

    // Call service to get bid history
    const result = await getDropCatchBidHistory({
      domain: domain!,
      pageNumber,
      pageSize,
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching DropCatch bid history",
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
