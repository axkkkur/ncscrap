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

// Apply plugins
puppeteer.use(StealthPlugin());
puppeteer.use(AnonymizeUAPlugin());

// List of realistic user agents
const USER_AGENTS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
];

// Check if we're in development mode (not production)
const IS_DEVELOPMENT = process.env.NODE_ENV !== "production";

// Random helper functions
const getRandomItem = <T>(array: T[]): T =>
  array[Math.floor(Math.random() * array.length)];
const getRandomNumber = (min: number, max: number): number =>
  Math.floor(Math.random() * (max - min + 1)) + min;
const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Enhanced parseNumber function that handles Indian number formats (crore, lakh)
function parseNumberWithIndianFormat(text: string | null): number | null {
  if (!text) return null;

  // Clean the text first
  const cleanText = text.replace(/,/g, "").toLowerCase().trim();

  // Handle Indian formats specifically
  if (cleanText.includes("cr") || cleanText.includes("crore")) {
    // 1 crore = 10 million
    const matches = cleanText.match(/(\d+\.?\d*)\s*(?:cr|crore)/i);
    if (matches && matches[1]) {
      return Math.round(parseFloat(matches[1]) * 10000000);
    }
  }

  if (cleanText.includes("lakh") || cleanText.includes("lac")) {
    // 1 lakh = 100,000
    const matches = cleanText.match(/(\d+\.?\d*)\s*(?:lakh|lac)/i);
    if (matches && matches[1]) {
      return Math.round(parseFloat(matches[1]) * 100000);
    }
  }

  // Handle regular formats (western)
  let multiplier = 1;

  if (cleanText.includes("k")) multiplier = 1000;
  if (cleanText.includes("m")) multiplier = 1000000;
  if (cleanText.includes("b")) multiplier = 1000000000;

  // Extract the number part
  const number = parseFloat(cleanText.replace(/[kmb]/i, ""));
  return isNaN(number) ? null : Math.round(number * multiplier);
}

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

// Create platform-specific screenshot directory for Facebook
function createFacebookScreenshotDir(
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
    "facebook"
  );

  try {
    fs.mkdirSync(platformDir, { recursive: true });
    logger.info(`Created Facebook directory: ${platformDir}`);
    return platformDir;
  } catch (error) {
    logger.error(
      `Failed to create Facebook directory ${platformDir}: ${error}`
    );
    return baseDir; // Fallback to base directory
  }
}

// Global step counter for screenshot sequencing
let facebookScreenshotStep = 1;

// Function to take a screenshot for debugging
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
    const platformDir = createFacebookScreenshotDir(baseDir, profileName);
    const paddedStep = facebookScreenshotStep.toString().padStart(2, "0");
    const filename = `${paddedStep}_${label}.png`;
    const screenshotPathStr = path.join(platformDir, filename);

    // 👇 Narrow to Puppeteer's expected template-literal type
    const screenshotPath = screenshotPathStr as `${string}.png`;

    await page.screenshot({ path: screenshotPath, fullPage: true, type: "png" });
    logger.info(`📷 [${opId}] Saved ${label} screenshot to ${screenshotPath}`);

    // Increment step counter
    facebookScreenshotStep++;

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

