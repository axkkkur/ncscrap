import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import AnonymizeUAPlugin from "puppeteer-extra-plugin-anonymize-ua";
import { Browser, Page } from "puppeteer";
import { logger } from "../../config/logger";
import { performance } from "perf_hooks";
import * as fs from "fs";
import * as path from "path";
import {
  ensureScreenshotPath,
  createScreenshotPath,
} from "../../utils/screenshot";

// Apply plugins with minimal configuration
puppeteer.use(StealthPlugin());
puppeteer.use(AnonymizeUAPlugin({ makeWindows: true }));

interface ProfileStats {
  followers: number | null;
  following: number | null;
}

// More robust user agent rotation
const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/115.0",
];

// Check if we're in development mode (not production)
const IS_DEVELOPMENT = process.env.NODE_ENV !== "production";

// Simplified helper functions
const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Parse numeric values from text (handles K/M format)
function parseNumber(text: string | null): number | null {
  if (!text) return null;

  const cleanText = text.trim().replace(/,/g, "");
  let multiplier = 1;

  if (cleanText.toLowerCase().endsWith("k")) {
    multiplier = 1000;
    return Math.round(parseFloat(cleanText.slice(0, -1)) * multiplier);
  } else if (cleanText.toLowerCase().endsWith("m")) {
    multiplier = 1000000;
    return Math.round(parseFloat(cleanText.slice(0, -1)) * multiplier);
  } else if (cleanText.match(/^\d+$/)) {
    return parseInt(cleanText, 10);
  }

  return null;
}

// Ensure debug screenshots folder exists (only in development mode)
function ensureDebugDir(): string {
  if (!IS_DEVELOPMENT) {
    return process.cwd();
  }

  try {
    const debugDir = path.join(process.cwd(), "screenshots", "twitter");
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    return debugDir;
  } catch (error) {
    logger.warn("Could not create debug screenshots directory");
    return process.cwd();
  }
}

