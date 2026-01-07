import axios from "axios";
import * as cheerio from "cheerio";
import { logger } from "../../config/logger";
import { performance } from "perf_hooks";
import puppeteer, { Page } from "puppeteer";
import * as fs from "fs";
import * as path from "path";
import {
  ensureScreenshotPath,
  createScreenshotPath,
} from "../../utils/screenshot";

// Check if we're in development mode (not production)
const IS_DEVELOPMENT = process.env.NODE_ENV !== "production";

// Helper functions
const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));
const getRandomNumber = (min: number, max: number): number =>
  Math.floor(Math.random() * (max - min + 1)) + min;
const randomWait = async (min: number, max: number): Promise<void> =>
  await wait(getRandomNumber(min, max));

// Ensure debug screenshots folder exists
function ensureDebugDir(): string {
  // Skip in production mode
  if (!IS_DEVELOPMENT) {
    return process.cwd();
  }

  try {
    // Use the same organized screenshot structure as socialsFetcher
    const debugDir =
      "/Users/lucidrohit/Desktop/root/interns/NKScrapeMaster/screenshots";
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    return debugDir;
  } catch (error) {
    logger.warn("Could not create debug screenshots directory", { error });
    return process.cwd();
  }
}

// Create platform-specific screenshot directory for Instagram
function createInstagramScreenshotDir(
  baseDir: string,
  profileName: string
): string {
  const timestamp = new Date().toISOString().split("T")[0]; // YYYY-MM-DD format
  const sanitizedProfile = profileName
    .replace(/[^a-zA-Z0-9]/g, "_")
    .substring(0, 30);

  const platformDir = path.join(
    baseDir,
    `${timestamp}_${sanitizedProfile}`,
    "instagram"
  );

  try {
    fs.mkdirSync(platformDir, { recursive: true });
    logger.info(`Created Instagram directory: ${platformDir}`);
    return platformDir;
  } catch (error) {
    logger.error(
      `Failed to create Instagram directory ${platformDir}: ${error}`
    );
    return baseDir; // Fallback to base directory
  }
}

// Global step counter for screenshot sequencing
let instagramScreenshotStep = 1;

// Function to take a screenshot for debugging with organized structure
async function takeDebugScreenshot(
  page: Page,
  opId: string,
  label: string,
  url: string = ""
): Promise<string | null> {
  // Skip in production mode
  if (!IS_DEVELOPMENT) {
    return null;
  }

  try {
    // Extract profile name from URL for better organization
    let profileName = "unknown";
    try {
      const urlObj = new URL(url);
      const pathSegments = urlObj.pathname.split("/").filter(Boolean);
      if (pathSegments.length > 0) {
        profileName = pathSegments[0];
      }
    } catch (e) {
      // If URL parsing fails, use unknown
    }

    const baseDir = ensureDebugDir();
    const platformDir = createInstagramScreenshotDir(baseDir, profileName);

    // Create organized filename with step number
    const paddedStep = instagramScreenshotStep.toString().padStart(2, "0");
    const filename = `${paddedStep}_${label}.png`;
    const screenshotPathStr = path.join(platformDir, filename);

    // 👇 Narrow to Puppeteer's expected template-literal type
    const screenshotPath = screenshotPathStr as `${string}.png`;

    await page.screenshot({ path: screenshotPath, fullPage: true });
    logger.info(`📷 [${opId}] Saved ${label} screenshot to ${screenshotPath}`);

    // Increment step counter
    instagramScreenshotStep++;

    return screenshotPath;
  } catch (screenshotError) {
    logger.warn(
      `⚠️ [${opId}] Failed to save ${label} screenshot: ${String(
        screenshotError
      )}`
    );
    return null;
  }
}

