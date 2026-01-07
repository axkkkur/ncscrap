import axios from "axios";
import { logger } from "../../config/logger";

const FIBER_API_URL = "https://api.fiber.ai/v1/company-search";

export interface FiberSearchParams {
  domains?: string[];
  [key: string]: any; // Allow additional search params
}

export interface FiberApiRequest {
  apiKey: string;
  searchParams: FiberSearchParams;
  pageSize?: number;
  cursor?: string | null;
  companyExclusionListIDs?: string[];
}

export interface FiberApiResponse {
  output: {
    data: any[];
    nextCursor: string | null;
  };
  chargeInfo: any;
}

/**
 * Search Fiber.ai for company data by domain(s)
 * @param domains - Single domain (string) or array of domains
 * @param searchParams - Optional additional search parameters
 * @returns Promise with Fiber API response
 */
export async function searchFiberCompanies(
  domains: string | string[],
  searchParams?: Partial<FiberSearchParams>
): Promise<FiberApiResponse> {
  const domainArray = Array.isArray(domains) ? domains : [domains];
  
  logger.info(`Searching Fiber.ai for ${domainArray.length} domain(s): ${domainArray.join(", ")}`);

  // Get API key directly from environment variable
  const apiKey = process.env.FIBER_API_KEY;
  const hasEnvVar = !!process.env.FIBER_API_KEY;
  const envVarLength = process.env.FIBER_API_KEY?.length || 0;
  
  if (!apiKey || apiKey.trim() === '') {
    logger.error("FIBER_API_KEY is not configured or is empty", {
      hasEnvVar,
      envVarLength,
      nodeEnv: process.env.NODE_ENV,
      allEnvKeys: Object.keys(process.env).filter(key => key.includes('FIBER')).join(', ') || 'none',
    });
    throw new Error("FIBER_API_KEY is not configured. Please set FIBER_API_KEY environment variable.");
  }

  try {
    // Build search params - domains parameter takes precedence
    const normalizedDomains = domainArray.map((domain) => domain.toLowerCase().trim());
    const finalSearchParams: FiberSearchParams = {
      ...searchParams, // Merge any additional search params first
      domains: normalizedDomains, // Always use the domains parameter (overrides if in searchParams)
    };

    const requestBody: FiberApiRequest = {
      apiKey: apiKey,
      searchParams: finalSearchParams,
      pageSize: 25,
      cursor: null,
      companyExclusionListIDs: [],
    };

    logger.debug(`Fiber API request: ${JSON.stringify(requestBody).substring(0, 200)}...`);

    const response = await axios.post<FiberApiResponse>(
      FIBER_API_URL,
      requestBody,
      {
        headers: {
          "Content-Type": "application/json",
        },
        timeout: 30000, // 30-second timeout
      }
    );

    logger.info(
      `Fiber API response: ${response.data.output?.data?.length || 0} companies found`
    );

    return response.data;
  } catch (error: any) {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        // Server responded with error status code
        logger.error(
          `Fiber API error: ${error.response.status} - ${JSON.stringify(error.response.data)}`
        );
        throw new Error(
          `Fiber API error: ${error.response.status} - ${error.response.data?.message || "Unknown error"}`
        );
      } else if (error.request) {
        // Request was made but no response received
        logger.error("Fiber API: No response received");
        throw new Error("Fiber API: No response received");
      } else {
        // Error in setting up the request
        logger.error(`Fiber API request setup error: ${error.message}`);
        throw new Error(`Fiber API request setup error: ${error.message}`);
      }
    } else {
      logger.error(
        `Unexpected error in Fiber API call: ${error instanceof Error ? error.message : String(error)}`
      );
      throw error;
    }
  }
}

/**
 * Search Fiber.ai company-search endpoint with full request payload
 * Overrides apiKey from environment variable
 * @param requestPayload - Full request payload from user (apiKey will be overridden)
 * @returns Promise with Fiber API response
 */
export async function searchFiberCompanySearch(
  requestPayload: any
): Promise<FiberApiResponse> {
  logger.info(`Searching Fiber.ai company-search with custom payload`);

  // Get API key directly from environment variable
  const apiKey = process.env.FIBER_API_KEY;
  const hasEnvVar = !!process.env.FIBER_API_KEY;
  const envVarLength = process.env.FIBER_API_KEY?.length || 0;
  
  if (!apiKey || apiKey.trim() === '') {
    logger.error("FIBER_API_KEY is not configured or is empty", {
      hasEnvVar,
      envVarLength,
      nodeEnv: process.env.NODE_ENV,
      allEnvKeys: Object.keys(process.env).filter(key => key.includes('FIBER')).join(', ') || 'none',
    });
    throw new Error("FIBER_API_KEY is not configured. Please set FIBER_API_KEY environment variable.");
  }

  try {
    // Override apiKey in the request payload
    const requestBody: FiberApiRequest = {
      ...requestPayload,
      apiKey: apiKey, // Override with configured API key
    };

    logger.debug(`Fiber API company-search request: ${JSON.stringify(requestBody).substring(0, 200)}...`);

    const response = await axios.post<FiberApiResponse>(
      FIBER_API_URL,
      requestBody,
      {
        headers: {
          "Content-Type": "application/json",
        },
        timeout: 30000, // 30-second timeout
      }
    );

    logger.info(
      `Fiber API company-search response: ${response.data.output?.data?.length || 0} companies found`
    );

    return response.data;
  } catch (error: any) {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        // Server responded with error status code
        logger.error(
          `Fiber API error: ${error.response.status} - ${JSON.stringify(error.response.data)}`
        );
        throw new Error(
          `Fiber API error: ${error.response.status} - ${error.response.data?.message || "Unknown error"}`
        );
      } else if (error.request) {
        // Request was made but no response received
        logger.error("Fiber API: No response received");
        throw new Error("Fiber API: No response received");
      } else {
        // Error in setting up the request
        logger.error(`Fiber API request setup error: ${error.message}`);
        throw new Error(`Fiber API request setup error: ${error.message}`);
      }
    } else {
      logger.error(
        `Unexpected error in Fiber API call: ${error instanceof Error ? error.message : String(error)}`
      );
      throw error;
    }
  }
}