// Fallback method: Try to extract from mobile site
async function tryMobileSite(
  page: Page,
  url: string,
  opId: string
): Promise<{ likes: number | null; followers: number | null }> {
  try {
    // Convert to mobile URL
    const mobileUrl = url.replace("www.facebook.com", "m.facebook.com");
    logger.info(`🔍 [${opId}] Trying mobile site fallback: ${mobileUrl}`);

    // Go to mobile version
    await page.goto(mobileUrl, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });

    // Only take a mobile site screenshot if we get there - critical point for mobile fallback
    await takeDebugScreenshot(page, opId, "mobile-site", url);

    // Extract data from mobile site
    return await page.evaluate((parseNumberFn) => {
      function parseNumber(text: string | null): number | null {
        if (!text) return null;

        // Handle Indian formats specifically
        const cleanText = text.toLowerCase().trim();

        if (cleanText.includes("cr") || cleanText.includes("crore")) {
          // 1 crore = 10 million
          const matches = cleanText.match(/(\d+\.?\d*)\s*(?:cr|crore)/i);
          if (matches && matches[1]) {
            return Math.round(parseFloat(matches[1]) * 10000000);
          }
        }

        if (cleanText.includes("lakh") || cleanText.includes("lac")) {
          // 1 lakh = 100,000
          const matches = cleanText.match(/(\d+\.?\d*)\s*(?:lakh|lac)/i);
          if (matches && matches[1]) {
            return Math.round(parseFloat(matches[1]) * 100000);
          }
        }

        // Western formats
        const numberText = text.replace(/,/g, "").toLowerCase();
        let multiplier = 1;

        if (numberText.includes("k")) multiplier = 1000;
        if (numberText.includes("m")) multiplier = 1000000;
        if (numberText.includes("b")) multiplier = 1000000000;

        const number = parseFloat(numberText.replace(/[kmb]/i, ""));
        return isNaN(number) ? null : Math.round(number * multiplier);
      }

      const result = {
        likes: null as number | null,
        followers: null as number | null,
      };

      // Mobile selectors are different
      const likeTextElements = document.querySelectorAll(
        '[data-sigil="profile-intro-card-log"] div, #pages_msite_body_contents span'
      );
      for (const el of Array.from(likeTextElements)) {
        const text = el.textContent || "";
        if (text.includes("like") || text.includes("Like")) {
          // Enhanced pattern to capture Indian formats
          const matches = text.match(
            /(\d+[\d,.]*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)\s*(?:people|person)?\s*like/i
          );
          if (matches && matches[1]) {
            result.likes = parseNumber(matches[1]);
          }
        }

        if (text.includes("follow") || text.includes("Follow")) {
          // Enhanced pattern to capture Indian formats
          const matches = text.match(
            /(\d+[\d,.]*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)\s*(?:people|person)?\s*follow/i
          );
          if (matches && matches[1]) {
            result.followers = parseNumber(matches[1]);
          }
        }
      }

      return result;
    }, parseNumberWithIndianFormat.toString());
  } catch (error) {
    logger.warn(`⚠️ [${opId}] Mobile site fallback error: ${String(error)}`);
    await takeDebugScreenshot(page, opId, "mobile-site-error", url);
    return { likes: null, followers: null };
  }
}