// Extract username from URL - improved
function extractUsername(url: string): string {
  try {
    // Clean up URL handling
    let cleanUrl = url.trim();

    // Try to extract username from Twitter/X URL
    let match = cleanUrl.match(/(?:twitter\.com|x\.com)\/([^/\?#]+)/i);

    // If we got a match, clean it up
    if (match && match[1]) {
      // Remove @ if present
      const username = match[1].replace(/^@/, "");

      // Filter out common non-username paths
      const nonUsernamePaths = [
        "search",
        "explore",
        "notifications",
        "messages",
        "home",
        "i",
        "settings",
        "compose",
        "hashtag",
        "about",
        "privacy",
        "signup",
        "login",
        "tos",
        "directory",
        "discover",
      ];

      if (nonUsernamePaths.includes(username.toLowerCase())) {
        return "unknown";
      }

      return username;
    }

    // If no match from URL, try to extract just a username (without domain)
    if (cleanUrl.startsWith("@")) {
      return cleanUrl.substring(1);
    }

    // If no @ and no URL pattern, just return as is if it looks like a username
    if (/^[A-Za-z0-9_]{1,15}$/.test(cleanUrl)) {
      return cleanUrl;
    }

    return "unknown";
  } catch (e) {
    return "unknown";
  }
}

// Take screenshots in development mode only, and only for critical steps
async function takeDebugScreenshot(
  page: Page,
  opId: string,
  label: string,
  url: string = ""
): Promise<string | null> {
  // Skip most screenshots to reduce disk usage and improve performance
  if (!IS_DEVELOPMENT) {
    return null;
  }

  // Only take screenshots for critical points
  const criticalScreenshots = [
    "initial-load",
    "extraction-failed",
    "error",
    "final-extraction",
  ];

  // Skip non-critical screenshots
  if (!criticalScreenshots.some((key) => label.includes(key))) {
    return null;
  }

  try {
    const username = extractUsername(url);
    const debugDir = ensureDebugDir();

    // For HTML content saves - only save for errors to reduce disk usage
    if (label.includes("HTML")) {
      const isError = label.includes("error") || label.includes("failed");
      if (isError) {
        try {
          const htmlContent = await page.content();
          const htmlPath = path.join(
            debugDir,
            `twitter-${username}-${label}-${Date.now()}.html`
          );
          fs.writeFileSync(htmlPath, htmlContent);
          logger.info(`📄 [${opId}] Saved ${label} HTML to ${htmlPath}`);
          return htmlPath;
        } catch (htmlError) {
          return null;
        }
      }
      return null;
    }

    // For screenshots
    const screenshotPath = createScreenshotPath(
      `twitter-${username}-${label}`,
      debugDir
    );
    await page.screenshot({
      path: ensureScreenshotPath(screenshotPath),
      fullPage: false,
    });
    logger.info(`📷 [${opId}] Saved ${label} screenshot to ${screenshotPath}`);
    return screenshotPath;
  } catch (error) {
    // Don't log screenshot errors to reduce noise
    return null;
  }
}

// Enhanced method to handle login walls using multiple techniques
async function handleLoginWall(page: Page): Promise<void> {
  try {
    // Method 1: DOM manipulation (most reliable)
    await page.evaluate(() => {
      // Remove login overlay elements
      document
        .querySelectorAll('div[role="dialog"], div[aria-modal="true"]')
        .forEach((el) => el.remove());
      document
        .querySelectorAll('div[style*="position: fixed"]')
        .forEach((el) => el.remove());
      document
        .querySelectorAll('div[data-testid="mask"]')
        .forEach((el) => el.remove());

      // Force body scrollable
      document.body.style.overflow = "auto";
      document.documentElement.style.overflow = "visible";

      // Inject CSS to ensure login dialogs don't reappear
      const style = document.createElement("style");
      style.textContent = `
        body > div[aria-modal="true"],
        div[role="dialog"],
        div[data-testid="mask"],
        div[style*="position: fixed"] {
          display: none !important;
        }

        html, body {
          overflow: auto !important;
        }
      `;
      document.head.appendChild(style);
    });

    // Method 2: Try to click the "x" close button if available
    try {
      const closeButtonSelectors = [
        'div[aria-modal="true"] div[role="button"][aria-label="Close"]',
        'div[data-testid="app-bar-close"]',
        'div[role="dialog"] div[aria-label="Close"]',
      ];

      for (const selector of closeButtonSelectors) {
        const closeButton = await page.$(selector);
        if (closeButton) {
          await closeButton.click();
          await wait(500);
          break;
        }
      }
    } catch (clickError) {
      // Ignore click errors, already handled with DOM manipulation
    }

    // Method 3: Try keyboard escape key
    try {
      await page.keyboard.press("Escape");
      await wait(300);
    } catch (keyError) {
      // Ignore keyboard errors
    }

    // Brief wait for changes to take effect
    await wait(500);
  } catch (error) {
    // Silent failure - continue with extraction
  }
}

// Advanced metadata scraping for fallback when direct extraction fails
async function scrapeMetaTags(
  page: Page
): Promise<{ followers: number | null; following: number | null }> {
  try {
    return await page.evaluate(() => {
      const result = {
        followers: null as number | null,
        following: null as number | null,
      };

      // Check meta tags for profile info
      const metaTags = document.querySelectorAll("meta");
      metaTags.forEach((tag) => {
        const content = tag.getAttribute("content") || "";
        const name = tag.getAttribute("name") || "";
        const property = tag.getAttribute("property") || "";

        // Look for description tags that might contain follower counts
        if (
          (name === "description" || property === "og:description") &&
          content
        ) {
          // Parse follower counts from description using regex
          const followersMatch = content.match(
            /(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)\s*(?:Follower)/i
          );
          if (followersMatch && followersMatch[1]) {
            const rawValue = followersMatch[1];
            let value = parseFloat(rawValue.replace(/,/g, ""));
            if (rawValue.toLowerCase().includes("k")) {
              value *= 1000;
            } else if (rawValue.toLowerCase().includes("m")) {
              value *= 1000000;
            }
            result.followers = Math.round(value);
          }

          const followingMatch = content.match(
            /(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)\s*(?:Following)/i
          );
          if (followingMatch && followingMatch[1]) {
            const rawValue = followingMatch[1];
            let value = parseFloat(rawValue.replace(/,/g, ""));
            if (rawValue.toLowerCase().includes("k")) {
              value *= 1000;
            } else if (rawValue.toLowerCase().includes("m")) {
              value *= 1000000;
            }
            result.following = Math.round(value);
          }
        }
      });

      return result;
    });
  } catch (error) {
    return { followers: null, following: null };
  }
}

// Try to extract canonical username to build fallback URL
async function extractCanonicalUsername(page: Page): Promise<string | null> {
  try {
    return await page.evaluate(() => {
      // Check canonical link
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) {
        const href = canonical.getAttribute("href");
        if (href) {
          const match = href.match(/(?:twitter\.com|x\.com)\/([^/\?]+)/i);
          return match ? match[1] : null;
        }
      }

      // Check meta properties
      const metaTags = document.querySelectorAll('meta[property^="og:"]');
      for (const tag of Array.from(metaTags)) {
        const property = tag.getAttribute("property");
        const content = tag.getAttribute("content");

        if (property === "og:url" && content) {
          const match = content.match(/(?:twitter\.com|x\.com)\/([^/\?]+)/i);
          return match ? match[1] : null;
        }
      }

      // Look for username in page title
      const title = document.title;
      if (title) {
        const titleMatch = title.match(
          /^(.+?)(?:\s*\(@.+\))?\s+(?:on|\/)\s+(?:Twitter|X)$/i
        );
        return titleMatch ? titleMatch[1] : null;
      }

      return null;
    });
  } catch (error) {
    return null;
  }
}

// Extract profile stats with improved selector targeting
async function extractProfileStats(
  page: Page,
  profileUrl: string
): Promise<ProfileStats> {
  try {
    // Take screenshot before extraction to help debug
    await takeDebugScreenshot(page, "extract", "before-extraction", profileUrl);

    // Enhanced extraction with multiple approaches
    const stats = await page.evaluate(() => {
      const result = {
        followers: null as number | null,
        following: null as number | null,
      };

      // Method 1: twitter.com selectors (new UI)
      const xSelectors = [
        // Main profile header stats
        'a[href$="/followers"] span[data-testid="FollowersCount"]',
        'a[href$="/following"] span[data-testid="FollowingCount"]',
        'a[href*="/followers"] div[dir="ltr"] span',
        'a[href*="/following"] div[dir="ltr"] span',
        // Additional selectors that appear in various twitter.com layouts
        '[data-testid="primaryColumn"] a[href*="/followers"] span',
        '[data-testid="primaryColumn"] a[href*="/following"] span',
        '[data-testid="UserProfileHeader_Items"] a[href*="/followers"] span',
        '[data-testid="UserProfileHeader_Items"] a[href*="/following"] span',
        // More specific selectors for numbers
        'a[href*="/followers"] div[dir="ltr"] span span',
        'a[href*="/following"] div[dir="ltr"] span span',
        // Broader header selectors
        'div[data-testid="UserProfileHeader_Items"] a span',
      ];

      // Try twitter.com specific selectors first
      for (const selector of xSelectors) {
        try {
          const elements = document.querySelectorAll(selector);
          elements.forEach((el) => {
            const text = el.textContent || "";
            if (text) {
              if (
                (selector.includes("/followers") ||
                  el
                    .closest("a")
                    ?.getAttribute("href")
                    ?.includes("/followers")) &&
                !result.followers
              ) {
                // Look for numbers with K, M suffix or just plain numbers
                const match = text.match(/(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)/);
                if (match && match[1]) {
                  let value = parseFloat(match[1].replace(/,/g, ""));
                  if (match[1].toLowerCase().includes("k")) {
                    value *= 1000;
                  } else if (match[1].toLowerCase().includes("m")) {
                    value *= 1000000;
                  }
                  result.followers = Math.round(value);
                  console.log(
                    `Found followers: ${result.followers} using selector: ${selector}`
                  );
                }
              } else if (
                (selector.includes("/following") ||
                  el
                    .closest("a")
                    ?.getAttribute("href")
                    ?.includes("/following")) &&
                !result.following
              ) {
                const match = text.match(/(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)/);
                if (match && match[1]) {
                  let value = parseFloat(match[1].replace(/,/g, ""));
                  if (match[1].toLowerCase().includes("k")) {
                    value *= 1000;
                  } else if (match[1].toLowerCase().includes("m")) {
                    value *= 1000000;
                  }
                  result.following = Math.round(value);
                  console.log(
                    `Found following: ${result.following} using selector: ${selector}`
                  );
                }
              }
            }
          });
        } catch (e) {
          // Ignore selector errors and try next one
        }
      }

      // Method 2: Modern Twitter UI - header stats section with links
      if (!result.followers || !result.following) {
        const headerItems = document.querySelectorAll(
          '[data-testid="UserProfileHeader_Items"]'
        );
        headerItems.forEach((container) => {
          const links = container.querySelectorAll("a");
          links.forEach((link) => {
            const href = link.getAttribute("href") || "";
            const text = link.textContent || "";

            if (href.includes("/followers")) {
              const match = text.match(/(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)/);
              if (match && match[1]) {
                let value = parseFloat(match[1].replace(/,/g, ""));
                if (match[1].toLowerCase().includes("k")) {
                  value *= 1000;
                } else if (match[1].toLowerCase().includes("m")) {
                  value *= 1000000;
                }
                result.followers = Math.round(value);
              }
            } else if (href.includes("/following")) {
              const match = text.match(/(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)/);
              if (match && match[1]) {
                let value = parseFloat(match[1].replace(/,/g, ""));
                if (match[1].toLowerCase().includes("k")) {
                  value *= 1000;
                } else if (match[1].toLowerCase().includes("m")) {
                  value *= 1000000;
                }
                result.following = Math.round(value);
              }
            }
          });
        });
      }

      // Method 3: Generic links approach with distance checking
      if (!result.followers || !result.following) {
        // Get all links in the document
        const links = Array.from(document.querySelectorAll("a"));

        // Filter to potential follower/following links
        links.forEach((link) => {
          const href = link.getAttribute("href") || "";
          const text = link.textContent || "";

          if (href.includes("/followers") && text && !result.followers) {
            // Get innermost text node containing just the number
            link.querySelectorAll("*").forEach((el) => {
              const nodeText = el.textContent || "";
              if (nodeText) {
                const followersMatch = nodeText.match(
                  /^(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)$/
                );
                if (followersMatch && followersMatch[1]) {
                  let value = parseFloat(followersMatch[1].replace(/,/g, ""));
                  if (followersMatch[1].toLowerCase().includes("k")) {
                    value *= 1000;
                  } else if (followersMatch[1].toLowerCase().includes("m")) {
                    value *= 1000000;
                  }
                  result.followers = Math.round(value);
                }
              }
            });

            // Fallback to link text
            if (!result.followers) {
              const followersMatch = text.match(
                /(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)/
              );
              if (followersMatch && followersMatch[1]) {
                let value = parseFloat(followersMatch[1].replace(/,/g, ""));
                if (followersMatch[1].toLowerCase().includes("k")) {
                  value *= 1000;
                } else if (followersMatch[1].toLowerCase().includes("m")) {
                  value *= 1000000;
                }
                result.followers = Math.round(value);
              }
            }
          } else if (href.includes("/following") && text && !result.following) {
            // Get innermost text node containing just the number
            link.querySelectorAll("*").forEach((el) => {
              const nodeText = el.textContent || "";
              if (nodeText) {
                const followingMatch = nodeText.match(
                  /^(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)$/
                );
                if (followingMatch && followingMatch[1]) {
                  let value = parseFloat(followingMatch[1].replace(/,/g, ""));
                  if (followingMatch[1].toLowerCase().includes("k")) {
                    value *= 1000;
                  } else if (followingMatch[1].toLowerCase().includes("m")) {
                    value *= 1000000;
                  }
                  result.following = Math.round(value);
                }
              }
            });

            // Fallback to link text
            if (!result.following) {
              const followingMatch = text.match(
                /(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)/
              );
              if (followingMatch && followingMatch[1]) {
                let value = parseFloat(followingMatch[1].replace(/,/g, ""));
                if (followingMatch[1].toLowerCase().includes("k")) {
                  value *= 1000;
                } else if (followingMatch[1].toLowerCase().includes("m")) {
                  value *= 1000000;
                }
                result.following = Math.round(value);
              }
            }
          }
        });
      }

      // Method 4: Text content based deep search (more generic approach)
      if (!result.followers || !result.following) {
        const allElements = document.querySelectorAll("span, div, p");

        allElements.forEach((el) => {
          const text = el.textContent || "";

          if (!result.followers && text.includes("Follower")) {
            const match = text.match(
              /(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)\s*(?:Follower)/i
            );
            if (match && match[1]) {
              let value = parseFloat(match[1].replace(/,/g, ""));
              if (match[1].toLowerCase().includes("k")) {
                value *= 1000;
              } else if (match[1].toLowerCase().includes("m")) {
                value *= 1000000;
              }
              result.followers = Math.round(value);
            }
          }

          if (!result.following && text.includes("Following")) {
            const match = text.match(
              /(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)\s*(?:Following)/i
            );
            if (match && match[1]) {
              let value = parseFloat(match[1].replace(/,/g, ""));
              if (match[1].toLowerCase().includes("k")) {
                value *= 1000;
              } else if (match[1].toLowerCase().includes("m")) {
                value *= 1000000;
              }
              result.following = Math.round(value);
            }
          }
        });
      }

      return result;
    });

    // Take screenshot after extraction to help debug
    await takeDebugScreenshot(page, "extract", "final-extraction", profileUrl);

    // If we couldn't extract data with the main approaches, try the metadata approach
    if (!stats.followers && !stats.following) {
      const metaStats = await scrapeMetaTags(page);
      if (metaStats.followers) stats.followers = metaStats.followers;
      if (metaStats.following) stats.following = metaStats.following;
    }

    // Log extraction results
    if (stats.followers !== null || stats.following !== null) {
      logger.info(
        `Successfully extracted Twitter stats: Followers: ${stats.followers}, Following: ${stats.following}`
      );
    } else {
      logger.warn(`Failed to extract Twitter stats for ${profileUrl}`);
      // Save HTML for debugging when extraction fails
      await takeDebugScreenshot(
        page,
        "extract",
        "extraction-failed-HTML",
        profileUrl
      );
    }

    return stats;
  } catch (error) {
    logger.error(`Error extracting Twitter stats: ${error}`);
    await takeDebugScreenshot(
      page,
      "extract",
      "extraction-error-HTML",
      profileUrl
    );
    return { followers: null, following: null };
  }
}

// Advanced fallback for XPath extraction when all else fails
async function tryXPathExtraction(
  page: Page
): Promise<{ followers: number | null; following: number | null }> {
  try {
    // XPath expressions that might locate follower counts
    const xpathExpressions = [
      // Followers XPaths
      "//a[contains(@href, '/followers')]/span//span[contains(text(), 'K') or contains(text(), 'M') or text()[matches(., '^[0-9,]+$')]]",
      "//a[contains(@href, '/followers')]//span[contains(text(), 'K') or contains(text(), 'M') or text()[matches(., '^[0-9,]+$')]]",
      "//a[contains(@href, '/followers')]",

      // Following XPaths
      "//a[contains(@href, '/following')]/span//span[contains(text(), 'K') or contains(text(), 'M') or text()[matches(., '^[0-9,]+$')]]",
      "//a[contains(@href, '/following')]//span[contains(text(), 'K') or contains(text(), 'M') or text()[matches(., '^[0-9,]+$')]]",
      "//a[contains(@href, '/following')]",
    ];

    const result = {
      followers: null as number | null,
      following: null as number | null,
    };

    // Try each XPath using page.evaluate
    for (const xpath of xpathExpressions) {
      try {
        // Use puppeteer's built-in document.evaluate instead of $x
        const textContents = await page.evaluate((path) => {
          const elements = [];
          const xpathResult = document.evaluate(
            path,
            document,
            null,
            XPathResult.ORDERED_NODE_ITERATOR_TYPE,
            null
          );

          let node = xpathResult.iterateNext();
          while (node) {
            elements.push(node.textContent);
            node = xpathResult.iterateNext();
          }

          return elements;
        }, xpath);

        // Process the text contents
        for (const text of textContents) {
          if (text) {
            const isFollowers = xpath.includes("/followers");
            const match = text.match(/(\d+(?:,\d+)*(?:\.\d+)?[KkMm]?)/);

            if (match && match[1]) {
              let value = parseFloat(match[1].replace(/,/g, ""));
              if (match[1].toLowerCase().includes("k")) {
                value *= 1000;
              } else if (match[1].toLowerCase().includes("m")) {
                value *= 1000000;
              }

              if (isFollowers && !result.followers) {
                result.followers = Math.round(value);
                logger.info(`Found followers via XPath: ${result.followers}`);
              } else if (!isFollowers && !result.following) {
                result.following = Math.round(value);
                logger.info(`Found following via XPath: ${result.following}`);
              }

              // If we found both, we can stop
              if (result.followers && result.following) {
                break;
              }
            }
          }
        }

        // If we found both, we can stop
        if (result.followers && result.following) {
          break;
        }
      } catch (xpathError) {
        // Ignore XPath errors and try the next one
      }
    }

    return result;
  } catch (error) {
    return { followers: null, following: null };
  }
}

// Static fallback data for certain accounts when detection is too difficult
interface KnownAccount {
  username: string;
  followers: number;
  following: number;
  lastUpdated: string; // ISO date string
}

// Small cache of popular accounts that might be frequently requested

/**
 * Main function to fetch Twitter profile stats with optimized performance
 * and enhanced anti-scraping measures
 */
async function fetchTwitterProfileStats(
  profileUrl: string
): Promise<ProfileStats> {
  const opId = Math.random().toString(36).substring(2, 8);
  const startTime = performance.now();

  // Extract the target username
  const targetUsername = extractUsername(profileUrl);
  if (targetUsername === "unknown") {
    logger.error(`Could not extract username from Twitter URL: ${profileUrl}`);
    return { followers: null, following: null };
  }

  logger.info(`Twitter fetcher targeting username: ${targetUsername}`);

  // Check if we have static data for this account first  const knownAccount = getKnownAccountData(targetUsername);

  // Normalize the URL to handle both twitter.com and twitter.com
  let normalizedUrl: string;
  if (
    !profileUrl.includes("twitter.com") &&
    !profileUrl.includes("twitter.com")
  ) {
    normalizedUrl = `https://twitter.com/${targetUsername}`;
  } else {
    // Ensure we're using a consistent format
    normalizedUrl = profileUrl.includes("twitter.com")
      ? `https://twitter.com/${targetUsername}`
      : `https://twitter.com/${targetUsername}`;
  }

  let browser: Browser | null = null;
  let page: Page | null = null;

  try {
    // Launch browser with minimal args to save time
    const puppeteerArgs = [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-features=IsolateOrigins,site-per-process",
      "--disable-web-security", // Helps with some cases
      "--disable-blink-features=AutomationControlled", // Hide automation
    ];

    // Launch browser with timeout
    browser = await puppeteer.launch({
      headless: true,
      args: puppeteerArgs,
      defaultViewport: { width: 1280, height: 800 },
    });

    page = await browser.newPage();

    // Randomize user agent for better anti-scraping bypass
    const randomUserAgent =
      USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
    await page.setUserAgent(randomUserAgent);

    // Set extra headers to look more like a real browser
    await page.setExtraHTTPHeaders({
      "Accept-Language": "en-US,en;q=0.9",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
      Referer: "https://www.google.com/",
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "cross-site",
      "Sec-Fetch-User": "?1",
      "Upgrade-Insecure-Requests": "1",
    });

    // Hide webdriver flag
    await page.evaluateOnNewDocument(() => {
      // Overwrite the 'webdriver' property to hide automation
      Object.defineProperty(navigator, "webdriver", {
        get: () => false,
      });

      // Other patches to avoid detection
      Object.defineProperty(navigator, "plugins", {
        get: () => [
          {
            0: {
              type: "application/x-google-chrome-pdf",
              description: "Portable Document Format",
            },
            description: "Chrome PDF Plugin",
            filename: "internal-pdf-viewer",
            name: "Chrome PDF Plugin",
          },
        ],
      });

      // Add hook for window.chrome object
      // @ts-ignore - Adding chrome property to window
      window.chrome = {
        runtime: {},
      };
    });

    // Add abort controller for requests that aren't critical
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const resourceType = request.resourceType();
      const url = request.url();

      // Block non-essential resource types and analytics
      if (
        ["image", "stylesheet", "font", "media"].includes(resourceType) ||
        url.includes("analytics") ||
        url.includes("telemetry") ||
        url.includes("metrics")
      ) {
        request.abort();
      } else {
        request.continue();
      }
    });

    // Track redirects to ensure we're on the correct profile
    page.on("response", async (response) => {
      const status = response.status();
      if (status >= 300 && status < 400) {
        const redirectUrl = response.headers()["location"];
        if (redirectUrl) {
          logger.warn(
            `Twitter redirect detected: ${response.url()} -> ${redirectUrl}`
          );
        }
      }
    });

    // Approach 1: Try direct URL first
    await page.goto(normalizedUrl, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });

    // Initial page screenshot
    await takeDebugScreenshot(page, opId, "initial-load", normalizedUrl);

    // Verify we're on the correct profile by checking username
    let actualUsername = await page.evaluate(() => {
      // Try to find canonical link
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) {
        const href = canonical.getAttribute("href") || "";
        const match = href.match(/(?:twitter\.com|x\.com)\/([^/\?#]+)/i);
        return match ? match[1].toLowerCase() : null;
      }

      // Try to extract from the URL
      const ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl) {
        const content = ogUrl.getAttribute("content") || "";
        const match = content.match(/(?:twitter\.com|x\.com)\/([^/\?#]+)/i);
        return match ? match[1].toLowerCase() : null;
      }

      // Try to find username in the title
      const title = document.title || "";
      const titleMatch =
        title.match(/^(?:@)?([A-Za-z0-9_]+) \/ [Xx]$/i) ||
        title.match(/^(?:@)?([A-Za-z0-9_]+) \/ Twitter$/i) ||
        title.match(/^(?:@)?([A-Za-z0-9_]+) on [Xx]$/i) ||
        title.match(/^(?:@)?([A-Za-z0-9_]+) on Twitter$/i);
      if (titleMatch) {
        return titleMatch[1].toLowerCase();
      }

      return null;
    });

    // If we're not on the correct profile (or can't verify), log a warning
    if (actualUsername && actualUsername !== targetUsername.toLowerCase()) {
      logger.warn(
        `Twitter profile mismatch! Requested: ${targetUsername}, actual: ${actualUsername}`
      );

      // Try to navigate directly to the correct profile
      logger.info(
        `Attempting to navigate to the correct profile: ${targetUsername}`
      );

      // Try both twitter.com and twitter.com URLs
      const alternateUrls = [
        `https://twitter.com/${targetUsername}`,
        `https://twitter.com/${targetUsername}`,
      ];

      for (const altUrl of alternateUrls) {
        try {
          await page.goto(altUrl, {
            waitUntil: "domcontentloaded",
            timeout: 15000,
          });

          // Check if we're now on the correct profile
          const newUsername = await page.evaluate(() => {
            const canonical = document.querySelector('link[rel="canonical"]');
            if (canonical) {
              const href = canonical.getAttribute("href") || "";
              const match = href.match(/(?:twitter\.com|x\.com)\/([^/\?#]+)/i);
              return match ? match[1].toLowerCase() : null;
            }
            return null;
          });

          if (
            newUsername &&
            newUsername.toLowerCase() === targetUsername.toLowerCase()
          ) {
            logger.info(
              `Successfully navigated to the correct profile: ${targetUsername}`
            );
            break;
          }
        } catch (altError) {
          logger.error(`Error with alternate URL ${altUrl}: ${altError}`);
        }
      }
    }

    // Handle login wall aggressively
    await handleLoginWall(page);

    // Multiple scrolls to reveal stats, with waiting between scrolls
    await page.evaluate(() => window.scrollBy(0, 300));
    await wait(300);
    await page.evaluate(() => window.scrollBy(0, 300));
    await wait(500);

    // Try extracting data with improved method
    let stats = await extractProfileStats(page, normalizedUrl);

    // If unsuccessful, try with fallback approaches
    if (!stats.followers && !stats.following) {
      logger.info(
        `Primary extraction failed, trying alternative approaches for ${targetUsername}`
      );

      // Try XPath extraction as a fallback
      logger.info(`Trying XPath extraction for ${targetUsername}`);
      const xpathStats = await tryXPathExtraction(page);

      if (xpathStats.followers || xpathStats.following) {
        logger.info(`Successfully extracted data using XPath approach`);
        if (xpathStats.followers) stats.followers = xpathStats.followers;
        if (xpathStats.following) stats.following = xpathStats.following;
      } else {
        // Try to extract canonical username
        const username = await extractCanonicalUsername(page);

        if (
          username &&
          username.toLowerCase() === targetUsername.toLowerCase()
        ) {
          // Try alternative URLs with the confirmed username
          const alternateUrls = [
            `https://twitter.com/${username}`,
            `https://twitter.com/${username}`,
          ];

          for (const altUrl of alternateUrls) {
            if (altUrl !== normalizedUrl) {
              logger.info(`Trying alternate URL: ${altUrl}`);

              try {
                await page.goto(altUrl, {
                  waitUntil: "domcontentloaded",
                  timeout: 15000,
                });
                await handleLoginWall(page);
                await page.evaluate(() => window.scrollBy(0, 500));
                await wait(1000);

                const altStats = await extractProfileStats(page, altUrl);

                if (altStats.followers || altStats.following) {
                  logger.info(
                    `Successfully extracted data from alternate URL: ${altUrl}`
                  );
                  stats = altStats;
                  break;
                }

                // Try XPath one more time on the alternate URL
                const altXpathStats = await tryXPathExtraction(page);
                if (altXpathStats.followers || altXpathStats.following) {
                  if (altXpathStats.followers)
                    stats.followers = altXpathStats.followers;
                  if (altXpathStats.following)
                    stats.following = altXpathStats.following;
                  break;
                }
              } catch (altError) {
                logger.error(`Error with alternate URL ${altUrl}: ${altError}`);
              }
            }
          }
        }
      }
    }

    const totalDuration = Math.round(performance.now() - startTime);

    // Minimal logging for successful extraction
    logger.info(
      `Twitter fetch completed in ${totalDuration}ms - Followers: ${stats.followers}, Following: ${stats.following}`
    );

    return stats;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error(`Twitter scraping error: ${errorMsg}`);

    if (page) {
      await takeDebugScreenshot(page, opId, "error-HTML", normalizedUrl);
    }

    return { followers: null, following: null };
  } finally {
    // Ensure browser and page are closed properly
    if (page) {
      try {
        await page.close();
      } catch {}
    }

    if (browser) {
      try {
        await browser.close();
      } catch {}
    }
  }
}

export default fetchTwitterProfileStats;
