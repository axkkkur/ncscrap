import puppeteer, { Page, Browser } from "puppeteer";
import { logger } from "../../config/logger";
import { DetailedMediaResult, MediaResult } from "../../types/socials.t";
import getFacebookData from "./facebookFetcher";
import getLinkedinData from "./linkedinFetcher";
import getInstagramData from "./instagramFetcher";
import getTwitterData from "./twitterFetcher";
import { getSocialMediaResults } from "./socialsFetcher";

// Store the last extracted details for use by controllers
let lastExtractedDetails: {
  url: string;
  links: MediaResult;
  details: DetailedMediaResult;
  fetchMethod: Record<string, string>;
  executionTime: number;
  timestamp: string;
} | null = null;

// Function to get the last extracted details
export function getLastExtractedDetails() {
  return lastExtractedDetails;
}

async function getSocialsFromWebsite(url: string): Promise<MediaResult> {
  // Create empty result object for fallback
  const emptyResults: MediaResult = {
    linkedin: null,
    facebook: null,
    instagram: null,
    x: null,
  };

  // Set a global timeout of 30 seconds for the entire function
  // Renamed from globalTimeout to browserClosingTimeout for clarity
  const browserClosingTimeout = setTimeout(() => {
    logger.warn(
      `Global timeout reached (30s) for ${url}, terminating puppeteer`
    );
    if (browser)
      browser
        .close()
        .catch((e: Error) => logger.error("Error closing browser:", e));
  }, 30000);

  let browser: Browser | null = null;
  const startTime = Date.now();

  try {
    // Check if the URL has a protocol, if not add https
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }

    logger.info(`Attempting to scrape social links from: ${url}`);

    // Pick a random user agent
    const userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/98.0.4758.102 Safari/537.36";

    browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-web-security",
        "--disable-features=IsolateOrigins,site-per-process",
        `--user-agent=${userAgent}`,
        "--disable-dev-shm-usage",
      ],
    });

    const page = await browser.newPage();

    // Set a shorter navigation timeout (10 seconds)
    await page.setDefaultNavigationTimeout(10000);

    // Set user agent to appear more like a regular browser
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/98.0.4758.102 Safari/537.36"
    );

    try {
      await page.goto(url, {
        waitUntil: "domcontentloaded", // Changed from networkidle2 which is stricter
        timeout: 60000,
      });
    } catch (navigationError) {
      logger.warn(`Navigation issues with ${url}: ${navigationError}`);
      // Continue anyway to see if we loaded enough of the page
    }

    // Extract social media links from the page
    // Use Promise.race to ensure we don't let the evaluation hang indefinitely
    const socialLinks = await Promise.race([
      page.evaluate(() => {
        const links = Array.from(document.querySelectorAll("a[href]"));
        const results: {
          linkedin: string | null;
          facebook: string | null;
          instagram: string | null;
          x: string | null;
        } = {
          linkedin: null,
          facebook: null,
          instagram: null,
          x: null,
        };

        for (const link of links) {
          const href = link.getAttribute("href");
          if (!href) continue;

          if (href.includes("linkedin.com")) {
            results.linkedin = href;
          } else if (href.includes("facebook.com")) {
            results.facebook = href;
          } else if (href.includes("instagram.com")) {
            results.instagram = href;
          } else if (
            href.includes("twitter.com") ||
            href.includes("twitter.com")
          ) {
            results.x = href;
          }
        }

        return results;
      }),
      new Promise<MediaResult>((_, reject) => {
        // Local timeout for just the evaluate operation
        setTimeout(() => reject(new Error("Evaluation timed out")), 8000);
      }),
    ]).catch((err) => {
      logger.warn(`Evaluation error or timeout: ${err.message}`);
      return emptyResults;
    });

    // IMPORTANT: Always close the browser AFTER evaluate is complete
    await browser.close();
    browser = null;

    // Clear the timeout since we completed successfully
    clearTimeout(browserClosingTimeout);

    const sanitizedLinks = sanitizeExtractedLinks(socialLinks);
    logger.info(
      `Extracted social links from ${url}: ${JSON.stringify(sanitizedLinks)}`
    );

    // Get detailed information for each social platform
    const detailedSocials: DetailedMediaResult = {
      linkedin: null,
      facebook: null,
      instagram: null,
      x: null,
    };

    const fetchMethod = {
      linkedin: "website",
      facebook: "website",
      instagram: "website",
      x: "website",
    };

    // If website scraping doesn't find any links, try direct search as a fallback
    let directSearchLinks: MediaResult | null = null;

    if (
      !sanitizedLinks.linkedin &&
      !sanitizedLinks.facebook &&
      !sanitizedLinks.instagram &&
      !sanitizedLinks.x
    ) {
      logger.info(
        `No social links found via website scraping for ${url}, trying direct search`
      );
      try {
        directSearchLinks = await getSocialMediaResults(url);
        logger.info(
          `Direct search results: ${JSON.stringify(directSearchLinks)}`
        );

        // Update fetch methods for direct search results
        if (directSearchLinks.linkedin) {
          sanitizedLinks.linkedin = directSearchLinks.linkedin;
          fetchMethod.linkedin = "direct";
        }
        if (directSearchLinks.facebook) {
          sanitizedLinks.facebook = directSearchLinks.facebook;
          fetchMethod.facebook = "direct";
        }
        if (directSearchLinks.instagram) {
          sanitizedLinks.instagram = directSearchLinks.instagram;
          fetchMethod.instagram = "direct";
        }
        if (directSearchLinks.x) {
          sanitizedLinks.x = directSearchLinks.x;
          fetchMethod.x = "direct";
        }
      } catch (directSearchError) {
        logger.error(`Error with direct search fallback: ${directSearchError}`);
      }
    }

    // Gather detailed information from all platforms in parallel
    await Promise.all([
      // LinkedIn
      (async () => {
        if (sanitizedLinks.linkedin) {
          try {
            const linkedinData = await getLinkedinData(sanitizedLinks.linkedin);
            detailedSocials.linkedin = {
              profileUrl: sanitizedLinks.linkedin,
              followers: linkedinData.followers,
              employees: linkedinData.employees
                ? `${linkedinData.employees} employees`
                : null,
            };
          } catch (error) {
            logger.error(`Error getting LinkedIn details: ${error}`);
          }
        }
      })(),

      // Facebook
      (async () => {
        if (sanitizedLinks.facebook) {
          try {
            const facebookData = await getFacebookData(sanitizedLinks.facebook);
            detailedSocials.facebook = {
              profileUrl: sanitizedLinks.facebook,
              likes: facebookData?.likes ?? null,
              followers: facebookData?.followers ?? null,
            };
          } catch (error) {
            logger.error(`Error getting Facebook details: ${error}`);
          }
        }
      })(),

      // Instagram
      (async () => {
        if (sanitizedLinks.instagram) {
          try {
            const instagramData = await getInstagramData(
              sanitizedLinks.instagram
            );
            detailedSocials.instagram = {
              profileUrl: sanitizedLinks.instagram,
              followers: instagramData.followers,
              followings: instagramData.following,
              posts: instagramData.posts,
            };
          } catch (error) {
            logger.error(`Error getting Instagram details: ${error}`);
          }
        }
      })(),

      // Twitter/X
      (async () => {
        if (sanitizedLinks.x) {
          try {
            const twitterData = await getTwitterData(sanitizedLinks.x);
            detailedSocials.x = {
              profileUrl: sanitizedLinks.x,
              followings: twitterData?.following ?? null,
              followers: twitterData?.followers ?? null,
            };
          } catch (error) {
            logger.error(`Error getting Twitter details: ${error}`);
          }
        }
      })(),
    ]);

    // Calculate execution time
    const executionTime = Date.now() - startTime;

    // Store the extracted details for later retrieval
    lastExtractedDetails = {
      url,
      links: sanitizedLinks,
      details: detailedSocials,
      fetchMethod,
      executionTime,
      timestamp: new Date().toISOString(),
    };

    // Return only the sanitized links to maintain backward compatibility
    return sanitizedLinks;
  } catch (error) {
    logger.error(`Error extracting social links from website ${url}:`, error);

    // Make sure to clean up browser resources
    if (browser) {
      try {
        await browser.close();
      } catch (closeError) {
        logger.error("Error closing browser:", closeError);
      }
    }

    // Clear the timeout
    clearTimeout(browserClosingTimeout);

    // Reset last extracted details
    lastExtractedDetails = null;

    return emptyResults;
  }
}

