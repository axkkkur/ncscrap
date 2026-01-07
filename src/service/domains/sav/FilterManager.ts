import { Page } from "puppeteer";
import { logger } from "../../../config/logger";
import { ScreenshotManager } from "./ScreenshotManager";

export interface SavSearchOptions {
  type?: string; // dropdown: All, Dropped, Expired, Customer
  tlds?: string[]; // checkboxes for TLDs (.com, .io, etc.)
  endingBefore?: number; // numeric value: 0 (All Time), 1 (Today), 2 (Tomorrow), etc.
  currentBidMin?: number; // minimum current bid price
  currentBidMax?: number; // maximum current bid price
  bidsMin?: number; // minimum number of bids
  bidsMax?: number; // maximum number of bids
  biddersMin?: number; // minimum number of bidders
  biddersMax?: number; // maximum number of bidders
  domainNameSearch?: string; // search text for domain names
  page?: number; // pagination
}

export class FilterManager {
  private screenshotManager: ScreenshotManager;

  constructor(screenshotManager: ScreenshotManager) {
    this.screenshotManager = screenshotManager;
  }

  private getEndingBeforeValue(index: number): string {
    const now = new Date();

    // Reset to start of current day in UTC
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );

    // Set time to 10:30:00 IST (Indian Standard Time), which is 05:00:00 GMT
    todayStart.setUTCHours(5, 0, 0, 0);

    // Special case for "All Time"
    if (index === 0) {
      return "1752728400";
    }

