import { Request, Response } from "express";
import asyncHandler from "../helpers/asyncHandler";
import { logger } from "../config/logger";
import { Fiber } from "../models/Fiber";
import { FiberCompanySearch } from "../models/FiberCompanySearch";
import { FIBER_CACHE_DAYS } from "../config/config";
import { searchFiberCompanies, FiberSearchParams, searchFiberCompanySearch } from "../service/fiber/fiberService";
import crypto from "crypto";

/**
 * Helper function to get the latest Fiber data for a domain
 */
const getLatestFiberData = async (domain: string) => {
  return await Fiber.findOne({ domain: domain.toLowerCase().trim() })
    .sort({ createdAt: -1 })
    .exec();
};

/**
 * Check if cached data is still valid (not older than cache days)
 */
const isCacheValid = (updatedAt: Date): boolean => {
  const now = new Date();
  const cacheExpiryDate = new Date(updatedAt);
  cacheExpiryDate.setDate(cacheExpiryDate.getDate() + FIBER_CACHE_DAYS);
  return now <= cacheExpiryDate;
};

/**
 * Search companies using Fiber.ai API
 * POST /api/fiber/search
 * Body: {
 *   domains: string | string[] (required)
 *   realData: boolean (default: false)
 *   searchParams: object (optional)
 * }
 */
export const searchCompanies = asyncHandler( 
  async (req: Request, res: Response) => {
    const { domains, realData = false, searchParams } = req.body;

    if (!domains) {
      return res.status(400).json({
        success: false,
        error: "domains is required (string or array of strings)",
      });
    }

    // Handle both single domain and array of domains
    const domainArray = Array.isArray(domains) ? domains : [domains];
    const results = [];

    for (const domain of domainArray) {
      if (!domain || typeof domain !== "string") {
        results.push({
          domain,
          success: false,
          error: "Invalid domain format",
        });
        continue;
      }

      const normalizedDomain = domain.toLowerCase().trim();

      try {
        let shouldCallApi = realData;
        let cachedData = null;

        // Check cache if realData is false
        if (!realData) {
          cachedData = await getLatestFiberData(normalizedDomain);

          if (cachedData && isCacheValid(cachedData.updatedAt)) {
            // Return cached data
            logger.info(
              `Returning cached Fiber data for domain: ${normalizedDomain} (last updated: ${cachedData.updatedAt})`
            );
            results.push({
              domain: normalizedDomain,
              success: true,
              data: cachedData.data,
              metadata: {
                cached: true,
                lastUpdated: cachedData.updatedAt,
              },
            });
            continue;
          } else if (cachedData) {
            logger.info(
              `Cache expired for domain: ${normalizedDomain}, fetching fresh data`
            );
            shouldCallApi = true;
          } else {
            logger.info(
              `No cached data found for domain: ${normalizedDomain}, fetching from API`
            );
            shouldCallApi = true;
          }
        } else {
          logger.info(
            `realData flag is true for domain: ${normalizedDomain}, forcing API call`
          );
        }

        // Call API if needed
        if (shouldCallApi) {
          const apiResponse = await searchFiberCompanies(
            normalizedDomain,
            searchParams as FiberSearchParams
          );

          // Save to database
          try {
            // Update existing or create new
            await Fiber.findOneAndUpdate(
              { domain: normalizedDomain },
              {
                domain: normalizedDomain,
                data: apiResponse,
              },
              {
                upsert: true,
                new: true,
                setDefaultsOnInsert: true,
              }
            );

            logger.info(
              `Saved Fiber data to database for domain: ${normalizedDomain}`
            );
          } catch (dbError: any) {
            logger.error(
              `Failed to save Fiber data to database for ${normalizedDomain}: ${dbError.message}`
            );
            // Continue even if DB save fails
          }

          results.push({
            domain: normalizedDomain,
            success: true,
            data: apiResponse,
            metadata: {
              cached: false,
              lastUpdated: new Date(),
            },
          });
        }
      } catch (error: any) {
        logger.error(
          `Error processing domain ${normalizedDomain}: ${error.message}`
        );
        results.push({
          domain: normalizedDomain,
          success: false,
          error: error.message || "Unknown error occurred",
        });
      }
    }

    // Return response
    // If single domain was provided, return single result object
    // If array was provided, return array of results
    if (!Array.isArray(domains)) {
      const singleResult = results[0];
      if (!singleResult || !singleResult.success) {
        return res.status(singleResult?.error ? 400 : 500).json(singleResult || {
          success: false,
          error: "No result returned",
        });
      }
      return res.json(singleResult);
    } else {
      // Bulk response
      const allSuccessful = results.every((r) => r.success);
      return res.status(allSuccessful ? 200 : 207).json({
        success: allSuccessful,
        count: results.length,
        results,
      });
    }
  }
);

/**
 * Recursively sort object keys for consistent JSON stringification
 */
const sortKeysRecursively = (obj: any): any => {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => sortKeysRecursively(item));
  }
  
  const sorted: any = {};
  Object.keys(obj).sort().forEach(key => {
    sorted[key] = sortKeysRecursively(obj[key]);
  });
  
  return sorted;
};

/**
 * Generate a hash from request payload (excluding apiKey and realData) for caching
 */
const generateRequestHash = (requestPayload: any): string => {
  // Create a copy without apiKey and realData (these are not part of the actual API request)
  const payloadForHash = { ...requestPayload };
  delete payloadForHash.apiKey;
  delete payloadForHash.realData;
  
  // Sort keys recursively to ensure consistent hashing
  const sortedPayload = sortKeysRecursively(payloadForHash);
  
  // Generate SHA256 hash from sorted JSON string
  const jsonString = JSON.stringify(sortedPayload);
  return crypto.createHash('sha256').update(jsonString).digest('hex');
};

/**
 * Company search using Fiber.ai API with full request payload
 * Always calls Fiber API (no caching) but saves response to database
 * POST /api/fiber/company-search
 * Body: {
 *   apiKey: string (will be overridden)
 *   searchParams: object (required)
 *   pageSize?: number
 *   cursor?: string
 *   companyExclusionListIDs?: string[]
 * }
 */
export const companySearch = asyncHandler(
  async (req: Request, res: Response) => {
    const requestPayload = req.body;

    if (!requestPayload || !requestPayload.searchParams) {
      return res.status(400).json({
        success: false,
        error: "searchParams is required in request body",
      });
    }

    try {
      // Generate hash for database storage (excluding apiKey)
      const requestHash = generateRequestHash(requestPayload);
      
      logger.info(
        `Calling Fiber API for company-search (hash: ${requestHash.substring(0, 8)}...)`
      );

      // Always call Fiber API (no caching)
      const apiResponse = await searchFiberCompanySearch(requestPayload);

      // Save to database
      try {
        // Update existing or create new
        await FiberCompanySearch.findOneAndUpdate(
          { requestHash },
          {
            requestHash,
            data: apiResponse,
          },
          {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true,
          }
        );

        logger.info(
          `Saved Fiber company-search data to database (hash: ${requestHash.substring(0, 8)}...)`
        );
      } catch (dbError: any) {
        logger.error(
          `Failed to save Fiber company-search data to database: ${dbError.message}`
        );
        // Continue even if DB save fails
      }

      return res.json({
        success: true,
        data: apiResponse,
        metadata: {
          cached: false,
          lastUpdated: new Date(),
        },
      });
    } catch (error: any) {
      logger.error(
        `Error processing company-search request: ${error.message}`
      );
      return res.status(500).json({
        success: false,
        error: error.message || "Unknown error occurred",
      });
    }
  }
);