// Quick scroll function to load most content quickly
async function quickScroll(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight / 2);
    setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 100);
  });

  // Short wait for any lazy-loaded content
  await new Promise((resolve) => setTimeout(resolve, 500));
}

async function extractSocialLinks(page: Page): Promise<MediaResult> {
  return await page.evaluate(() => {
    const result: {
      linkedin: string | null;
      facebook: string | null;
      instagram: string | null;
      x: string | null;
    } = {
      linkedin: null,
      facebook: null,
      instagram: null,
      x: null,
    };

    // Social media domains and their patterns
    const patterns = {
      linkedin: [
        "linkedin.com",
        "linkedin.com/company/",
        "linkedin.com/in/",
        ".linkedin.com",
      ],
      facebook: ["facebook.com", "fb.com", "facebook.com/pages/"],
      instagram: ["instagram.com", "instagr.am"],
      x: ["twitter.com", "twitter.com", "t.co"],
    };

    // Helper function to check if a URL matches any pattern in a list
    const matchesPattern = (url: string, patternList: string[]) => {
      return patternList.some((pattern) => url.includes(pattern));
    };

    // Get all links on the page
    const links = Array.from(document.querySelectorAll("a[href]"));

    // Process each link
    links.forEach((link) => {
      const href = link.getAttribute("href");
      if (!href) return;

      // Clean the URL
      let url = href.trim().toLowerCase();

      // Skip empty URLs and JavaScript logic
      if (
        !url ||
        url === "#" ||
        url.startsWith("javascript:") ||
        url.startsWith("mailto:") ||
        url.startsWith("tel:")
      )
        return;

      // Check for each social platform
      if (matchesPattern(url, patterns.linkedin)) {
        if (!result.linkedin) result.linkedin = href;
      } else if (matchesPattern(url, patterns.facebook)) {
        if (!result.facebook) result.facebook = href;
      } else if (matchesPattern(url, patterns.instagram)) {
        if (!result.instagram) result.instagram = href;
      } else if (matchesPattern(url, patterns.x)) {
        if (!result.x) result.x = href;
      }
    });

    // Also look for social media icons (common approach)
    const socialIconSelectors = [
      {
        platform: "linkedin",
        selectors: [
          ".linkedin",
          ".fa-linkedin",
          ".icon-linkedin",
          '[aria-label*="LinkedIn"]',
          '[title*="LinkedIn"]',
        ],
      },
      {
        platform: "facebook",
        selectors: [
          ".facebook",
          ".fa-facebook",
          ".icon-facebook",
          '[aria-label*="Facebook"]',
          '[title*="Facebook"]',
        ],
      },
      {
        platform: "instagram",
        selectors: [
          ".instagram",
          ".fa-instagram",
          ".icon-instagram",
          '[aria-label*="Instagram"]',
          '[title*="Instagram"]',
        ],
      },
      {
        platform: "x",
        selectors: [
          ".twitter",
          ".x",
          ".fa-twitter",
          ".fa-x-twitter",
          ".icon-twitter",
          '[aria-label*="Twitter"]',
          '[aria-label*="X"]',
          '[title*="Twitter"]',
          '[title*="X"]',
        ],
      },
    ];

    socialIconSelectors.forEach(({ platform, selectors }) => {
      if (result[platform as keyof typeof result]) return; // Skip if already found

      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        for (const element of elements) {
          // Look for the nearest anchor tag, either as parent or child
          let anchor = null;
          if (element.tagName === "A") {
            anchor = element;
          } else {
            // Check if the element contains an anchor
            anchor = element.querySelector("a");

            // If not, check if the element is inside an anchor
            if (!anchor) {
              let parent = element.parentElement;
              while (
                parent &&
                parent.tagName !== "A" &&
                parent.tagName !== "BODY"
              ) {
                parent = parent.parentElement;
              }
              if (parent && parent.tagName === "A") {
                anchor = parent;
              }
            }
          }

          if (anchor && anchor.hasAttribute("href")) {
            const href = anchor.getAttribute("href");
            if (href && href !== "#") {
              result[platform as keyof typeof result] = href;
              break;
            }
          }
        }

        if (result[platform as keyof typeof result]) break;
      }
    });

    return result;
  });
}