// Enhanced Facebook data extraction with multiple methods
async function extractFacebookData(
  page: Page,
  url: string,
  opId: string
): Promise<{ likes: number | null; followers: number | null }> {
  try {
    // Navigate to the page
    logger.info(`🌐 [${opId}] Navigating to Facebook URL: ${url}`);
    const navigationStartTime = performance.now();

    // Use a shorter timeout for the initial navigation
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

    const navigationDuration = Math.round(
      performance.now() - navigationStartTime
    );
    logger.info(`✅ [${opId}] Page loaded in ${navigationDuration}ms`);

    // Take a screenshot after initial load - critical point 1: page load
    await takeDebugScreenshot(page, opId, "initial-load", url);

    // Handle popups and login barriers
    try {
      const barriers = [
        // Cookies and general popups
        'button[data-cookiebanner="accept_button"]',
        'button[data-testid="cookie-policy-dialog-accept-button"]',
        'button[title="Allow all cookies"]',
        'button[title="Accept All"]',
        'button[data-testid="cookie-policy-manage-dialog-accept-button"]',
        '[aria-label="Close"]',
        'div[role="dialog"] button',
        '[data-testid="dialog-overlay"] button',
        "button.layerConfirm",
        'button[value="accept"]',
        // Login barriers
        'button[data-testid="cookie-policy-manage-dialog-accept-button"]',
        'a[role="button"][tabindex="0"][class*="x1lliihq"]', // "Not Now" button
        'div[role="dialog"] a[href="#"]', // "Not Now" in another format
        'div[role="dialog"] a[role="button"]',
        'div[aria-label*="to continue"] a[role="button"]',
        'div[role="dialog"] div[aria-hidden="false"] a',
        'div[role="dialog"] div[role="button"][tabindex="0"]',
      ];

      let popupHandled = false;
      for (const selector of barriers) {
        // Check if the selector exists and is visible
        const buttonVisible = await page.evaluate((sel) => {
          const elements = document.querySelectorAll(sel);
          if (!elements || elements.length === 0) return false;

          for (const element of Array.from(elements)) {
            const style = window.getComputedStyle(element);
            if (
              style &&
              style.display !== "none" &&
              style.visibility !== "hidden" &&
              style.opacity !== "0"
            ) {
              return true;
            }
          }
          return false;
        }, selector);

        if (buttonVisible) {
          await wait(getRandomNumber(300, 800));

          // Click the element
          await page.evaluate((sel) => {
            const elements = document.querySelectorAll(sel);
            if (elements && elements.length > 0) {
              for (const element of Array.from(elements)) {
                const style = window.getComputedStyle(element);
                if (
                  style &&
                  style.display !== "none" &&
                  style.visibility !== "hidden" &&
                  style.opacity !== "0"
                ) {
                  (element as HTMLElement).click();
                  return true;
                }
              }
            }
            return false;
          }, selector);

          logger.info(
            `✅ [${opId}] Interacted with element matching selector: ${selector}`
          );
          await wait(1000);
          popupHandled = true;
        }
      }

      // Special handling for the login overlay that might appear
      const hasLoginOverlay = await page.evaluate(() => {
        return (
          document.querySelector('div[role="dialog"][aria-modal="true"]') !==
          null ||
          document.querySelector("div.login_form_container") !== null ||
          document.querySelector('div[data-pagelet="page"]') === null
        );
      });

      if (hasLoginOverlay) {
        // Handle specific login overlay by modifying the page to remove overlay
        await page.evaluate(() => {
          // Find login dialog and remove it
          const dialog = document.querySelector(
            'div[role="dialog"][aria-modal="true"]'
          );
          if (dialog) {
            dialog.remove();
          }

          // Remove body classes that may prevent scrolling
          document.body.classList.remove("_39il", "_8guu", "_a3ww");

          // Remove fixed position overlay
          const overlays = document.querySelectorAll(
            'div[style*="position: fixed"]'
          );
          overlays.forEach((el) => el.remove());

          // Force body to be scrollable
          document.body.style.overflow = "auto";
          document.body.style.position = "static";
        });

        logger.info(`✅ [${opId}] Removed login overlay`);
        popupHandled = true;
      }

      // Take screenshot only if we had to handle popups/barriers - critical point 2: after popup handling
      if (popupHandled) {
        await takeDebugScreenshot(page, opId, "after-barriers", url);
      }
    } catch (e) {
      logger.debug(
        `⚠️ [${opId}] Error handling popups: ${e instanceof Error ? e.message : String(e)
        }`
      );
      // Take screenshot of error state - critical point: error handling barriers
      await takeDebugScreenshot(page, opId, "barrier-error", url);
    }

    // Add another human-like pause
    await wait(getRandomNumber(1000, 2000));

    // Attempt scrolling to reveal hidden information
    try {
      await page.evaluate(() => {
        return new Promise<void>((resolve) => {
          let scrollPosition = 0;
          const maxScrolls = 5;
          let scrollCount = 0;

          const scroll = () => {
            window.scrollBy(0, 300);
            scrollPosition += 300;
            scrollCount++;

            if (scrollCount < maxScrolls) {
              setTimeout(scroll, Math.random() * 1000 + 500);
            } else {
              // Scroll back up a bit
              window.scrollBy(0, -200);
              setTimeout(resolve, 500);
            }
          };

          scroll();
        });
      });
      logger.info(`✅ [${opId}] Completed page scrolling`);
    } catch (scrollError) {
      logger.warn(
        `⚠️ [${opId}] Error during scrolling: ${String(scrollError)}`
      );
      // Take screenshot of scroll error - critical point: scrolling failure
      await takeDebugScreenshot(page, opId, "scroll-error", url);
    }

    // Get the page HTML for alternative extraction methods
    const pageHtml = await page.content();

    // Try multiple extraction methods
    logger.info(
      `🔍 [${opId}] Attempting data extraction through multiple methods`
    );
    const extractStartTime = performance.now();

    // Method 1: Standard DOM extraction
    const domResults = await page.evaluate(() => {
      // Result object
      const result = {
        likes: null as number | null,
        followers: null as number | null,
      };

      function parseNumber(text: string | null): number | null {
        if (!text) return null;

        // Handle Indian formats specifically
        const cleanText = text.toLowerCase().trim();

        if (cleanText.includes("cr") || cleanText.includes("crore")) {
          // 1 crore = 10 million
          const matches = cleanText.match(/(\d+\.?\d*)\s*(?:cr|crore)/i);
          if (matches && matches[1]) {
            return Math.round(parseFloat(matches[1]) * 10000000);
          }
        }

        if (cleanText.includes("lakh") || cleanText.includes("lac")) {
          // 1 lakh = 100,000
          const matches = cleanText.match(/(\d+\.?\d*)\s*(?:lakh|lac)/i);
          if (matches && matches[1]) {
            return Math.round(parseFloat(matches[1]) * 100000);
          }
        }

        const cleanedText = text.replace(/,/g, "").toLowerCase();
        let multiplier = 1;

        if (cleanedText.includes("k")) multiplier = 1000;
        if (cleanedText.includes("m")) multiplier = 1000000;
        if (cleanedText.includes("b")) multiplier = 1000000000;

        const number = parseFloat(cleanedText.replace(/[kmb]/i, ""));
        return isNaN(number) ? null : Math.round(number * multiplier);
      }

      // Find elements with text that contains specific phrases using proper DOM traversal
      function findElementsWithText(
        rootElement: Element | Document | null,
        searchText: string
      ): Element[] {
        const result: Element[] = [];
        const walker = document.createTreeWalker(
          rootElement || document.body,
          NodeFilter.SHOW_TEXT,
          {
            acceptNode: function (node) {
              if (
                node.nodeValue &&
                node.nodeValue.toLowerCase().includes(searchText.toLowerCase())
              ) {
                return NodeFilter.FILTER_ACCEPT;
              }
              return NodeFilter.FILTER_SKIP;
            },
          }
        );

        let node: Node | null;
        while ((node = walker.nextNode())) {
          if (node.parentElement) {
            result.push(node.parentElement);
          }
        }
        return result;
      }

      // Method 1.1: Find likes/followers using text node traversal with enhanced patterns
      const likeElements = findElementsWithText(
        document.body,
        "people like this"
      );
      likeElements.push(
        ...findElementsWithText(document.body, "likes"),
        ...findElementsWithText(document.body, "like this")
      );

      for (const element of likeElements) {
        if (element && element.textContent) {
          const text = element.textContent.trim();
          // Enhanced pattern to match numbers with Indian format suffixes
          const likesMatch = text.match(
            /(\d+[,.]\d+|\d+)(?:\s*(?:cr|crore|lakh|lac|k|m|b))?\s+(?:people|person)?\s*like/i
          );
          if (likesMatch && likesMatch[1]) {
            result.likes = parseNumber(likesMatch[0]); // Pass full match to handle suffixes
            break;
          }
        }
      }

      const followerElements = findElementsWithText(
        document.body,
        "people follow this"
      );
      followerElements.push(
        ...findElementsWithText(document.body, "followers"),
        ...findElementsWithText(document.body, "follow this")
      );

      for (const element of followerElements) {
        if (element && element.textContent) {
          const text = element.textContent.trim();
          // Enhanced pattern to match numbers with Indian format suffixes
          const followersMatch = text.match(
            /(\d+[,.]\d+|\d+)(?:\s*(?:cr|crore|lakh|lac|k|m|b))?\s+(?:people|person)?\s*follow/i
          );
          if (followersMatch && followersMatch[1]) {
            result.followers = parseNumber(followersMatch[0]); // Pass full match to handle suffixes
            break;
          }
        }
      }

      // Method 1.2: Try to find data in community section
      if (result.likes === null || result.followers === null) {
        const communitySection =
          document.querySelector('[data-key="tab_community"]') ||
          document.querySelector('[data-testid="page_about_tab_community"]') ||
          document.querySelector('[role="tablist"]') ||
          document.querySelector(".communityContent");

        if (communitySection) {
          const communityText = communitySection.textContent || "";

          // Look for likes with enhanced pattern
          if (result.likes === null) {
            const likesMatch = communityText.match(
              /(\d+[,.\d]*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)\s*(?:people|person)?\s*like/i
            );
            if (likesMatch && likesMatch[1]) {
              result.likes = parseNumber(likesMatch[0]); // Pass full match to handle suffixes
            }
          }

          // Look for followers with enhanced pattern
          if (result.followers === null) {
            const followersMatch = communityText.match(
              /(\d+[,.\d]*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)\s*(?:people|person)?\s*follow/i
            );
            if (followersMatch && followersMatch[1]) {
              result.followers = parseNumber(followersMatch[0]); // Pass full match to handle suffixes
            }
          }
        }
      }

      // Method 1.3: Look for numbers next to specific icons
      if (result.likes === null || result.followers === null) {
        const icons = document.querySelectorAll("svg, img");
        for (const icon of Array.from(icons)) {
          const parentEl = icon.parentElement;
          if (!parentEl) continue;

          const iconAndText = parentEl.textContent || "";

          // Check if this is a like icon
          if (
            result.likes === null &&
            (iconAndText.includes("like") ||
              iconAndText.includes("Like") ||
              parentEl.getAttribute("aria-label")?.includes("like"))
          ) {
            // Enhanced pattern to capture numbers with suffixes
            const numbers = iconAndText.match(
              /(\d+[,.\d]*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)/i
            );
            if (numbers && numbers[1]) {
              result.likes = parseNumber(numbers[0]); // Pass full match to handle suffixes
            }
          }

          // Check if this is a follower icon
          if (
            result.followers === null &&
            (iconAndText.includes("follow") ||
              iconAndText.includes("Follow") ||
              parentEl.getAttribute("aria-label")?.includes("follow"))
          ) {
            // Enhanced pattern to capture numbers with suffixes
            const numbers = iconAndText.match(
              /(\d+[,.\d]*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)/i
            );
            if (numbers && numbers[1]) {
              result.followers = parseNumber(numbers[0]); // Pass full match to handle suffixes
            }
          }
        }
      }

      return result;
    });

    // Method 2: Regex extraction from HTML with enhanced patterns for Indian formats
    const regexResults = await (async () => {
      const result = {
        likes: null as number | null,
        followers: null as number | null,
      };

      // Parse number from text with support for Indian formats
      function parseNumber(text: string): number | null {
        if (!text) return null;

        // Handle Indian formats specifically
        const cleanText = text.toLowerCase().trim();

        if (cleanText.includes("cr") || cleanText.includes("crore")) {
          // 1 crore = 10 million
          const matches = cleanText.match(/(\d+\.?\d*)\s*(?:cr|crore)/i);
          if (matches && matches[1]) {
            return Math.round(parseFloat(matches[1]) * 10000000);
          }
        }

        if (cleanText.includes("lakh") || cleanText.includes("lac")) {
          // 1 lakh = 100,000
          const matches = cleanText.match(/(\d+\.?\d*)\s*(?:lakh|lac)/i);
          if (matches && matches[1]) {
            return Math.round(parseFloat(matches[1]) * 100000);
          }
        }

        const cleanedText = text.replace(/,/g, "").toLowerCase();
        let multiplier = 1;

        if (cleanedText.includes("k")) multiplier = 1000;
        if (cleanedText.includes("m")) multiplier = 1000000;
        if (cleanedText.includes("b")) multiplier = 1000000000;

        const number = parseFloat(cleanedText.replace(/[kmb]/i, ""));
        return isNaN(number) ? null : Math.round(number * multiplier);
      }

      // Extract likes with enhanced regex for Indian formats
      const likesMatch = pageHtml.match(
        /(\d+[,\d]*\.?\d*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)\s*(?:people|person)?\s*like/i
      );
      if (likesMatch && likesMatch[1]) {
        result.likes = parseNumber(likesMatch[0]); // Pass full match to handle suffixes
      }

      // Extract followers with enhanced regex for Indian formats
      const followersMatch = pageHtml.match(
        /(\d+[,\d]*\.?\d*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)\s*(?:people|person)?\s*follow/i
      );
      if (followersMatch && followersMatch[1]) {
        result.followers = parseNumber(followersMatch[0]); // Pass full match to handle suffixes
      }

      return result;
    })();

    // Method 3: Search through all text nodes for likes/followers patterns with enhanced Indian format support
    const textNodeResults = await page.evaluate(() => {
      const result = {
        likes: null as number | null,
        followers: null as number | null,
      };

      function parseNumber(text: string): number | null {
        if (!text) return null;

        // Handle Indian formats specifically
        const cleanText = text.toLowerCase().trim();

        if (cleanText.includes("cr") || cleanText.includes("crore")) {
          // 1 crore = 10 million
          const matches = cleanText.match(/(\d+\.?\d*)\s*(?:cr|crore)/i);
          if (matches && matches[1]) {
            return Math.round(parseFloat(matches[1]) * 10000000);
          }
        }

        if (cleanText.includes("lakh") || cleanText.includes("lac")) {
          // 1 lakh = 100,000
          const matches = cleanText.match(/(\d+\.?\d*)\s*(?:lakh|lac)/i);
          if (matches && matches[1]) {
            return Math.round(parseFloat(matches[1]) * 100000);
          }
        }

        // Enhanced pattern to also try to find numbers with suffixes
        const matches = text.match(
          /(\d+[,.]*\d*(?:\s*(?:cr|crore|lakh|lac|k|m|b))?)/i
        );
        if (!matches || !matches[1]) return null;

        const value = matches[0].replace(/,/g, "").toLowerCase();

        // Western formats
        let multiplier = 1;

        if (value.includes("k")) multiplier = 1000;
        else if (value.includes("m")) multiplier = 1000000;
        else if (value.includes("b")) multiplier = 1000000000;

        const number = parseFloat(value.replace(/[kmb]/i, ""));
        return isNaN(number) ? null : Math.round(number * multiplier);
      }

      // Get all text nodes in the document
      function getTextNodes(): Text[] {
        const textNodes: Text[] = [];
        const walk = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
          null
        );

        let node: Node | null;
        while ((node = walk.nextNode())) {
          if (node.nodeValue && node.nodeValue.trim()) {
            textNodes.push(node as Text);
          }
        }

        return textNodes;
      }

      // Find like/follow numbers in text nodes
      const textNodes = getTextNodes();
      for (const node of textNodes) {
        const text = node.nodeValue || "";

        // Check for likes
        if (text.match(/like(s|d)?\s+this/i) || text.match(/people\s+like/i)) {
          const number = parseNumber(text);
          if (number !== null) {
            result.likes = number;
          }
        }

        // Check for followers
        if (text.match(/follow(s|ers)/i) || text.match(/people\s+follow/i)) {
          const number = parseNumber(text);
          if (number !== null) {
            result.followers = number;
          }
        }
      }

      return result;
    });

    // Combine results from all methods
    const combinedResult = {
      likes: domResults.likes || regexResults.likes || textNodeResults.likes,
      followers:
        domResults.followers ||
        regexResults.followers ||
        textNodeResults.followers,
    };

    const extractDuration = Math.round(performance.now() - extractStartTime);
    logger.info(`✅ [${opId}] Data extracted in ${extractDuration}ms`);

    // Take a screenshot after extraction - critical point 3: after extraction
    if (!combinedResult.likes && !combinedResult.followers) {
      // Only take screenshot if extraction failed - critical failure point
      await takeDebugScreenshot(page, opId, "extraction-failed", url);
    }

    // If we couldn't extract data, try the mobile site fallback
    if (!combinedResult.likes && !combinedResult.followers) {
      logger.info(
        `⚠️ [${opId}] Could not extract data from desktop site, trying mobile fallback`
      );
      const mobileResults = await tryMobileSite(page, url, opId);

      combinedResult.likes = mobileResults.likes || combinedResult.likes;
      combinedResult.followers =
        mobileResults.followers || combinedResult.followers;

      // Take screenshot after mobile site fallback - critical point 4: after mobile fallback
      if (!combinedResult.likes && !combinedResult.followers) {
        await takeDebugScreenshot(page, opId, "mobile-fallback-failed", url);
      }
    }

    return combinedResult;
  } catch (error) {
    logger.error(`❌ [${opId}] Error in Facebook data extraction:`, {
      error: error instanceof Error ? error.message : String(error),
    });
    // Take screenshot of critical error - critical point 5: fatal error
    await takeDebugScreenshot(page, opId, "fatal-error", url);
    return { likes: null, followers: null };
  }
}

