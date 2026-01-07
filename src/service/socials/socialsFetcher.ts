import puppeteer, { Page } from "puppeteer";
import { SOCIAL_PLATFORMS } from "../../constants/socials";
import { MediaResult } from "../../types/socials.t";
import { logger } from "../../config/logger";
import * as path from "path";
import * as fs from "fs";
import os from "os";
import {
  ensureScreenshotPath,
  createScreenshotPath,
  createScreenshotOptions,
} from "../../utils/screenshot";

// Configuration for scraping - adjust these values for production environment
const SCRAPER_CONFIG = {
  navigationTimeout: 10000, // Reduced from 15000 to 10000 (10 seconds for navigation timeout)
  waitAfterPageLoad: 3000, // Reduced from 2000 to 1000 (1 second after page load)
  searchEngines: [
    // Only using DuckDuckGo for more robust, faster searches
    {
      name: "DuckDuckGo",
      url: (platform: string, query: string) =>
        `https://www.duckduckgo.com/search?q=site:${encodeURIComponent(
          platform
        )}+${encodeURIComponent(query)}`,
    },
  ],
  userAgents: [
    // US-based user agents
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/92.0.4515.107 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36 Edg/91.0.864.59",
  ],
  // Regex patterns for social media platforms
  platformRegex: {
    "linkedin.com":
      /https?:\/\/(?:www\.)?(?:[a-z]{2}\.)?linkedin\.com\/(?:company|in)\/[^\/\s"'<>]+[^?\s"'<>]*/gi,
    "facebook.com":
      /https?:\/\/(?:www\.)?facebook\.com\/[^\/\s"'<>]+[^?\s"'<>]*/gi,
    "instagram.com":
      /https?:\/\/(?:www\.)?instagram\.com\/[^\/\s"'<>]+[^?\s"'<>]*/gi,
    "twitter.com":
      /https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/[^\/\s"'<>]+[^?\s"'<>]*/gi,
  },
};

// Function to get appropriate screenshots directory based on environment
const getScreenshotsDirectory = (): string | null => {
  // Only use screenshots in development mode
  if (process.env.NODE_ENV === "production") {
    logger.debug("Screenshots disabled in production mode");
    return null;
  }

  // Use the project root directory for screenshots
  const screenshotBaseDir =
    "/Users/lucidrohit/Desktop/root/interns/NKScrapeMaster/screenshots";

  try {
    // Create the base directory with recursive option
    fs.mkdirSync(screenshotBaseDir, { recursive: true });

    logger.info(
      `Successfully using screenshots base directory: ${screenshotBaseDir}`
    );
    return screenshotBaseDir;
  } catch (error) {
    logger.error(
      `Failed to use screenshots base directory ${screenshotBaseDir}: ${error}`
    );
    logger.error(
      "CRITICAL: Could not create screenshots directory. Screenshot functionality disabled."
    );
    return null;
  }
};

// Create platform-specific screenshot directory
const createPlatformScreenshotDir = (
  baseDir: string,
  platform: string,
  query: string
): string => {
  const platformName = platform.split(".")[0];
  const timestamp = new Date().toISOString().split("T")[0]; // YYYY-MM-DD format
  const sanitizedQuery = query.replace(/[^a-zA-Z0-9]/g, "_").substring(0, 30);

  const platformDir = path.join(
    baseDir,
    `${timestamp}_${sanitizedQuery}`,
    platformName
  );

  try {
    fs.mkdirSync(platformDir, { recursive: true });
    logger.info(`Created platform directory: ${platformDir}`);
    return platformDir;
  } catch (error) {
    logger.error(
      `Failed to create platform directory ${platformDir}: ${error}`
    );
    return baseDir; // Fallback to base directory
  }
};

// Take organized screenshots with proper naming
const takeScreenshot = async (
  page: Page,
  screenshotDir: string,
  filename: string,
  step: number
) => {
  try {
    const paddedStep = step.toString().padStart(2, "0");
    const screenshotPath = path.join(
      screenshotDir,
      `${paddedStep}_${filename}.png`
    );

    await page.screenshot(
      createScreenshotOptions(screenshotPath, { fullPage: true })
    );

    logger.info(`📷 Screenshot saved: ${screenshotPath}`);
    return screenshotPath;
  } catch (error) {
    logger.error(`Failed to take screenshot ${filename}: ${error}`);
    return null;
  }
};

// Ensure directory exists safely
const ensureDirectoryExists = (directoryPath: string | null): boolean => {
  if (!directoryPath) return false;

  try {
    fs.mkdirSync(directoryPath, { recursive: true });

    // Double-check directory exists after creation
    if (!fs.existsSync(directoryPath)) {
      logger.error(
        `Failed to create directory ${directoryPath} - exists check failed after creation`
      );
      return false;
    }

    // Directory is ready

    return true;
  } catch (error) {
    logger.error(
      `Failed to create/write to directory ${directoryPath}: ${error}`
    );
    return false;
  }
};

// Sleep function for better control of timing
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Enhanced getFirstLink with regex-based approach
const getFirstLink = async (query: string, platform: string) => {
  logger.info(`Searching for ${query} on ${platform} using DuckDuckGo`);

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-notifications",
    ],
  });
  const page = await browser.newPage();

  // Initialize screenshot functionality
  let screenshotDir: string | null = null;
  let platformDir: string | null = null;
  let screenshotStep = 1;

  if (process.env.NODE_ENV !== "production") {
    screenshotDir = getScreenshotsDirectory();
    if (screenshotDir) {
      platformDir = createPlatformScreenshotDir(screenshotDir, platform, query);
    }
  }

  try {
    // Randomly select a user agent to avoid detection
    const randomUserAgent = SCRAPER_CONFIG.userAgents[0];

    await page.setUserAgent(randomUserAgent);

    // Set extra HTTP headers to make the request more realistic
    await page.setExtraHTTPHeaders({
      "Accept-Language": "en-US,en;q=0.9",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    });

    // Get DuckDuckGo search engine config
    const searchEngine = SCRAPER_CONFIG.searchEngines[0]; // Only using DuckDuckGo

    // Create search URL
    const searchUrl = searchEngine.url(platform, query);

    // Screenshot 1: Before navigation
    if (platformDir) {
      await takeScreenshot(
        page,
        platformDir,
        "before_navigation",
        screenshotStep++
      );
    }

    // Navigate to the page with shorter timeout
    await page.goto(searchUrl, {
      waitUntil: "domcontentloaded",
      timeout: SCRAPER_CONFIG.navigationTimeout,
    });

    // Screenshot 2: After navigation to search page
    if (platformDir) {
      await takeScreenshot(
        page,
        platformDir,
        "search_page_loaded",
        screenshotStep++
      );
    }

    // Wait additional time to ensure content is fully loaded
    await sleep(SCRAPER_CONFIG.waitAfterPageLoad);

    // Screenshot 3: After content fully loaded
    if (platformDir) {
      await takeScreenshot(
        page,
        platformDir,
        "content_fully_loaded",
        screenshotStep++
      );
    }

    // Get the entire HTML content
    const htmlContent = await page.content();

    // Get the appropriate regex pattern for the platform
    const platformRegex =
      SCRAPER_CONFIG.platformRegex[
        platform as keyof typeof SCRAPER_CONFIG.platformRegex
      ];

    if (!platformRegex) {
      logger.warn(`No regex pattern found for platform: ${platform}`);

      // Screenshot 4: No regex pattern found
      if (platformDir) {
        await takeScreenshot(
          page,
          platformDir,
          "no_regex_pattern",
          screenshotStep++
        );
      }

      return null;
    }

    // Reset regex lastIndex to ensure we start from the beginning
    platformRegex.lastIndex = 0;

    // Find all matches using regex for debugging
    const allMatches = htmlContent.match(platformRegex);
    logger.info(`Regex pattern for ${platform}: ${platformRegex}`);
    logger.info(`Total matches found: ${allMatches ? allMatches.length : 0}`);
    if (allMatches) {
      logger.info(`All matches: ${JSON.stringify(allMatches.slice(0, 5))}`); // Log first 5 matches
    }

    // Get the first match with special handling for Twitter URLs
    let firstLink = allMatches ? allMatches[0] : null;

    // Special handling for Twitter/X URLs to prefer clean profile URLs
    if (platform === "twitter.com" && allMatches && allMatches.length > 0) {
      // Look for a clean profile URL first (without /status/, /photo/, /video/, etc.)
      const cleanProfileUrl = allMatches.find((url) => {
        // Check if it's a clean profile URL (just username, no additional paths)
        const urlPath = url.replace(
          /https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\//,
          ""
        );
        return !urlPath.includes("/") || urlPath.endsWith("/");
      });

      if (cleanProfileUrl) {
        firstLink = cleanProfileUrl;
        logger.info(`Found clean Twitter profile URL: ${firstLink}`);
      } else {
        // If no clean profile URL found, extract it from a status/tweet URL
        const statusUrl = allMatches.find((url) => url.includes("/status/"));
        if (statusUrl) {
          // Extract the profile URL by removing everything after the username
          const match = statusUrl.match(
            /(https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/[^\/\s"'<>]+)\//
          );
          if (match) {
            firstLink = match[1] + "/"; // Add trailing slash for consistency
            logger.info(
              `Extracted Twitter profile URL from status URL: ${firstLink}`
            );
          }
        }
      }
    }

    // Similar handling for other platforms if needed
    if (platform === "instagram.com" && allMatches && allMatches.length > 0) {
      // Look for clean profile URL (without /p/, /reel/, etc.)
      const cleanProfileUrl = allMatches.find((url) => {
        const urlPath = url.replace(
          /https?:\/\/(?:www\.)?instagram\.com\//,
          ""
        );
        return !urlPath.includes("/") || urlPath.endsWith("/");
      });

      if (cleanProfileUrl) {
        firstLink = cleanProfileUrl;
        logger.info(`Found clean Instagram profile URL: ${firstLink}`);
      } else {
        // Extract profile URL from post URLs
        const postUrl = allMatches.find(
          (url) => url.includes("/p/") || url.includes("/reel/")
        );
        if (postUrl) {
          const match = postUrl.match(
            /(https?:\/\/(?:www\.)?instagram\.com\/[^\/\s"'<>]+)\//
          );
          if (match) {
            firstLink = match[1] + "/";
            logger.info(
              `Extracted Instagram profile URL from post URL: ${firstLink}`
            );
          }
        }
      }
    }

    // Take screenshots based on search results
    if (firstLink) {
      logger.info(
        `Found link for ${query} on ${platform} using ${searchEngine.name}: ${firstLink}`
      );

      // Screenshot 4: Link found in search results
      if (platformDir) {
        await takeScreenshot(
          page,
          platformDir,
          "link_found_in_results",
          screenshotStep++
        );
      }

      // Try to navigate to the found link for verification
      try {
        await page.goto(firstLink, {
          waitUntil: "domcontentloaded",
          timeout: SCRAPER_CONFIG.navigationTimeout,
        });

        // Screenshot 5: Successfully navigated to found link
        if (platformDir) {
          await takeScreenshot(
            page,
            platformDir,
            "target_page_loaded",
            screenshotStep++
          );
        }

        // Wait a moment for the page to fully render
        await sleep(2000);

        // Screenshot 6: Final target page after full render
        if (platformDir) {
          await takeScreenshot(
            page,
            platformDir,
            "target_page_final",
            screenshotStep++
          );
        }

        // Return the found link
        return firstLink;
      } catch (navError) {
        logger.warn(`Could not navigate to found link: ${firstLink}`);

        // Screenshot 5: Navigation failed but link was found
        if (platformDir) {
          await takeScreenshot(
            page,
            platformDir,
            "navigation_failed",
            screenshotStep++
          );
        }

        // Still return the link even if navigation failed
        return firstLink;
      }
    } else {
      logger.warn(
        `No link found for ${query} on ${platform} using ${searchEngine.name}`
      );

      // Screenshot 4: No link found in search results
      if (platformDir) {
        await takeScreenshot(
          page,
          platformDir,
          "no_link_found",
          screenshotStep++
        );
      }

      return null;
    }
  } catch (error) {
    logger.error(`Error searching for ${query} on ${platform}: ${error}`);

    // Screenshot: Error occurred during search
    if (platformDir) {
      await takeScreenshot(
        page,
        platformDir,
        "error_occurred",
        screenshotStep++
      );
    }

    return null;
  } finally {
    await browser.close();
  }
};

const getSocialMediaResults = async (
  query: string,
  socialFilter?: string
): Promise<MediaResult> => {
  logger.info(
    `=== SOCIAL MEDIA SEARCH STARTED === Query: ${query}, Filter: ${
      socialFilter || "all"
    }`
  );
  try {
    const results: MediaResult = {
      linkedin: null,
      facebook: null,
      instagram: null,
      x: null,
    };

    // Filter platforms if specific social platform is requested
    const platformsToSearch = socialFilter
      ? SOCIAL_PLATFORMS.filter((platform) => platform === socialFilter)
      : SOCIAL_PLATFORMS;

    // Execute searches sequentially - no need for parallel as we're optimizing for speed not concurrency
    for (const platform of platformsToSearch) {
      try {
        let platformKey = platform.split(".")[0];

        // Map platform keys to match the MediaResult interface
        if (platformKey === "twitter") {
          platformKey = "x"; // Map twitter.com to 'x' key in results
        }

        // Add minimal delay between platforms to avoid being blocked
        if (SOCIAL_PLATFORMS.indexOf(platform) > 0) {
          const delay = Math.floor(Math.random() * 500) + 300; // Further reduced: 300-800ms
          await sleep(delay);
        }
        results[platformKey as keyof MediaResult] = await getFirstLink(
          query,
          platform
        );
      } catch (platformError) {
        logger.error(`Error searching platform ${platform}: ${platformError}`);
      }
    }

    console.log("RESULTS", results);

    logger.info(`=== SOCIAL MEDIA SEARCH COMPLETED === Query: ${query}`);

    const sanitizedResults = sanitizeSocialMediaResults(results);
    return sanitizedResults;
  } catch (error) {
    logger.error(
      `=== SOCIAL MEDIA SEARCH ERROR === Query: ${query}, Error: ${error}`
    );
    if (error instanceof Error) {
      logger.error(`Stack trace: ${error.stack}`);
    }
    throw error;
  }
};

const sanitizeSocialMediaResults = (results: MediaResult) => {
  // LinkedIn
  if (
    results.linkedin &&
    typeof results.linkedin === "string" &&
    (results.linkedin.includes("linkedin.com/company") ||
      results.linkedin.includes("linkedin.com/in"))
  ) {
    results.linkedin = results.linkedin.split("/").splice(0, 5).join("/");
  } else {
    results.linkedin = null;
  }

  // Facebook
  if (
    results.facebook &&
    typeof results.facebook === "string" &&
    results.facebook.includes("facebook.com/")
  ) {
    results.facebook = results.facebook.split("/").splice(0, 4).join("/");
  } else {
    results.facebook = null;
  }

  // Instagram
  if (
    results.instagram &&
    typeof results.instagram === "string" &&
    results.instagram.includes("instagram.com/")
  ) {
    results.instagram = results.instagram.split("/").splice(0, 4).join("/");
  } else {
    results.instagram = null;
  }

  // Twitter/X - handle both domains together
  if (
    results.x &&
    typeof results.x === "string" &&
    (results.x.includes("x.com/") || results.x.includes("twitter.com/"))
  ) {
    results.x = results.x.split("/").splice(0, 4).join("/");
  } else {
    results.x = null;
  }

  return results;
};

export { getSocialMediaResults, sanitizeSocialMediaResults };