// Simulate human-like mouse movements
async function simulateHumanMovement(page: Page): Promise<void> {
  try {
    // Get viewport dimensions
    const dimensions = await page.evaluate(() => {
      return {
        width: window.innerWidth,
        height: window.innerHeight,
      };
    });

    // Number of movements to make
    const numMovements = getRandomNumber(2, 4);

    for (let i = 0; i < numMovements; i++) {
      // Random position within viewport
      const x = getRandomNumber(10, dimensions.width - 10);
      const y = getRandomNumber(10, dimensions.height - 10);

      // Move mouse with realistic speed
      await page.mouse.move(x, y, { steps: getRandomNumber(3, 8) });

      // Random pause between movements
      await randomWait(100, 300);
    }
  } catch (error) {
    // Non-critical error, just continue
  }
}

// Comprehensive popup handling for Instagram
async function handleInstagramPopups(
  page: Page,
  opId: string
): Promise<boolean> {
  let popupHandled = false;

  try {
    // Wait for any popup to appear
    await wait(1000);

    // Take screenshot before handling popups
    await takeDebugScreenshot(page, opId, "before-popup-handling", page.url());

    // Click on various popup close buttons - comprehensive list targeting all types of popups
    const popupSelectors = [
      // General popup close buttons
      'button[tabindex="0"][class*="dismiss"]',
      'div[role="dialog"] button',
      'div[role="presentation"] button',
      '[aria-label="Close"]',
      "button.aOOlW",
      "button.HoLwm",

      // Cookie consent popups
      'button[type="submit"]',
      'button[tabindex="0"]',

      // Login popups - "Not Now" buttons
      'button:has-text("Not Now")',
      'button:has-text("Not now")',
      'button:has-text("Cancel")',
      'button:has-text("Skip")',
      "button._a9--",
      'button[tabindex="0"]:has-text("Not Now")',
      '[data-visualcompletion="ignore-dynamic"] button',

      // App install prompts
      'a[href="#"][role="button"]',
      'a[role="button"]:has-text("Not Now")',

      // Age verification and other barriers
      'button[type="button"]',
      "button.baseButton",

      // New floating banners from latest Instagram UI
      '[data-testid="login-modal-dismiss"]',
      '[data-testid="banner-close-button"]',
      '[data-testid="ig-cookie-banner-ok-button"]',
      "button._ab46",
    ];

    // Check for login wall and try multiple approaches
    const hasLoginWall = await page.evaluate(() => {
      return (
        document.body.innerText.includes("Log in") ||
        document.body.innerText.includes("Sign up") ||
        document.body.innerText.includes("Instagram") ||
        !!document.querySelector('form[id*="loginForm"]') ||
        !!document.querySelector('button[type="submit"]')
      );
    });

    if (hasLoginWall) {
      logger.info(
        `⚠️ [${opId}] Detected Instagram login wall, attempting to bypass...`
      );

      // Try clicking "Not Now" if available
      try {
        const notNowSelectors = [
          'button[tabindex="0"]:has-text("Not Now")',
          'button:has-text("Not Now")',
          "button._a9--",
          "button.HoLwm",
        ];

        for (const selector of notNowSelectors) {
          const hasButton = await page.evaluate((sel) => {
            const elements = document.querySelectorAll(sel);
            return elements.length > 0;
          }, selector);

          if (hasButton) {
            await page.click(selector);
            logger.info(
              `✅ [${opId}] Clicked "Not Now" button with selector: ${selector}`
            );
            popupHandled = true;
            await wait(800);
            break;
          }
        }
      } catch (e) {
        // Continue to other methods if clicking fails
      }

      // If clicking didn't work, try to use DOM manipulation
      if (!popupHandled) {
        try {
          await page.evaluate(() => {
            // Remove login modal overlays
            document
              .querySelectorAll('div[role="presentation"]')
              .forEach((el) => el.remove());
            document
              .querySelectorAll('div[role="dialog"]')
              .forEach((el) => el.remove());

            // Remove fixed positioned elements that might be login barriers
            document
              .querySelectorAll('div[style*="position: fixed"]')
              .forEach((el) => el.remove());

            // Force body scrollable
            document.body.style.overflow = "visible";
            document.documentElement.style.overflow = "visible";

            // Add custom CSS to hide popups
            const style = document.createElement("style");
            style.textContent = `
              div[role="presentation"],
              div[role="dialog"],
              div[style*="position: fixed"],
              div[style*="z-index: 999"],
              div._abn0,
              div._acn7,
              .RnEpo,
              ._acb9 {
                display: none !important;
                visibility: hidden !important;
                opacity: 0 !important;
              }

              html, body {
                overflow: visible !important;
                height: auto !important;
              }
            `;
            document.head.appendChild(style);
          });

          logger.info(
            `✅ [${opId}] Applied DOM manipulation to bypass login wall`
          );
          popupHandled = true;
          await wait(500);
        } catch (domError) {
          logger.warn(
            `⚠️ [${opId}] DOM manipulation failed: ${String(domError)}`
          );
        }
      }
    }

    // Check and click on each popup selector
    for (const selector of popupSelectors) {
      try {
        // Check if the selector exists and is visible
        const isVisible = await page.evaluate((sel) => {
          const elements = document.querySelectorAll(sel);
          for (const element of Array.from(elements)) {
            const style = window.getComputedStyle(element);
            const isVisible =
              style.display !== "none" &&
              style.visibility !== "hidden" &&
              style.opacity !== "0" &&
              element.getBoundingClientRect().height > 0;

            if (isVisible) {
              return true;
            }
          }
          return false;
        }, selector);

        if (isVisible) {
          await randomWait(500, 1500); // Human-like delay before clicking
          await page.click(selector);
          logger.info(`✅ [${opId}] Closed popup with selector: ${selector}`);
          popupHandled = true;

          // Wait for popup animation to complete
          await randomWait(1000, 2000);

          // Take a screenshot after clicking
          await takeDebugScreenshot(
            page,
            opId,
            `after-clicking-${selector.replace(/[^a-zA-Z0-9]/g, "-")}`,
            page.url()
          );

          // Simulate some human mouse movement after popup handling
          await simulateHumanMovement(page);
          await wait(1000);
        }
      } catch (clickError) {
        // Continue to the next selector if clicking fails
        continue;
      }
    }

    // Handle cookie banners specifically
    try {
      const hasCookieBanner = await page.evaluate(() => {
        return (
          document.body.innerText.includes("Cookies") ||
          document.body.innerText.includes("cookie") ||
          document.body.innerText.includes(
            "Allow essential and optional cookies"
          )
        );
      });

      if (hasCookieBanner) {
        const cookieAcceptSelectors = [
          'button[text="Accept All"]',
          'button:has-text("Accept")',
          'button:has-text("Allow")',
          'button:has-text("OK")',
          '[data-testid="ig-cookie-banner-ok-button"]',
        ];

        for (const selector of cookieAcceptSelectors) {
          try {
            const hasCookieButton = await page.evaluate((sel) => {
              return !!document.querySelector(sel);
            }, selector);

            if (hasCookieButton) {
              await page.click(selector);
              logger.info(
                `✅ [${opId}] Clicked cookie acceptance button: ${selector}`
              );
              popupHandled = true;
              await wait(1500);
              break;
            }
          } catch (e) {
            // Continue to next selector
          }
        }
      }
    } catch (cookieError) {
      // Continue if cookie handling fails
    }

    // Take screenshot after handling all popups
    if (popupHandled) {
      await takeDebugScreenshot(page, opId, "after-popup-handling", page.url());
    }

    return popupHandled;
  } catch (e) {
    logger.debug(
      `⚠️ [${opId}] Error handling popups: ${e instanceof Error ? e.message : String(e)
      }`
    );
    return popupHandled;
  }
}