async function getFacebookData(url: string) {
  const opId = Math.random().toString(36).substring(2, 8); // Generate operation ID
  const startTime = performance.now();
  logger.info(`🚀 [${opId}] Facebook fetcher starting for ${url}`);

  let browser: Browser | null = null;

  try {
    // Choose a random user agent
    const userAgent = getRandomItem(USER_AGENTS);

    // Set up puppeteer arguments
    const puppeteerArgs = [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-blink-features=AutomationControlled",
      "--disable-features=site-per-process",
      `--window-size=${getRandomNumber(1280, 1920)},${getRandomNumber(
        800,
        1080
      )}`,
      "--disable-accelerated-2d-canvas",
      "--disable-gpu",
      "--lang=en-US,en",
    ];

    // Launch browser with additional human-like configurations
    const launchStartTime = performance.now();
    browser = await puppeteer.launch({
      headless: true, // Use standard headless mode that works with puppeteer-extra
      defaultViewport: {
        width: getRandomNumber(1280, 1920),
        height: getRandomNumber(800, 1080),
      },
      args: puppeteerArgs,
    });
    const launchDuration = Math.round(performance.now() - launchStartTime);
    logger.info(`✅ [${opId}] Browser launched in ${launchDuration}ms`);

    // Create a new page
    const page = await browser.newPage();
    logger.info(`✅ [${opId}] New page created`);

    // Set user agent
    await page.setUserAgent(userAgent);

    // Set extra HTTP headers that real browsers send
    await page.setExtraHTTPHeaders({
      "Accept-Language": "en-US,en;q=0.9",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
      Connection: "keep-alive",
      "Upgrade-Insecure-Requests": "1",
      "Cache-Control": "max-age=0",
      "Sec-Ch-Ua":
        '"Chromium";v="110", "Not A(Brand";v="24", "Google Chrome";v="110"',
      "Sec-Ch-Ua-Mobile": "?0",
      "Sec-Ch-Ua-Platform": '"Windows"',
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "none",
      "Sec-Fetch-User": "?1",
    });

    // Set a longer timeout
    await page.setDefaultNavigationTimeout(60000);

    // Add random delay before navigation to mimic human behavior
    await wait(getRandomNumber(1000, 3000));

    // Extract Facebook data
    const data = await extractFacebookData(page, url, opId);

    await browser.close();
    browser = null;
    logger.info(`🔒 [${opId}] Browser closed`);

    const totalDuration = Math.round(performance.now() - startTime);
    logger.info(
      `✅ [${opId}] Facebook fetch completed in ${totalDuration}ms - Likes: ${data?.likes}, Followers: ${data?.followers}`
    );

    return data;
  } catch (error) {
    const totalDuration = Math.round(performance.now() - startTime);
    logger.error(
      `❌ [${opId}] Facebook scraping error after ${totalDuration}ms`,
      {
        url,
        error:
          error instanceof Error
            ? {
              message: error.message,
              stack: error.stack,
              name: error.name,
            }
            : String(error),
      }
    );

    return { likes: null, followers: null };
  } finally {
    // Ensure browser is closed
    if (browser) {
      try {
        await browser.close();
        logger.info(`🔒 [${opId}] Browser closed in finally block`);
      } catch (closeError) {
        logger.warn(
          `⚠️ [${opId}] Error closing browser in finally block: ${String(
            closeError
          )}`
        );
      }
    }
  }
}

export default getFacebookData;
