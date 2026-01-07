import puppeteer, { Page } from "puppeteer";
import { logger } from "../../config/logger";
import { performance } from "perf_hooks";
import * as fs from "fs";
import * as path from "path";

// Check if we're in development mode (not production)
const IS_DEVELOPMENT = process.env.NODE_ENV !== "production";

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

// Create platform-specific screenshot directory for LinkedIn
function createLinkedInScreenshotDir(
  baseDir: string,
  companyName: string
): string {
  const timestamp = new Date().toISOString().split("T")[0]; // YYYY-MM-DD format
  const sanitizedCompany = companyName
    .replace(/[^a-zA-Z0-9]/g, "_")
    .substring(0, 30);

  const platformDir = path.join(
    baseDir,
    `${timestamp}_${sanitizedCompany}`,
    "linkedin"
  );

  try {
    fs.mkdirSync(platformDir, { recursive: true });
    logger.info(`Created LinkedIn directory: ${platformDir}`);
    return platformDir;
  } catch (error) {
    logger.error(
      `Failed to create LinkedIn directory ${platformDir}: ${error}`
    );
    return baseDir; // Fallback to base directory
  }
}

// Global step counter for screenshot sequencing
let linkedinScreenshotStep = 1;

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
    // Extract company name from URL for better organization
    let companyName = "unknown";
    try {
      const urlObj = new URL(url);
      const pathSegments = urlObj.pathname.split("/").filter(Boolean);
      if (pathSegments.length > 0 && pathSegments[0] === "company") {
        companyName = pathSegments[1] || "unknown";
      }
    } catch (e) {
      // If URL parsing fails, use unknown
    }

    const baseDir = ensureDebugDir();
    const platformDir = createLinkedInScreenshotDir(baseDir, companyName);

    // Create organized filename with step number
    const paddedStep = linkedinScreenshotStep.toString().padStart(2, "0");
    const filename = `${paddedStep}_${label}.png`;
    const screenshotPathStr = path.join(platformDir, filename);

    // 👇 Narrow to Puppeteer's expected template-literal type
    const screenshotPath = screenshotPathStr as `${string}.png`;

    await page.screenshot({ path: screenshotPath, fullPage: true });
    logger.info(`📷 [${opId}] Saved ${label} screenshot to ${screenshotPath}`);

    // Increment step counter
    linkedinScreenshotStep++;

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