// Enhanced content loading through scrolling
async function ensureContentLoaded(page: Page, opId: string): Promise<void> {
  try {
    // Take screenshot before scrolling
    await takeDebugScreenshot(page, opId, "before-scrolling", page.url());

    // Scroll in multiple steps with natural pauses
    await page.evaluate(() => {
      return new Promise<void>((resolve) => {
        let totalScrolls = 0;
        const maxScrolls = 5;

        const scrollDown = () => {
          if (totalScrolls < maxScrolls) {
            window.scrollBy(0, window.innerHeight / 2);
            totalScrolls++;
            setTimeout(scrollDown, 300 + Math.random() * 200);
          } else {
            resolve();
          }
        };

        scrollDown();
      });
    });

    // Wait for content to load
    await wait(2000);

    // Take screenshot after scrolling
    await takeDebugScreenshot(page, opId, "after-scrolling", page.url());
  } catch (scrollError) {
    logger.warn(`⚠️ [${opId}] Error during scrolling: ${String(scrollError)}`);
  }
}

async function fetchInstagramData(url: string): Promise<{
  followers: number | null;
  following: number | null;
  posts: number | null;
}> {
  const opId = Math.random().toString(36).substring(2, 8); // Generate operation ID
  const startTime = performance.now();
  logger.info(`🚀 [${opId}] Instagram fetcher starting for ${url}`);

  // Set up puppeteer arguments
  const puppeteerArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-web-security",
    "--disable-features=IsolateOrigins,site-per-process",
    "--disable-dev-shm-usage",
    "--disable-blink-features=AutomationControlled",
  ];

  // Use puppeteer for more reliable extraction
  const browser = await puppeteer.launch({
    headless: true,
    args: puppeteerArgs,
  });

  try {
    const page = await browser.newPage();
    logger.info(`✅ [${opId}] Browser launched and page created`);

    // Set a realistic user agent
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36"
    );

    // Set extra HTTP headers to mimic a regular browser
    await page.setExtraHTTPHeaders({
      "Accept-Language": "en-US,en;q=0.9",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
      Connection: "keep-alive",
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "none",
      "Sec-Fetch-User": "?1",
    });

    // Set cookies to bypass some restrictions
    await page.setCookie(
      {
        name: "ig_did",
        value: `${Date.now()}-${Math.random().toString(36).substring(2)}`,
        domain: ".instagram.com",
        path: "/",
      },
      {
        name: "mid",
        value: `${Date.now()}-${Math.random().toString(36).substring(2)}`,
        domain: ".instagram.com",
        path: "/",
      }
    );

    // Override permissions for better emulation
    const context = browser.defaultBrowserContext();
    await context.overridePermissions("https://www.instagram.com", [
      "notifications",
    ]);

    // Navigate to the page
    logger.info(`🌐 [${opId}] Making request to Instagram URL: ${url}`);
    const navigationStartTime = performance.now();

    let navigationSuccess = true;
    await page
      .goto(url, { waitUntil: "domcontentloaded", timeout: 45000 })
      .catch((navigationError) => {
        navigationSuccess = false;
        logger.warn(`⚠️ [${opId}] Navigation issue:`, {
          error:
            navigationError instanceof Error
              ? navigationError.message
              : String(navigationError),
        });
      });

    const navigationDuration = Math.round(
      performance.now() - navigationStartTime
    );
    logger.info(`✅ [${opId}] Received response in ${navigationDuration}ms`);

    // Take screenshot after initial navigation
    await takeDebugScreenshot(page, opId, "initial-load", url);

    // If navigation failed, take a special screenshot
    if (!navigationSuccess) {
      await takeDebugScreenshot(page, opId, "navigation-failed", url);
    }

    // Handle popups with enhanced approach (multiple attempts)
    const popupHandled = await handleInstagramPopups(page, opId);

    // Attempt popup handling again if first attempt didn't find anything
    if (!popupHandled) {
      // Wait a bit and try again
      await wait(3000);
      await handleInstagramPopups(page, opId);
    }

    // Add a more comprehensive scrolling action to ensure all content is loaded
    await ensureContentLoaded(page, opId);

    // Attempt popup handling one more time (sometimes they appear after scrolling)
    await handleInstagramPopups(page, opId);

    // Extract data using the meta tag and visible profile info
    logger.info(`🔍 [${opId}] Extracting profile data`);
    const extractStartTime = performance.now();

    // Take screenshot before extraction
    await takeDebugScreenshot(page, opId, "before-extraction", url);

    const data = await page.evaluate(() => {
      function parseNumber(text: string | null): number | null {
        if (!text) return null;
        const cleanText = text.replace(/,/g, "").toLowerCase().trim();

        let multiplier = 1;
        if (cleanText.includes("k")) multiplier = 1000;
        if (cleanText.includes("m")) multiplier = 1000000;
        if (cleanText.includes("b")) multiplier = 1000000000;

        const number = parseFloat(cleanText.replace(/[kmb]/i, ""));
        return isNaN(number) ? null : Math.round(number * multiplier);
      }

      const result: {
        followers: number | null;
        following: number | null;
        posts: number | null;
      } = {
        followers: null,
        following: null,
        posts: null,
      };

      // Try meta tag first
      const metaContent = document
        .querySelector('meta[name="description"]')
        ?.getAttribute("content");
      if (metaContent) {
        const matches = metaContent.match(/(\d+\.?\d*[KMB]?)/gi);
        if (matches && matches.length >= 3) {
          result.followers = parseNumber(matches[0]);
          result.following = parseNumber(matches[1]);
          result.posts = parseNumber(matches[2]);
        }
      }

      // Try header section - modern UI
      if (!result.followers || !result.following || !result.posts) {
        try {
          // Try to find the stats in the header section
          const headerSection = document.querySelector("header section");
          if (headerSection) {
            const headerText = headerSection.textContent || "";

            // Look for patterns like "1.5M followers" and "500 following"
            const followersMatch = headerText.match(
              /(\d+\.?\d*[KMB]?)\s*followers/i
            );
            const followingMatch = headerText.match(
              /(\d+\.?\d*[KMB]?)\s*following/i
            );
            const postsMatch = headerText.match(/(\d+\.?\d*[KMB]?)\s*posts/i);

            if (followersMatch)
              result.followers = parseNumber(followersMatch[1]);
            if (followingMatch)
              result.following = parseNumber(followingMatch[1]);
            if (postsMatch) result.posts = parseNumber(postsMatch[1]);
          }
        } catch (error) {
          // Continue to next method if this fails
        }
      }

      // If above methods didn't work, try visible elements - comprehensive approach
      if (!result.followers || !result.following || !result.posts) {
        // Find count elements by various selectors
        // Instagram has various UI versions, so we need to try multiple selector patterns
        const statsSelectors = [
          // Standard profile stats
          "ul li span, section ul li span, header section ul li span",
          // Modern UI class-based selectors
          "._ac2a, ._ac2a span, ._aacl, ._aacp",
          // Header links with stats
          "header a span, header div a, header li a",
          // Span elements with specific text
          'span:contains("followers"), span:contains("following"), span:contains("posts")',
        ];

        for (const selector of statsSelectors) {
          try {
            const elements = document.querySelectorAll(selector);

            elements.forEach((element) => {
              const text = element.textContent || "";
              if (text.includes("follower") && !result.followers) {
                const matches = text.match(/(\d+(?:,\d+)*(?:\.\d+)?[KkMmBb]?)/);
                if (matches && matches[1]) {
                  result.followers = parseNumber(matches[1]);
                }
              } else if (text.includes("following") && !result.following) {
                const matches = text.match(/(\d+(?:,\d+)*(?:\.\d+)?[KkMmBb]?)/);
                if (matches && matches[1]) {
                  result.following = parseNumber(matches[1]);
                }
              } else if (text.includes("post") && !result.posts) {
                const matches = text.match(/(\d+(?:,\d+)*(?:\.\d+)?[KkMmBb]?)/);
                if (matches && matches[1]) {
                  result.posts = parseNumber(matches[1]);
                }
              }
            });
          } catch (error) {
            // Continue to next selector if this one fails
          }
        }
      }

      // Deep search through all visible text nodes as a last resort
      if (!result.followers || !result.following || !result.posts) {
        try {
          // Get all text nodes
          const allTextNodes: string[] = [];
          const walk = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
            null
          );

          let node: Node | null;
          while ((node = walk.nextNode())) {
            if (
              node.textContent &&
              node.textContent.trim() &&
              node.parentElement
            ) {
              const style = window.getComputedStyle(node.parentElement);
              if (style.display !== "none" && style.visibility !== "hidden") {
                allTextNodes.push(node.textContent.trim());
              }
            }
          }

          // Search text nodes for patterns
          allTextNodes.forEach((text) => {
            if (text.includes("follower") && !result.followers) {
              const matches = text.match(
                /(\d+(?:,\d+)*(?:\.\d+)?[KkMmBb]?)\s*follower/i
              );
              if (matches && matches[1]) {
                result.followers = parseNumber(matches[1]);
              }
            }

            if (text.includes("following") && !result.following) {
              const matches = text.match(
                /(\d+(?:,\d+)*(?:\.\d+)?[KkMmBb]?)\s*following/i
              );
              if (matches && matches[1]) {
                result.following = parseNumber(matches[1]);
              }
            }

            if (text.includes("post") && !result.posts) {
              const matches = text.match(
                /(\d+(?:,\d+)*(?:\.\d+)?[KkMmBb]?)\s*post/i
              );
              if (matches && matches[1]) {
                result.posts = parseNumber(matches[1]);
              }
            }
          });
        } catch (error) {
          // Ignore errors in deep search
        }
      }

      return result;
    });

    const extractDuration = Math.round(performance.now() - extractStartTime);
    logger.info(`✅ [${opId}] Data extracted in ${extractDuration}ms`);

    // Take screenshot after extraction
    await takeDebugScreenshot(page, opId, "after-extraction", url);

    // Take screenshot if extraction failed - detailed debugging
    if (!data.followers && !data.following && !data.posts) {
      await takeDebugScreenshot(page, opId, "extraction-failed", url);

      // Try one more approach - entire HTML extraction for debugging
      if (IS_DEVELOPMENT) {
        try {
          const html = await page.content();
          const debugDir = ensureDebugDir();
          const timestamp = Date.now();
          fs.writeFileSync(
            path.join(debugDir, `instagram-debug-${timestamp}.html`),
            html
          );
          logger.info(`📄 [${opId}] Saved debug HTML content`);
        } catch (htmlError) {
          // Ignore HTML saving errors
        }
      }
    }

    await browser.close();

    const totalDuration = Math.round(performance.now() - startTime);
    logger.info(
      `✅ [${opId}] Instagram fetch completed in ${totalDuration}ms - Followers: ${data.followers}, Following: ${data.following}, Posts: ${data.posts}`
    );

    return {
      followers: data.followers,
      following: data.following,
      posts: data.posts,
    };
  } catch (error) {
    const totalDuration = Math.round(performance.now() - startTime);
    logger.error(
      `❌ [${opId}] Instagram scraping error after ${totalDuration}ms`,
      {
        url,
        error:
          error instanceof Error
            ? {
              message: error.message,
              name: error.name,
            }
            : String(error),
      }
    );

    try {
      // Try to take an error screenshot if we still have access to the page
      if (browser) {
        const pages = await browser.pages();
        if (pages.length > 0) {
          await takeDebugScreenshot(pages[0], opId, "fatal-error", url);
        }
      }
    } catch (screenshotError) {
      // Ignore any error from taking the screenshot
    }

    return { followers: null, following: null, posts: null };
  } finally {
    // Make sure browser is closed
    if (browser) {
      await browser.close().catch((e) =>
        logger.warn(`⚠️ [${opId}] Error closing browser:`, {
          error: e instanceof Error ? e.message : String(e),
        })
      );
    }
  }
}

export default fetchInstagramData;
