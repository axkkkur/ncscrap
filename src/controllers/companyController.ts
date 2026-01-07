import { Request, Response } from 'express';
import asyncHandler from '../helpers/asyncHandler';
import { getTracxnCompanyDetails } from '../service/tracxn/companyDetails';
import { logger } from '../config/logger';
import getLinkedinData from '../service/socials/linkedinFetcher';
import { getSocialMediaResults } from '../service/socials/socialsFetcher';

/**
 * Get company details from Tracxn
 * POST /api/company/tracxn
 * Body: { companyDomain: "namekart.com" }
 */
export const getTracxnCompanyInfo = asyncHandler(async (req: Request, res: Response) => {
  const { companyDomain } = req.body;

  if (!companyDomain) {
    return res.status(400).json({
      success: false,
      error: 'companyDomain is required',
    });
  }

  logger.info(`Fetching Tracxn details for: ${companyDomain}`);

  // Initialize minimal response object
  const minimal: any = {
    companyName: null,
    description: '',
    companyDetails: null,
    website: null,
    socials: { linkedin: null },
    address: null,
    industry: null,
    annualRevenue: { amount: null, asOn: null },
    employeeCount: { range: null, asOn: null },
    stage: null,
    dateOfIncorporation: null,
    latestFundingRound: null,
    legalEntities: [],
  };

  let companyDetails: any = null;
  let tracxnError: any = null;

  // Try to fetch Tracxn data - don't let it crash the whole request
  try {
    companyDetails = await getTracxnCompanyDetails(companyDomain);
    if (companyDetails) {
      // Populate minimal with Tracxn data
      minimal.companyName = companyDetails.companyName || null;
      minimal.description = companyDetails.about?.description || '';
      minimal.companyDetails = companyDetails.about?.companyDetails || null;
      minimal.website = companyDetails.about?.website || null;
      minimal.socials.linkedin = companyDetails.about?.socials?.linkedin || null;
      minimal.address = companyDetails.about?.registeredAddress || null;
      minimal.industry = companyDetails.about?.industry || null;
      minimal.annualRevenue = companyDetails.keyMetrics?.annualRevenue || { amount: null, asOn: null };
      minimal.employeeCount = companyDetails.keyMetrics?.employeeCount || { range: null, asOn: null };
      minimal.stage = companyDetails.keyMetrics?.stage || null;
      minimal.dateOfIncorporation = (companyDetails.legalEntities && companyDetails.legalEntities[0]) ? companyDetails.legalEntities[0].dateOfIncorporation : null;
      minimal.latestFundingRound = companyDetails.funding?.latestFundingRound || null;
      minimal.legalEntities = companyDetails.legalEntities || [];
    }
  } catch (error: any) {
    tracxnError = error;
    logger.warn(`Tracxn data fetch failed for ${companyDomain}: ${getSafeErrorInfo(error)}`);
    // Continue execution - we'll try LinkedIn anyway
  }

  // Try to fetch LinkedIn data - don't let it crash the whole request
  try {
    // Prefer LinkedIn from Tracxn scrape first
    let linkedinUrl = minimal.socials?.linkedin || companyDetails?.about?.socials?.linkedin || null;
    // Discard Tracxn share links; we want company/in pages
    if (linkedinUrl && /shareArticle/i.test(linkedinUrl)) {
      linkedinUrl = null;
    }

    // If not found, do a direct search for LinkedIn only
    if (!linkedinUrl) {
      // Use the original domain provided in payload for best relevance
      const domainQuery = (companyDomain || '').toString().trim();
      const query = domainQuery || minimal.website || companyDetails?.about?.website || companyDetails?.companyName || minimal.companyName;
      if (query) {
        try {
          const direct = await getSocialMediaResults(query, 'linkedin.com');
          linkedinUrl = direct?.linkedin || null;
        } catch (searchError: any) {
          logger.warn(`LinkedIn search failed for ${query}: ${getSafeErrorInfo(searchError)}`);
        }
      }
    }

    if (linkedinUrl) {
      try {
        const li = await getLinkedinData(linkedinUrl);
        minimal.linkedin = {
          profileUrl: linkedinUrl,
          followers: li?.followers ?? null,
          employees: li?.employees ? `${li.employees}` : null,
          industry: li?.industry ?? null,
          updates: (li as any)?.updates ?? { lastActivity: null, activityCount: null },
        };
        // Prefer industry from LinkedIn if available, otherwise use Tracxn industry
        if (li?.industry) {
          minimal.industry = li.industry;
        }
        // Also update socials.linkedin to the correct URL
        if (minimal.socials) minimal.socials.linkedin = linkedinUrl;
      } catch (liError: any) {
        logger.warn(`LinkedIn details fetch failed for ${linkedinUrl}: ${getSafeErrorInfo(liError)}`);
        // Set linkedin object with null values if fetch failed
        minimal.linkedin = {
          profileUrl: linkedinUrl,
          followers: null,
          employees: null,
          industry: null,
          updates: { lastActivity: null, activityCount: null },
        };
      }
    }
  } catch (e: any) {
    logger.warn(`LinkedIn processing failed: ${getSafeErrorInfo(e)}`);
    // Continue - we'll return whatever we have
  }

  // Check if we have any meaningful data
  const hasData = minimal.companyName ||
                  minimal.website ||
                  minimal.linkedin?.profileUrl ||
                  minimal.description ||
                  minimal.industry;

  if (!hasData) {
    // Only return 404 if we have absolutely no data from either source
    return res.status(404).json({
      success: false,
      error: `No data found for ${companyDomain}`,
      details: {
        tracxnError: tracxnError ? 'Tracxn fetch failed' : null,
        linkedinError: minimal.linkedin ? null : 'LinkedIn fetch failed or not found',
      },
    });
  }

  // Return whatever data we have, even if one source failed
  res.json({ success: true, data: minimal });
});

// Helper function to extract safe error information for logging
function getSafeErrorInfo(error: any): any {
  if (!error) return error;

  const safeError: any = {
    message: error.message || String(error),
    name: error.name,
    stack: error.stack,
  };

  // Extract axios-specific error information
  if (error.isAxiosError) {
    safeError.isAxiosError = true;
    safeError.code = error.code;
    safeError.status = error.response?.status;
    safeError.statusText = error.response?.statusText;
    safeError.url = error.config?.url;
    safeError.method = error.config?.method;
  } else if (error.code) {
    safeError.code = error.code;
  }

  return safeError;
}

