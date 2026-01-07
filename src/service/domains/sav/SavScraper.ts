import { performance } from "perf_hooks";

import { BrowserManager } from "./BrowserManager";
import { CloudflareHandler } from "./CloudflareHandler";
import { ScreenshotManager } from "./ScreenshotManager";
import {
  DataExtractor,
  SavDomainData,
  SavMaxBidderInfo,
} from "./DataExtractor";
import { FilterManager, SavSearchOptions } from "./FilterManager";
import { logger } from "../../../config/logger";

export class SavScraper {
  private browserManager: BrowserManager;
  private screenshotManager: ScreenshotManager;
  private cloudflareHandler: CloudflareHandler;
  private dataExtractor: DataExtractor;
  private filterManager: FilterManager;
  private keepAliveInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Initialize all managers
    this.browserManager = new BrowserManager();
    this.screenshotManager = new ScreenshotManager();
    this.cloudflareHandler = new CloudflareHandler(this.screenshotManager);
    this.dataExtractor = new DataExtractor(this.screenshotManager);
    this.filterManager = new FilterManager(this.screenshotManager);
  }

  private async initialize(): Promise<void> {
    const startTime = performance.now();
    logger.info("🚀 Initializing Sav.com scraper");

    try {
      // Initialize browser and page
      const { browser, page } = await this.browserManager.initialize();

      // Start keep-alive mechanism
      this.startKeepAlive();

      // Navigate to Sav.com auctions page with Cloudflare handling
      await this.cloudflareHandler.navigateWithCloudflareHandling(
        page,
        "https://www.sav.com/domains/auctions"
      );

      // Take initial screenshot
      await this.screenshotManager.takeTimedScreenshot(page, "initial-page");

      const totalDuration = Math.round(performance.now() - startTime);
      logger.info(
        `✅ Sav.com scraper initialization completed in ${totalDuration}ms`
      );
    } catch (error) {
      const duration = Math.round(performance.now() - startTime);
      logger.error(
        `❌ Sav.com scraper initialization failed after ${duration}ms`,
        { error }
      );

      // Clean up resources in case of error
      await this.close();
      throw error;
    }
  }

  private startKeepAlive(): void {
    // Create a keep-alive interval that moves the mouse slightly every 30 seconds
    // to prevent the page from going idle
    this.keepAliveInterval = setInterval(async () => {
      const page = this.browserManager.getPage();
      if (page) {
        try {
          await page.mouse.move(50, 50);
          await page.mouse.move(100, 100);
          logger.debug("🔄 Keep-alive action performed");
        } catch (error) {
          logger.warn("⚠️ Failed to perform keep-alive action", { error });
        }
      }
    }, 30000); // 30 seconds
  }

  async close(): Promise<void> {
    // Stop keep-alive interval
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }

    // Close browser
    await this.browserManager.close();
  }

  async scrapeDomains(
    options: SavSearchOptions = {}
  ): Promise<SavDomainData[]> {
    const startTime = performance.now();
    logger.info("📊 Starting domain scraping", { options });

    try {
      await this.initialize();
      const page = this.browserManager.getPage();

      if (!page) {
        throw new Error("Page not initialized");
      }

      // Apply filters
      await this.filterManager.applyFilters(page, options);

      let allDomains: SavDomainData[] = [];
      let currentPage = 1;
      const targetPage = options.page || 1;

      // Scrape first page
      const firstPageDomains = await this.dataExtractor.extractDomainData(page);
      allDomains = [...firstPageDomains];

      // If target page > 1, navigate through pages sequentially
      while (currentPage < targetPage) {
        try {
          currentPage++;
          await this.filterManager.navigateToPage(page, currentPage);

          // Add wait after page navigation
          await new Promise((resolve) => setTimeout(resolve, 6000));

          const nextPageDomains = await this.dataExtractor.extractDomainData(
            page
          );
          allDomains = [...allDomains, ...nextPageDomains]; // Accumulate results

          logger.info(`✅ Successfully scraped page ${currentPage}`);
        } catch (error) {
          logger.warn(
            `⚠️ Failed to navigate to page ${currentPage}, stopping pagination`
          );
          break;
        }
      }

      const duration = Math.round(performance.now() - startTime);
      logger.info(
        `✅ Domain scraping completed in ${duration}ms. Found ${allDomains.length} domains`
      );

      return allDomains;
    } catch (error) {
      const duration = Math.round(performance.now() - startTime);
      logger.error(`❌ Error during domain scraping after ${duration}ms`, {
        error,
      });
      throw error;
    } finally {
      await this.close();
    }
  }

  async getMaxBidderInfo(options: {
    domainNameSearch: string;
  }): Promise<SavMaxBidderInfo> {
    const startTime = performance.now();
    logger.info("🎯 Getting max bidder info", { options });

    try {
      await this.initialize();
      const page = this.browserManager.getPage();

      if (!page) {
        throw new Error("Page not initialized");
      }

      // Apply search filter
      await this.filterManager.applyFilters(page, options);

      // Extract first domain link
      const { domainName, href } =
        await this.dataExtractor.extractFirstDomainLink(page);

      // Navigate to detail page with Cloudflare handling
      await this.cloudflareHandler.navigateWithCloudflareHandling(page, href);

      // Extract max bidder information
      const maxBidderInfo = await this.dataExtractor.extractMaxBidderInfo(
        page,
        domainName
      );

      const duration = Math.round(performance.now() - startTime);
      logger.info(`✅ Max bidder info extraction completed in ${duration}ms`);

      return maxBidderInfo;
    } catch (error) {
      const duration = Math.round(performance.now() - startTime);
      logger.error(`❌ Error getting max bidder info after ${duration}ms`, {
        error,
      });
      throw error;
    } finally {
      await this.close();
    }
  }

  // Utility method to check if scraper is ready
  isReady(): boolean {
    return this.browserManager.isInitialized();
  }

  // Utility method to get current page URL for debugging
  async getCurrentUrl(): Promise<string | null> {
    const page = this.browserManager.getPage();
    return page ? page.url() : null;
  }
}

// Export types for external use
export { SavDomainData, SavMaxBidderInfo, SavSearchOptions };
