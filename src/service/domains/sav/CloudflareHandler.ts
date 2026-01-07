import { Page } from "puppeteer";
import { logger } from "../../../config/logger";
import { ScreenshotManager } from "./ScreenshotManager";

export class CloudflareHandler {  
  private screenshotManager: ScreenshotManager;

  constructor(screenshotManager: ScreenshotManager) {
    this.screenshotManager = screenshotManager;
  }

  async detectCloudflare(page: Page): Promise<boolean> {
    try {
      const isCloudflare = await page.evaluate(() => {
        const title = document.title.toLowerCase();
        const bodyText = document.body.textContent?.toLowerCase() || "";

        return (
          title.includes("cloudflare") ||
          title.includes("just a moment") ||
          bodyText.includes("cloudflare") ||
          bodyText.includes("checking your browser") ||
          bodyText.includes("ddos protection") ||
          document.querySelector(".cf-wrapper") !== null ||
          document.querySelector("#cf-content") !== null
        );
      });

      if (isCloudflare) {
        logger.warn("🛡️ Cloudflare protection detected");
      }

      return isCloudflare;
    } catch (error) {
      logger.error("Error detecting Cloudflare:", error);
      return false;
    }
  }

  async handleCloudflareChallenge(page: Page): Promise<boolean> {
    try {
      logger.info("🛡️ Attempting to handle Cloudflare challenge...");

      // Take screenshot for debugging
      await this.screenshotManager.takeScreenshot(page, "cloudflare-detected");

      // Wait for Cloudflare to complete its check
      await new Promise((resolve) => setTimeout(resolve, 5000));

      // Check if we're still on Cloudflare after waiting
      const stillCloudflare = await this.detectCloudflare(page);

      if (stillCloudflare) {
        logger.info("⏳ Waiting for Cloudflare redirect...");

        try {
          // Wait for the page to redirect automatically
          await page.waitForNavigation({
            waitUntil: "networkidle2",
            timeout: 15000,
          });

          logger.info("✅ Cloudflare bypass successful");
          return true;
        } catch (navigationError) {
          logger.error("❌ Cloudflare bypass failed - navigation timeout");
          await this.screenshotManager.takeScreenshot(
            page,
            "cloudflare-bypass-failed"
          );
          return false;
        }
      } else {
        logger.info("✅ Cloudflare check completed automatically");
        return true;
      }
    } catch (error) {
      logger.error("❌ Error handling Cloudflare challenge:", error);
      await this.screenshotManager.takeScreenshot(page, "cloudflare-error");
      return false;
    }
  }

  async navigateWithCloudflareHandling(
    page: Page,
    url: string
  ): Promise<boolean> {
    try {
      logger.info(`🌐 Navigating to: ${url}`);

      await page.goto(url, {
        waitUntil: "networkidle2",
        timeout: parseInt(
          process.env.PUPPETEER_PAGE_LOAD_TIMEOUT || "60000",
          10
        ),
      });

      // Check for Cloudflare
      const hasCloudflare = await this.detectCloudflare(page);

      if (hasCloudflare) {
        const bypassSuccess = await this.handleCloudflareChallenge(page);
        if (!bypassSuccess) {
          throw new Error("Cloudflare protection could not be bypassed");
        }
      }

      // Wait for page content to load after potential Cloudflare bypass
      await this.waitForPageContent(page);

      logger.info(`✅ Successfully navigated to: ${page.url()}`);
      return true;
    } catch (error) {
      logger.error("❌ Navigation with Cloudflare handling failed:", error);
      await this.screenshotManager.takeScreenshot(page, "navigation-failed");
      throw error;
    }
  }

  private async waitForPageContent(page: Page): Promise<void> {
    try {
      // Wait for some content that indicates the page loaded
      await Promise.race([
        page.waitForSelector(".card-header", { timeout: 10000 }),
        page.waitForSelector("table", { timeout: 10000 }),
        page.waitForSelector("h1", { timeout: 10000 }),
        page.waitForSelector("form", { timeout: 10000 }),
      ]);

      logger.info("✅ Page content loaded successfully");
    } catch (error) {
      logger.warn("⚠️ Page content selectors not found, but continuing...");
    }

    // Additional wait to ensure all content is loaded
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  async addHumanLikeDelay(): Promise<void> {
    // Add random delay to appear more human-like
    const randomDelay = Math.floor(Math.random() * 2000) + 1000; // 1-3 seconds
    await new Promise((resolve) => setTimeout(resolve, randomDelay));
  }
}
