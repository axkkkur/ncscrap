import axios from "axios";
import { logger } from "../../config/logger";
import { MediaResult } from "../../types/socials.t";

/**
 * Get social media links from microservice with improved timeout handling
 */
async function getSocialsFromMicroservice(companyName: string): Promise<MediaResult> {
  logger.info(`Starting microservice fetch for: ${companyName}`);

  // Default empty result in case of failure
  const emptyResult: MediaResult = {
    linkedin: null,
    facebook: null,
    instagram: null,
    x: null
  };

  try {
    const microserviceUrl = process.env.SOCIALS_MICROSERVICE_URL;

    if (!microserviceUrl) {
      logger.error("SOCIALS_MICROSERVICE_URL is not configured");
      return emptyResult;
    }

    // Ensure company name is processed correctly
    const namesArray = Array.isArray(companyName) ? companyName : [companyName];
    const endpoint = `${microserviceUrl}/api/socials`;

    // Create AbortController for timeout control
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 30000); // Increased to 30 second timeout

    try {
    logger.info(`Sending to microservice: ${JSON.stringify({companyName: namesArray})}`);

      // Send request with signal for aborting
    const response = await axios.post(
        endpoint,
        { companyName },
      {
        headers: {
          "Content-Type": "application/json"
        },
          timeout: 30000, // 30-second timeout
          signal: controller.signal,
          responseType: 'json', // Ensure JSON response
          maxContentLength: 500000, // Limit response size to avoid memory issues
          decompress: true // Handle gzipped responses
      }
    );

      // Clear the timeout since request completed successfully
      clearTimeout(timeoutId);

    const socialData = response.data;
      logger.info(`Response Body: ${JSON.stringify(socialData).substring(0, 200)}...`); // Log truncated response

      if (!socialData) {
        logger.warn("Microservice returned empty data");
        return emptyResult;
      }

      // Safely extract social links from response
    const result: MediaResult = {
        linkedin: extractUrl(socialData.linkedin),
        facebook: extractUrl(socialData.facebook),
        instagram: extractUrl(socialData.instagram),
        x: extractUrl(socialData.x)
    };

    return result;
    } catch (requestError: any) {
      // Clean up timeout if request failed
      clearTimeout(timeoutId);

      if (axios.isCancel(requestError)) {
        logger.error("Microservice request aborted due to timeout");
      } else if (requestError.response) {
        // Server responded with error status code
        logger.error(`Microservice error: ${requestError.response.status} - ${JSON.stringify(requestError.response.data)}`);
      } else if (requestError.request) {
        // Request was made but no response received
        logger.error("Microservice no response received");
      } else {
        // Error in setting up the request
        logger.error(`Microservice request setup error: ${requestError.message}`);
      }

      return emptyResult;
    }
  } catch (error) {
    logger.error(`Unexpected error in microservice fetcher: ${error instanceof Error ? error.message : String(error)}`);
    return emptyResult;
  }
}

// Helper function to extract URLs from various response formats
function extractUrl(data: any): string | null {
  if (!data) return null;

  // If it's a string, assume it's a URL
  if (typeof data === 'string') return data;

  // If it's an object with a url or profileUrl property
  if (typeof data === 'object') {
    if (data.url) return data.url;
    if (data.profileUrl) return data.profileUrl;
  }

  return null;
}

export default getSocialsFromMicroservice;