function sanitizeExtractedLinks(links: MediaResult): MediaResult {
  const sanitizedLinks: MediaResult = {
    linkedin: null,
    facebook: null,
    instagram: null,
    x: null,
  };

  // Helper function to sanitize and normalize URLs
  const sanitizeUrl = (url: string | null): string | null => {
    if (!url) return null;

    // Add protocol if missing
    if (url.startsWith("//")) {
      url = "https:" + url;
    } else if (!url.startsWith("http://") && !url.startsWith("https://")) {
      if (url.startsWith("/")) {
        // This is likely a relative URL, we can't convert it without knowing the base domain
        return null;
      }
      url = "https://" + url;
    }

    // Decode URL-encoded characters
    try {
      url = decodeURIComponent(url);
    } catch (e) {
      // If decoding fails, use the original URL
    }

    // Remove any tracking parameters (common ones like utm_*)
    try {
      const urlObj = new URL(url);
      const params = new URLSearchParams(urlObj.search);
      let modified = false;

      [
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_term",
        "utm_content",
      ].forEach((param) => {
        if (params.has(param)) {
          params.delete(param);
          modified = true;
        }
      });

      if (modified) {
        const newSearch = params.toString();
        url = `${urlObj.origin}${urlObj.pathname}${
          newSearch ? "?" + newSearch : ""
        }${urlObj.hash}`;
      }
    } catch (e) {
      // If URL manipulation fails, use the original URL
    }

    return url;
  };

  // Sanitize each social link
  sanitizedLinks.linkedin = sanitizeUrl(links.linkedin);
  sanitizedLinks.facebook = sanitizeUrl(links.facebook);
  sanitizedLinks.instagram = sanitizeUrl(links.instagram);
  sanitizedLinks.x = sanitizeUrl(links.x);

  return sanitizedLinks;
}

export default getSocialsFromWebsite;
