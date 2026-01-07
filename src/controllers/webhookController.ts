import { Request, Response } from "express";
import { logger } from "../config/logger";
import getSocialsFromWebsite from "../service/socials/websiteSocialsFetcher";
import getLinkedinData from "../service/socials/linkedinFetcher";
import getFacebookData from "../service/socials/facebookFetcher";
import getInstagramData from "../service/socials/instagramFetcher";
import getTwitterData from "../service/socials/twitterFetcher";
import { LeadSocialsDetails } from "../types/socials.t";
import puppeteer from "puppeteer";
import axios from "axios";
import { saveWebhookData } from "../service/webhook/webhookService";

// Helper function to convert employee count to string format
function employeeCountToString(count: number | string | null): string | null {
  if (count === null) return null;
  return count.toString();
}

// Configuration for scraping - matching socialsFetcher.ts but with enhanced options
const SCRAPER_CONFIG = {
  navigationTimeout: 15000, // Increased from 10000 to 15000
  waitAfterPageLoad: 1500, // Increased from 1000 to 1500
  searchEngines: [
    {
      name: "DuckDuckGo",
      url: (platform: string, query: string) =>
        `https://www.duckduckgo.com/search?q=site:${platform}+${encodeURIComponent(
          query
        )}`,
      selector: "a[href^='http']:not([href*='duckduckgo'])",
    },
    {
      name: "Google",
      url: (platform: string, query: string) =>
        `https://www.google.com/search?q=site:${platform}+${encodeURIComponent(
          query
        )}`,
      selector: "a[href^='http']:not([href*='google'])",
    },
  ],
  userAgents: [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/92.0.4515.107 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36 Edg/91.0.864.59",
  ],
};

// Sleep function for timing control
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Helper function to extract company name from domain
function extractCompanyFromDomain(url: string): string {
  try {
    const domain = new URL(url).hostname.replace("www.", "");
    const companyName = domain.split(".")[0];
    return companyName;
  } catch (error) {
    // If URL parsing fails, try a simple extraction
    const noProtocol = url.replace(/^https?:\/\//, "");
    const domain = noProtocol.split("/")[0].replace("www.", "");
    return domain.split(".")[0];
  }
}

// Helper function to create alternate search queries
function generateAlternateQueries(url: string): string[] {
  const companyName = extractCompanyFromDomain(url);
  return [
    companyName, // Basic company name
    `${companyName} official`, // Official page
    `${companyName} company`, // Company page
    `${companyName} business`, // Business page
    url, // Full URL
  ];
}

// Direct link finder with multiple search engines and queries
async function getDirectLink(
  query: string,
  platform: string
): Promise<string | null> {
  logger.info(`[Webhook] Searching for ${query} on ${platform}`);

  // Generate multiple queries to try
  const allQueries = generateAlternateQueries(query);

  for (const searchQuery of allQueries) {
    logger.info(`[Webhook] Trying search query: ${searchQuery} on ${platform}`);

    // Try multiple search engines
    for (const searchEngine of SCRAPER_CONFIG.searchEngines) {
      const browser = await puppeteer.launch({
        headless: true,
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
          "--disable-extensions",
        ],
      });

      const page = await browser.newPage();
      let link = null;

      try {
        // Randomly select a user agent
        const randomUserAgent =
          SCRAPER_CONFIG.userAgents[
            Math.floor(Math.random() * SCRAPER_CONFIG.userAgents.length)
          ];

        await page.setUserAgent(randomUserAgent);

        // Set extra HTTP headers to make the request more realistic
        await page.setExtraHTTPHeaders({
          "Accept-Language": "en-US,en;q=0.9",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        });

        // Create search URL
        const searchUrl = searchEngine.url(platform, searchQuery);

        // Navigate to the page
        await page.goto(searchUrl, {
          waitUntil: "domcontentloaded",
          timeout: SCRAPER_CONFIG.navigationTimeout,
        });

        // Wait for content to load
        await sleep(SCRAPER_CONFIG.waitAfterPageLoad);

        // Extract all links that match our selector
        const links = await page.evaluate((selector) => {
          const elements = document.querySelectorAll(selector);
          return Array.from(elements).map(
            (el) => (el as HTMLAnchorElement).href
          );
        }, searchEngine.selector);

        // Filter for proper profiles
        for (const foundLink of links) {
          if (isValidProfileLink(platform, foundLink)) {
            link = foundLink;
            break;
          }
        }

        if (link) {
          logger.info(
            `[Webhook] Found direct link for ${searchQuery} on ${platform}: ${link}`
          );
          await browser.close();
          return link;
        }
      } catch (error) {
        logger.error(
          `[Webhook] Error with ${searchEngine.name} for ${searchQuery} on ${platform}: ${error}`
        );
      } finally {
        await browser.close();
      }

      // Add delay between search engines
      await sleep(500);
    }
  }

  // If we get here, we didn't find a link with any of our approaches
  logger.warn(
    `[Webhook] No direct link found for ${query} on ${platform} after trying all methods`
  );
  return null;
}