    // Calculate timestamp based on index (1 = Today, 2 = Tomorrow, etc.)
    const daysToAdd = index - 1;
    return Math.floor(
      todayStart.getTime() / 1000 + 86400 * daysToAdd
    ).toString();
  }

  async applyFilters(page: Page, options: SavSearchOptions): Promise<void> {
    try {
      logger.info("🔧 Applying filters to Sav.com auctions", { options });

      // Domain name search
      if (options.domainNameSearch) {
        await this.applyDomainNameSearch(page, options.domainNameSearch);
      }

      // Type filter
      if (options.type) {
        await this.applyTypeFilter(page, options.type);
      }

      // TLDs filter
      if (options.tlds && options.tlds.length > 0) {
        await this.applyTldsFilter(page, options.tlds);
      }

      // Ending before filter
      if (options.endingBefore !== undefined) {
        await this.applyEndingBeforeFilter(page, options.endingBefore);
      }

      // Current bid range
      if (options.currentBidMin || options.currentBidMax) {
        await this.applyCurrentBidRange(
          page,
          options.currentBidMin,
          options.currentBidMax
        );
      }

      // Bids range
      if (options.bidsMin || options.bidsMax) {
        await this.applyBidsRange(page, options.bidsMin, options.bidsMax);
      }

      // Bidders range
      if (options.biddersMin || options.biddersMax) {
        await this.applyBiddersRange(
          page,
          options.biddersMin,
          options.biddersMax
        );
      }

      // Trigger filter update
      await this.triggerFilterUpdate(page);

      // Wait for results to load
      await this.waitForFilterResults(page);

      // Take screenshot after applying filters
      await this.screenshotManager.takeScreenshot(page, "after-filters");

      logger.info("✅ Filters applied successfully");
    } catch (error) {
      logger.error("❌ Failed to apply filters", { error });
      await this.screenshotManager.takeScreenshot(page, "filter-error");
      throw error;
    }
  }

  private async applyDomainNameSearch(
    page: Page,
    searchTerm: string
  ): Promise<void> {
    logger.info(`🔍 Applying domain name search: ${searchTerm}`);

    // Clear the field first
    await page.evaluate(() => {
      const searchField = document.querySelector(
        "#auction_domain_name_search"
      ) as HTMLInputElement;
      if (searchField) {
        searchField.value = "";
      }
    });

    await page.type("#auction_domain_name_search", searchTerm);
    logger.info(`✅ Applied domain search: ${searchTerm}`);
  }

  private async applyTypeFilter(page: Page, type: string): Promise<void> {
    logger.info(`📋 Applying type filter: ${type}`);
    await page.select("#type", type);
    logger.info(`✅ Applied type filter: ${type}`);
  }

  private async applyTldsFilter(page: Page, tlds: string[]): Promise<void> {
    logger.info(`🏷️ Applying TLDs filter: ${tlds.join(", ")}`);

    for (const tld of tlds) {
      const tldSelector = `.tlds[value="${tld}"]`;
      await page.evaluate((selector) => {
        const element = document.querySelector(selector) as HTMLInputElement;
        if (element) element.checked = true;
      }, tldSelector);
    }

    logger.info(`✅ Applied TLDs filter: ${tlds.join(", ")}`);
  }

  private async applyEndingBeforeFilter(
    page: Page,
    endingBefore: number
  ): Promise<void> {
    logger.info(`📅 Applying ending before filter: ${endingBefore}`);

    const endingBeforeValue = this.getEndingBeforeValue(endingBefore);
    await page.evaluate(
      (selector, value) => {
        const element = document.querySelector(selector) as HTMLSelectElement;
        if (element) element.value = value;

        // Trigger change event
        const event = new Event("change", { bubbles: true });
        element.dispatchEvent(event);
      },
      "#ending_before",
      endingBeforeValue
    );

    logger.info(
      `✅ Applied ending before filter: ${endingBefore} (${endingBeforeValue})`
    );
  }

  private async applyCurrentBidRange(
    page: Page,
    min?: number,
    max?: number
  ): Promise<void> {
    if (min) {
      logger.info(`💰 Applying current bid min: ${min}`);
      await page.type("#current_bid_min", min.toString());
    }

    if (max) {
      logger.info(`💰 Applying current bid max: ${max}`);
      await page.type("#current_bid_max", max.toString());
    }

    logger.info(
      `✅ Applied current bid range: ${min || "N/A"} - ${max || "N/A"}`
    );
  }

  private async applyBidsRange(
    page: Page,
    min?: number,
    max?: number
  ): Promise<void> {
    if (min) {
      logger.info(`🔢 Applying bids min: ${min}`);
      await page.type("#bids_min", min.toString());
    }

    if (max) {
      logger.info(`🔢 Applying bids max: ${max}`);
      await page.type("#bids_max", max.toString());
    }

    logger.info(`✅ Applied bids range: ${min || "N/A"} - ${max || "N/A"}`);
  }

  private async applyBiddersRange(
    page: Page,
    min?: number,
    max?: number
  ): Promise<void> {
    if (min) {
      logger.info(`👥 Applying bidders min: ${min}`);
      await page.type("#bidders_min", min.toString());
    }

    if (max) {
      logger.info(`👥 Applying bidders max: ${max}`);
      await page.type("#bidders_max", max.toString());
    }

    logger.info(`✅ Applied bidders range: ${min || "N/A"} - ${max || "N/A"}`);
  }

  private async triggerFilterUpdate(page: Page): Promise<void> {
    logger.info("🔄 Triggering filter update");

    // Trigger an update by pressing Enter in the search field
    await page.type("#auction_domain_name_search", String.fromCharCode(13));

    // Add explicit wait for the page to fully update
    await new Promise((resolve) => setTimeout(resolve, 6000));
  }

  private async waitForFilterResults(page: Page): Promise<void> {
    logger.info("⏳ Waiting for filter results to load");

    const defaultTimeout = parseInt(
      process.env.PUPPETEER_DEFAULT_TIMEOUT || "30000",
      10
    );

    try {
      await page.waitForSelector("table.domain-details tbody tr", {
        timeout: defaultTimeout,
      });
      logger.info("✅ Filter results loaded successfully");
    } catch (error) {
      // Fallback: try alternative table selectors
      try {
        await page.waitForSelector("tbody tr", { timeout: 10000 });
        logger.info("✅ Filter results loaded (fallback selector)");
      } catch (fallbackError) {
        logger.error("❌ Table not found with any selector");
        await this.screenshotManager.takeScreenshot(page, "table-not-found");
        throw new Error(
          "Table with domain results not found after applying filters"
        );
      }
    }
  }

  async navigateToPage(page: Page, pageNumber: number): Promise<void> {
    if (pageNumber <= 1) return; // Already on the first page

    logger.info(`📄 Navigating to page ${pageNumber}`);

    try {
      // Click on the pagination link for the desired page
      const paginationSelector = `.pagination li a[data-ci-pagination-page="${pageNumber}"]`;

      const paginationExists = await page.evaluate((selector) => {
        return !!document.querySelector(selector);
      }, paginationSelector);

      if (!paginationExists) {
        logger.warn(`❌ Pagination link for page ${pageNumber} not found`);
        throw new Error(`Page ${pageNumber} not available`);
      }

      await page.click(paginationSelector);

      // Wait for the table to update
      const defaultTimeout = parseInt(
        process.env.PUPPETEER_DEFAULT_TIMEOUT || "30000",
        10
      );
      await page.waitForSelector("table.domain-details tbody tr", {
        timeout: defaultTimeout,
      });

      logger.info(`✅ Successfully navigated to page ${pageNumber}`);
    } catch (error) {
      logger.error(`❌ Failed to navigate to page ${pageNumber}`, { error });
      await this.screenshotManager.takeScreenshot(
        page,
        `page-${pageNumber}-nav-error`
      );
      throw error;
    }
  }
}