async function getLinkedinData(url: string) {
  const opId = Math.random().toString(36).substring(2, 8); // Generate operation ID
  const startTime = performance.now();
  logger.info(`🚀 [${opId}] LinkedIn fetcher starting for ${url}`);

  try {
    // Define user agent
    const userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/98.0.4758.102 Safari/537.36";

    // Set up puppeteer arguments
    const puppeteerArgs = [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-web-security",
      "--disable-features=IsolateOrigins,site-per-process",
      `--user-agent=${userAgent}`,
      "--disable-dev-shm-usage",
    ];

    const launchStartTime = performance.now();
    const browser = await puppeteer.launch({
      headless: true,
      args: puppeteerArgs,
      defaultViewport: { width: 1280, height: 800 },
    });
    const launchDuration = Math.round(performance.now() - launchStartTime);
    logger.info(`✅ [${opId}] Browser launched in ${launchDuration}ms`);

    const page = await browser.newPage();
    logger.info(`✅ [${opId}] New page created`);

    // Set extra HTTP headers to mimic a regular browser
    await page.setExtraHTTPHeaders({
      "Accept-Language": "en-US,en;q=0.9",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
      Connection: "keep-alive",
    });

    // Set user agent
    await page.setUserAgent(userAgent);

    // Reduce delays for better performance
    const randomDelay = Math.floor(Math.random() * 1000) + 500;
    await new Promise((resolve) => setTimeout(resolve, randomDelay));

    // Set shorter timeout and handle page navigation efficiently
    logger.info(`🌐 [${opId}] Navigating to LinkedIn page: ${url}`);
    const navigationStartTime = performance.now();

    let navigationSuccess = true;
    await page
      .goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      })
      .catch((navigationError) => {
        navigationSuccess = false;
        const navigationDuration = Math.round(
          performance.now() - navigationStartTime
        );
        logger.warn(
          `⚠️ [${opId}] Navigation issue after ${navigationDuration}ms, continuing anyway`,
          {
            error:
              navigationError instanceof Error
                ? navigationError.message
                : String(navigationError),
          }
        );
        // Continue execution - we might still be able to get some data
      });

    const navigationDuration = Math.round(
      performance.now() - navigationStartTime
    );
    logger.info(
      `✅ [${opId}] Page navigation attempted in ${navigationDuration}ms`
    );

    // Take screenshot after initial navigation - critical point 1: initial page load
    await takeDebugScreenshot(page, opId, "initial-load", url);

    // If navigation failed, take a special screenshot
    if (!navigationSuccess) {
      await takeDebugScreenshot(page, opId, "navigation-failed", url);
    }

    // Handle popups first before extracting data
    let popupHandled = false;
    try {
      const popupSelectors = [
        'button[data-control-name="overlay.close_conversation_window"]',
        "button.artdeco-modal__dismiss",
        "button.modal__dismiss",
        "button.artdeco-toast-item__dismiss",
        'button[aria-label="Dismiss"]',
        "button[data-test-modal-close-btn]",
        "div.artdeco-modal button.artdeco-modal__dismiss",
        "button.test-modal-close-btn",
        "button.cookie-banner-close-btn",
        'button[data-control-name="ga-cookie.consent.accept.v4"]',
        "button.sign-in-modal__dismiss",
        '[aria-label="Close"]',
        "button.lead-welcome-banner__dismiss-btn",
      ];

      for (const selector of popupSelectors) {
        const buttonVisible = await page.evaluate((sel) => {
          const element = document.querySelector(sel);
          if (!element) return false;

          const style = window.getComputedStyle(element);
          return (
            style &&
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            style.opacity !== "0"
          );
        }, selector);

        if (buttonVisible) {
          await page.click(selector);
          logger.info(`✅ [${opId}] Closed popup with selector: ${selector}`);
          popupHandled = true;
          // Wait a bit for the popup to close
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
      }

      // Take screenshot after handling popups - critical point 2: after handling barriers
      if (popupHandled) {
        await takeDebugScreenshot(page, opId, "after-barriers", url);
      }
    } catch (e) {
      logger.debug(
        `⚠️ [${opId}] Error handling popups: ${e instanceof Error ? e.message : String(e)
        }`
      );
      // Take screenshot if popup handling fails - critical point: error handling popups
      await takeDebugScreenshot(page, opId, "barrier-error", url);
    }

    // Shorter wait time
    await new Promise((resolve) => setTimeout(resolve, 300));

    // Simple scroll to get most content
    try {
      logger.debug(`🖱️ [${opId}] Scrolling page to load content`);
      await page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight / 2);
        setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 200);
      });

      // Wait for content to load after scroll
      await new Promise((resolve) => setTimeout(resolve, 500));
    } catch (scrollError) {
      logger.warn(
        `⚠️ [${opId}] Error during scrolling: ${String(scrollError)}`
      );
      // Take screenshot if scrolling fails - critical point: scrolling error
      await takeDebugScreenshot(page, opId, "scroll-error", url);
    }

    // Extract follower count, employee count
    logger.info(`🔍 [${opId}] Extracting profile data`);
    const extractStartTime = performance.now();
    const data = await page.evaluate(() => {
      function parseNumber(text: string | null): number | null {
        if (!text) return null;
        const number = parseInt(text.replace(/[^0-9]/g, ""), 10);
        return isNaN(number) ? null : number;
      }

      function parseEmployeeCount(text: string | null): string | null {
        if (!text) return null;

        // Clean the text first
        const cleanText = text.replace(/\s+/g, " ").trim();

        // Check if it's already in the format "X-Y employees" (like "1,001-5,000 employees")
        if (cleanText.includes("-") && cleanText.includes("employees")) {
          return cleanText;
        }

        // Handle "1K-5K employees" format
        if (
          (cleanText.includes("K-") || cleanText.includes("k-")) &&
          (cleanText.includes("K ") || cleanText.includes("k "))
        ) {
          // Convert to standard format (1,001-5,000 employees)
          const matches = cleanText.match(/(\d+)[Kk]-(\d+)[Kk]/i);
          if (matches) {
            const start = parseInt(matches[1]) * 1000;
            const end = parseInt(matches[2]) * 1000;
            return `${start.toLocaleString()}-${end.toLocaleString()} employees`;
          }
        }

        // Check for patterns like "1,001 - 5,000 employees" or "1001-5000 employees"
        const rangeMatch = cleanText.match(
          /(\d[\d,]*)\s*-\s*(\d[\d,]*)\s*employees/i
        );
        if (rangeMatch) {
          return `${rangeMatch[1]}-${rangeMatch[2]} employees`;
        }

        // Check for simple range without "employees" word
        const simpleRangeMatch = cleanText.match(
          /^(\d[\d,]*)\s*-\s*(\d[\d,]*)\s*$/
        );
        if (simpleRangeMatch) {
          return `${simpleRangeMatch[1]}-${simpleRangeMatch[2]} employees`;
        }

        // Check for "10,000+" format
        const plusMatch = cleanText.match(/(\d[\d,]*)\+/);
        if (plusMatch) {
          return `${plusMatch[1]}+ employees`;
        }

        // If it's just a number with "employees", return as is
        if (cleanText.includes("employees")) {
          return cleanText;
        }

        // If it's just numbers (like from your HTML: "1,001-5,000 employees")
        if (cleanText.match(/^\d[\d,]*-\d[\d,]*$/)) {
          return `${cleanText} employees`;
        }

        // If it's a single number, assume it's employee count
        if (cleanText.match(/^\d[\d,]*$/)) {
          return `${cleanText} employees`;
        }

        return cleanText;
      }

      const result: { followers: number | null; employees: string | null; industry: string | null } = {
        followers: null,
        employees: null,
        industry: null,
      };

      // Try multiple selectors for followers - updated with new HTML structure
      const followersSelectors = [
        "h3.top-card-layout__first-subline", // Primary selector from your HTML
        ".org-top-card-summary__follower-count",
        ".org-top-card-summary-info-list__info-item",
        ".org-page-details__followers-count",
      ];

      // Try to find follower count using different methods
      for (const selector of followersSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent) {
          const text = element.textContent.trim();
          // Updated regex to handle the format: "Bangalore, Karnataka • 147,755 followers"
          const followersMatch = text.match(/(\d+(?:,\d+)*)\s+followers/i);
          if (followersMatch && followersMatch[1]) {
            result.followers = parseNumber(followersMatch[1]);
            break;
          }
        }
      }

      // Try multiple selectors for employee count - updated with new HTML structure
      const employeeSelectors = [
        'div[data-test-id="about-us__size"] dd', // Primary selector from your HTML
        ".org-about-company-module__company-size",
        ".org-about-module__company-size",
        ".org-about-company-module__company-staff-count-range",
        'dd[data-test-id="about-us__size"]', // Alternative selector
      ];

      // Try to find employee count using different methods
      for (const selector of employeeSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent) {
          const text = element.textContent.trim();
          // Clean up the text by removing extra whitespace and line breaks
          const cleanText = text.replace(/\s+/g, " ").trim();
          result.employees = parseEmployeeCount(cleanText);
          if (result.employees) break;
        }
      }

      // Extract industry from the about section
      const industrySelectors = [
        'div[data-test-id="about-us__industry"] dd',
        'div[data-test-id="about-us__industry"] .text-color-text',
        '.org-about-company-module__industry',
        '.org-about-module__industry',
      ];

      for (const selector of industrySelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent) {
          const text = element.textContent.trim();
          if (text && text.length > 0) {
            result.industry = text.replace(/\s+/g, " ").trim();
            break;
          }
        }
      }

      return result;
    });
    const extractDuration = Math.round(performance.now() - extractStartTime);
    logger.info(`✅ [${opId}] Data extracted in ${extractDuration}ms`);

    // Take final screenshot only if extraction fails - critical point 3: extraction failure
    if (!data || (data.followers === null && data.employees === null)) {
      await takeDebugScreenshot(page, opId, "extraction-failed", url);
    }

    // Try to extract last post published date (relative text like "11mo", "3w", etc.)
    let lastPost: string | null = null;
    // Extract from Updates section: first activity relative time and total count
    let lastActivityRelative: string | null = null;
    let activityCount: number | null = null;
    try {
      // 1) Try on the current URL first (company landing usually has Updates)
      // Short wait and small scroll
      await new Promise((r) => setTimeout(r, 800));
      await page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight / 3);
      });
      await new Promise((r) => setTimeout(r, 500));

      const lastPostData = await page.evaluate(() => {
        // Prefer the sub-description that contains the relative time and globe icon, take the first feed item
        const subDesc = document.querySelector(
          ".update-components-actor__sub-description"
        );
        if (subDesc && subDesc.textContent) {
          const text = subDesc.textContent.replace(/\s+/g, " ").trim();
          // Extract something like "11mo", "3w", "2d", "5h", or phrases like "1 year"
          const rel = text.match(/\b(\d+\s*(?:y|yr|yrs|year|years|mo|w|d|h|m))\b/i);
          if (rel) return rel[1];
          // Fallback: take part before the bullet '•'
          const parts = text.split("•");
          if (parts.length > 0) return parts[0].trim();
          return text;
        }
        return null;
      });
      if (typeof lastPostData === "string" && lastPostData.length > 0) {
        lastPost = lastPostData;
      }

      // Extract from Updates section on the landing page
      let updatesData = await page.evaluate(() => {
        function normalizeText(el: Element | null): string | null {
          if (!el || !el.textContent) return null;
          return el.textContent.replace(/\s+/g, " ").trim();
        }
        const section = (document.querySelector('section[data-test-id="updates"]') ||
          document.querySelector('section.updates')) as HTMLElement | null;
        if (!section) {
          return { relative: null as string | null, count: null as number | null };
        }
        const timeEl = section.querySelector('ul.updates__list time') || section.querySelector('time');
        const relative = normalizeText(timeEl as Element | null);
        const list = section.querySelector('ul.updates__list');
        const count = list ? list.querySelectorAll(':scope > li').length : null;
        return { relative, count };
      });

      // 2) If not found, try navigating to /posts page
      if (!updatesData || (!updatesData.relative && (updatesData.count === null || updatesData.count === 0))) {
        const postsUrl = url.includes('/posts') ? url : (url.endsWith('/') ? `${url}posts` : `${url}/posts`);
        await page.goto(postsUrl, { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
        await new Promise((r) => setTimeout(r, 800));
        await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight / 3); });
        await new Promise((r) => setTimeout(r, 500));

        updatesData = await page.evaluate(() => {
          function normalizeText(el: Element | null): string | null {
            if (!el || !el.textContent) return null;
            return el.textContent.replace(/\s+/g, ' ').trim();
          }
          const section = (document.querySelector('section[data-test-id="updates"]') ||
            document.querySelector('section.updates')) as HTMLElement | null;
          let relative: string | null = null;
          let count: number | null = null;
          if (section) {
            const timeEl = section.querySelector('ul.updates__list time') || section.querySelector('time');
            relative = normalizeText(timeEl as Element | null);
            const list = section.querySelector('ul.updates__list');
            count = list ? list.querySelectorAll(':scope > li').length : null;
          } else {
            // fallback: any visible time in feed cards
            const timeEl = document.querySelector('time');
            relative = normalizeText(timeEl as Element | null);
            count = document.querySelectorAll('ul.updates__list > li').length || null;
          }
          return { relative, count };
        });
      }

      if (updatesData) {
        lastActivityRelative = updatesData.relative || null;
        activityCount = updatesData.count ?? null;
      }
    } catch (e) {
      logger.warn(`⚠️ [${opId}] Failed extracting last post time: ${String(e)}`);
    }

    await browser.close();
    logger.info(`🔒 [${opId}] Browser closed`);

    const totalDuration = Math.round(performance.now() - startTime);
    logger.info(
      `✅ [${opId}] LinkedIn fetch completed in ${totalDuration}ms - Followers: ${data.followers}, Employees: ${data.employees}`
    );

    return {
      followers: data?.followers ?? null,
      employees: data?.employees ?? null,
      industry: data?.industry ?? null,
      lastPost,
      updates: {
        lastActivity: lastActivityRelative,
        activityCount,
      },
    } as any;
  } catch (error) {
    const totalDuration = Math.round(performance.now() - startTime);
    logger.error(
      `❌ [${opId}] LinkedIn scraping error after ${totalDuration}ms`,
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

    return { followers: null, employees: null, industry: null, lastPost: null, updates: { lastActivity: null, activityCount: null } } as any;
  }
}

export default getLinkedinData;