// Check if a URL is a valid profile link for the given platform
function isValidProfileLink(platform: string, url: string): boolean {
  // Skip URLs with these patterns
  const skipPatterns = [
    "search",
    "hashtag",
    "explore",
    "directory",
    "login",
    "signup",
    "help",
    "about",
    "privacy",
    "terms",
  ];
  for (const pattern of skipPatterns) {
    if (url.includes(`/${pattern}`)) {
      return false;
    }
  }

  // Platform-specific validation
  switch (platform) {
    case "linkedin.com":
      return url.includes("/company/") || url.includes("/school/");

    case "facebook.com":
      return (
        url.includes("/pages/") ||
        (url.includes("facebook.com/") &&
          !url.includes("/posts/") &&
          !url.includes("/photos/"))
      );

    case "instagram.com":
      return (
        url.includes("instagram.com/") &&
        !url.includes("/p/") &&
        !url.includes("/reel/") &&
        !url.includes("/stories/")
      );

    case "twitter.com":
      return url.includes("twitter.com/") && !url.includes("/status/");

    default:
      return true;
  }
}

// Sanitize a social media link to standard format
function sanitizeSocialLink(
  platform: string,
  url: string | null
): string | null {
  if (!url) return null;

  // Basic URL normalization
  let normalizedUrl = url;
  if (normalizedUrl.includes("?")) {
    normalizedUrl = normalizedUrl.split("?")[0];
  }
  if (normalizedUrl.includes("#")) {
    normalizedUrl = normalizedUrl.split("#")[0];
  }

  switch (platform) {
    case "linkedin":
      if (normalizedUrl.includes("linkedin.com/company")) {
        return normalizedUrl.split("/").slice(0, 5).join("/");
      }
      break;
    case "facebook":
      if (normalizedUrl.includes("facebook.com/")) {
        return normalizedUrl.split("/").slice(0, 4).join("/");
      }
      break;
    case "instagram":
      if (normalizedUrl.includes("instagram.com/")) {
        return normalizedUrl.split("/").slice(0, 4).join("/");
      }
      break;
    case "x":
      if (normalizedUrl.includes("twitter.com/")) {
        return normalizedUrl.split("/").slice(0, 4).join("/");
      } else if (normalizedUrl.includes("twitter.com/")) {
        return normalizedUrl.split("/").slice(0, 4).join("/");
      }
      break;
  }

  return null;
}

/**
 * Notify webhook with URL - can be called directly from other controllers
 * This avoids the need to create mock req/res objects
 */
export async function notifyWebhook(url: string, data: any): Promise<void> {
  // Store data in MongoDB
  try {
    await saveWebhookData(url, data);
    logger.info(`Webhook data saved to database for URL: ${url}`);
  } catch (error) {
    logger.error(
      `Failed to save webhook data to database for ${url}: ${error}`
    );
  }

  // Also send to webhook URL if configured
  if (!process.env.SOCIALS_WEBHOOK_URL) {
    logger.info(
      "No webhook URL configured in .env, skipping webhook notification"
    );
    return;
  }

  try {
    logger.info(
      `Sending notification to webhook: ${process.env.SOCIALS_WEBHOOK_URL}`
    );

    // Send the provided data directly to the webhook endpoint
    await axios.post(process.env.SOCIALS_WEBHOOK_URL, data, {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 10000,
    });

    logger.info(`Successfully sent webhook notification for ${url}`);
  } catch (error) {
    logger.error(`Failed to send webhook notification for ${url}: ${error}`);
  }
}

/**
 * Webhook endpoint that combines website scraping and direct social media lookups
 * Provides a streamlined version of comprehensive social media data gathering
 */
export const webhookHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  const startTime = Date.now();

  // Extract URL from request body
  const { url } = req.body;

  if (!url) {
    res.status(400).json({ error: "URL is required" });
    return;
  }

  logger.info(`Processing webhook request for URL: ${url}`);

  // Initialize results structure
  const result = {
    url,
    socials: {
      linkedin: null as LeadSocialsDetails["linkedin"],
      facebook: null as LeadSocialsDetails["facebook"],
      instagram: null as LeadSocialsDetails["instagram"],
      x: null as LeadSocialsDetails["x"],
    },
    fetchMethod: {
      linkedin: null as string | null,
      facebook: null as string | null,
      instagram: null as string | null,
      x: null as string | null,
    },
    executionTime: 0,
    timestamp: new Date().toISOString(),
  };

  try {
    // Step 1: Try website scraping first - often the most reliable method
    logger.info(`[Webhook] Trying website scraping for ${url}`);
    const websiteSocials = await getSocialsFromWebsite(url);

    // Process all platforms from website scraping
    const websiteProcessing = [];

    // LinkedIn
    if (websiteSocials.linkedin) {
      websiteProcessing.push(
        (async () => {
          try {
            const profileUrl = websiteSocials.linkedin;
            if (profileUrl) {
              const linkedinData = await getLinkedinData(profileUrl);
              result.socials.linkedin = {
                profileUrl,
                followers: linkedinData.followers,
                employees: employeeCountToString(linkedinData.employees),
              };
              result.fetchMethod.linkedin = "website";
            }
          } catch (error) {
            logger.error(`Error processing LinkedIn from website: ${error}`);
          }
        })()
      );
    }

    // Facebook
    if (websiteSocials.facebook) {
      websiteProcessing.push(
        (async () => {
          try {
            const profileUrl = websiteSocials.facebook;
            if (profileUrl) {
              const facebookData = await getFacebookData(profileUrl);
              result.socials.facebook = {
                profileUrl,
                likes: facebookData?.likes ?? null,
                followers: facebookData?.followers ?? null,
              };
              result.fetchMethod.facebook = "website";
            }
          } catch (error) {
            logger.error(`Error processing Facebook from website: ${error}`);
          }
        })()
      );
    }

    // Instagram
    if (websiteSocials.instagram) {
      websiteProcessing.push(
        (async () => {
          try {
            const profileUrl = websiteSocials.instagram;
            if (profileUrl) {
              const instagramData = await getInstagramData(profileUrl);
              result.socials.instagram = {
                profileUrl,
                followers: instagramData.followers,
                followings: instagramData.following,
                posts: instagramData.posts,
              };
              result.fetchMethod.instagram = "website";
            }
          } catch (error) {
            logger.error(`Error processing Instagram from website: ${error}`);
          }
        })()
      );
    }

    // Twitter/X
    if (websiteSocials.x) {
      websiteProcessing.push(
        (async () => {
          try {
            const profileUrl = websiteSocials.x;
            if (profileUrl) {
              const twitterData = await getTwitterData(profileUrl);
              result.socials.x = {
                profileUrl,
                followings: twitterData?.following ?? null,
                followers: twitterData?.followers ?? null,
              };
              result.fetchMethod.x = "website";
            }
          } catch (error) {
            logger.error(`Error processing Twitter/X from website: ${error}`);
          }
        })()
      );
    }

    // Wait for all website processing to complete
    await Promise.all(websiteProcessing);

    // Step 2: For any missing platform, try enhanced direct approach
    logger.info(
      `[Webhook] Trying direct search for missing socials for ${url}`
    );

    // Only run direct search if we're missing any platforms
    const missingPlatforms = Object.entries(result.socials)
      .filter(([_, value]) => value === null)
      .map(([key]) => key);

    if (missingPlatforms.length > 0) {
      logger.info(
        `[Webhook] Missing platforms: ${missingPlatforms.join(", ")}`
      );

      // Process each missing platform sequentially
      for (const platform of missingPlatforms) {
        // Skip if we already have data for this platform
        if (result.socials[platform as keyof typeof result.socials]) {
          continue;
        }

        // Get the appropriate domain for this platform
        let platformDomain = "";
        switch (platform) {
          case "linkedin":
            platformDomain = "linkedin.com";
            break;
          case "facebook":
            platformDomain = "facebook.com";
            break;
          case "instagram":
            platformDomain = "instagram.com";
            break;
          case "x":
            platformDomain = "twitter.com"; // Using twitter.com instead of twitter.com for better results
            break;
        }

        // Get a direct link for this platform using our enhanced method
        const directLink = await getDirectLink(url, platformDomain);

        // If we found a link, process it
        if (directLink) {
          const sanitizedLink = sanitizeSocialLink(platform, directLink);

          if (sanitizedLink) {
            try {
              switch (platform) {
                case "linkedin":
                  const linkedinData = await getLinkedinData(sanitizedLink);
                  result.socials.linkedin = {
                    profileUrl: sanitizedLink,
                    followers: linkedinData.followers,
                    employees: employeeCountToString(linkedinData.employees),
                  };
                  result.fetchMethod.linkedin = "direct";
                  break;

                case "facebook":
                  const facebookData = await getFacebookData(sanitizedLink);
                  result.socials.facebook = {
                    profileUrl: sanitizedLink,
                    likes: facebookData?.likes ?? null,
                    followers: facebookData?.followers ?? null,
                  };
                  result.fetchMethod.facebook = "direct";
                  break;

                case "instagram":
                  const instagramData = await getInstagramData(sanitizedLink);
                  result.socials.instagram = {
                    profileUrl: sanitizedLink,
                    followers: instagramData.followers,
                    followings: instagramData.following,
                    posts: instagramData.posts,
                  };
                  result.fetchMethod.instagram = "direct";
                  break;

                case "x":
                  const twitterData = await getTwitterData(sanitizedLink);
                  result.socials.x = {
                    profileUrl: sanitizedLink,
                    followings: twitterData?.following ?? null,
                    followers: twitterData?.followers ?? null,
                  };
                  result.fetchMethod.x = "direct";
                  break;
              }
            } catch (error) {
              logger.error(
                `[Webhook] Error processing ${platform} directly: ${error}`
              );
            }
          }
        }

        // Add a small delay between platforms to avoid rate limiting
        await sleep(500);
      }
    }

    // Calculate execution time
    result.executionTime = Date.now() - startTime;
    logger.info(`[Webhook] Request completed in ${result.executionTime}ms`);

    // Also send the data to the configured webhook URL if it exists
    if (process.env.SOCIALS_WEBHOOK_URL) {
      try {
        // Call our notify function with the result
        await notifyWebhook(url, result);
      } catch (error) {
        logger.error(`Error sending webhook notification: ${error}`);
      }
    }

    // Return the results
    res.status(200).json(result);
  } catch (error) {
    logger.error(`Webhook error: ${error}`);

    // Calculate execution time even for errors
    result.executionTime = Date.now() - startTime;

    // Return error with partial results (if any)
    res.status(500).json({
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
      result,
    });
  }
};
