import { Page } from "puppeteer";
import { logger } from "../../../config/logger";
import { performance } from "perf_hooks";
import { ScreenshotManager } from "./ScreenshotManager";

export interface SavDomainData {
  domainName: string;
  currentBid: string;
  bidders: number;
  bids: number;
  timeLeft: string;
  type: string;
}

export interface SavMaxBidderInfo {
  bidder: string;
  bid: string;
  date: string;
  domainName: string;
}

export class DataExtractor {
  private screenshotManager: ScreenshotManager;

  constructor(screenshotManager: ScreenshotManager) {
    this.screenshotManager = screenshotManager;
  }

  async extractDomainData(page: Page): Promise<SavDomainData[]> {
    logger.info("📊 Extracting domain data from page");
    const startTime = performance.now();

    try {
      await this.screenshotManager.takeScreenshot(page, "before-extract");

      const domains = await page.evaluate(() => {
        const rows = Array.from(
          document.querySelectorAll("table.domain-details tbody tr")
        );

        return rows.map((row) => {
          const domainNameElement = row.querySelector("td:nth-child(2) a");
          const currentBidElement = row.querySelector("td:nth-child(3)");
          const biddersElement = row.querySelector("td:nth-child(4)");
          const bidsElement = row.querySelector("td:nth-child(5)");
          const timeLeftElement = row.querySelector("td:nth-child(7)");
          const typeElement = row.querySelector("td:nth-child(8)");

          return {
            domainName: domainNameElement?.textContent?.trim() || "",
            currentBid: currentBidElement?.textContent?.trim() || "",
            bidders: parseInt(biddersElement?.textContent?.trim() || "0", 10),
            bids: parseInt(bidsElement?.textContent?.trim() || "0", 10),
            timeLeft: timeLeftElement?.textContent?.trim() || "",
            type: typeElement?.textContent?.trim() || "",
          };
        });
      });

      const duration = Math.round(performance.now() - startTime);
      logger.info(`✅ Extracted ${domains.length} domains in ${duration}ms`);

      return domains;
    } catch (error) {
      logger.error("❌ Error extracting domain data:", error);
      await this.screenshotManager.takeScreenshot(page, "extract-error");
      throw error;
    }
  }

  async extractFirstDomainLink(
    page: Page
  ): Promise<{ domainName: string; href: string }> {
    logger.info("🔗 Extracting first domain link");

    try {
      const linkInfo = await page.evaluate(() => {
        // Try multiple selectors to find the table and all rows
        let allRows: NodeListOf<Element> | null = null;

        // Try the original selector first
        allRows = document.querySelectorAll("table.domain-details tbody tr");

        // If not found, try fallback selectors
        if (!allRows || allRows.length === 0) {
          allRows = document.querySelectorAll("tbody tr");
        }

        if (!allRows || allRows.length === 0) {
          return {
            success: false,
            error: "No table rows found",
            totalRows: 0,
            domainName: null,
            href: null,
          };
        }

        const firstRow = allRows[0];

        // Look for domain link in the second column
        const linkElement = firstRow.querySelector(
          "td:nth-child(2) a"
        ) as HTMLAnchorElement;

        if (!linkElement) {
          return {
            success: false,
            error: "No link element found in first row",
            totalRows: allRows.length,
            domainName: null,
            href: null,
            firstRowHTML: firstRow.innerHTML,
          };
        }

        const domainName = linkElement.textContent?.trim() || "Unknown domain";
        const href = linkElement.href;

        return {
          success: true,
          error: null,
          totalRows: allRows.length,
          domainName: domainName,
          href: href,
        };
      });

      logger.info("Link extraction result:", linkInfo);

      if (!linkInfo.success || !linkInfo.href) {
        await this.screenshotManager.takeScreenshot(
          page,
          "link-extraction-failed"
        );
        throw new Error(linkInfo.error || "Failed to extract domain link");
      }

      logger.info(
        `🔗 Found domain link: ${linkInfo.href} for domain: ${linkInfo.domainName}`
      );

      return {
        domainName: linkInfo.domainName || "Unknown domain",
        href: linkInfo.href,
      };
    } catch (error) {
      logger.error("❌ Error extracting first domain link:", error);
      await this.screenshotManager.takeScreenshot(
        page,
        "link-extraction-error"
      );
      throw error;
    }
  }

  async extractMaxBidderInfo(
    page: Page,
    domainName: string
  ): Promise<SavMaxBidderInfo> {
    logger.info("📊 Extracting max bidder information");

    try {
      // Debug page content
      const pageInfo = await page.evaluate(() => {
        return {
          url: window.location.href,
          title: document.title,
          hasCardHeaders: document.querySelectorAll(".card-header").length,
          hasTables: document.querySelectorAll("table").length,
          hasTableStriped: document.querySelectorAll("table.table-striped")
            .length,
          bodyText:
            document.body.textContent?.substring(0, 500) || "No body text",
          cardHeaderTexts: Array.from(
            document.querySelectorAll(".card-header")
          ).map((h) => h.textContent?.trim()),
        };
      });

      logger.info("Page debug info:", pageInfo);

      const bidderInfo = await page.evaluate(() => {
        // Find the Bid History card - try multiple approaches
        let bidHistoryCard = null;

        // Approach 1: Look for exact "Bid History" text
        const cardHeaders = Array.from(
          document.querySelectorAll(".card-header")
        );
        bidHistoryCard = cardHeaders.find(
          (header) => header.textContent?.trim() === "Bid History"
        );

        // Approach 2: Look for partial match
        if (!bidHistoryCard) {
          bidHistoryCard = cardHeaders.find(
            (header) =>
              header.textContent?.toLowerCase().includes("bid") &&
              header.textContent?.toLowerCase().includes("history")
          );
        }

        // Approach 3: Look for any table with bidder information
        if (!bidHistoryCard) {
          const tables = Array.from(document.querySelectorAll("table"));
          for (const table of tables) {
            const firstRow = table.querySelector("tbody tr:first-child");
            if (firstRow) {
              const cells = firstRow.querySelectorAll("td");
              // Check if this looks like a bidder table (3 columns: bidder, bid, date)
              if (cells.length >= 3) {
                const bidderCell = cells[0];
                const bidCell = cells[1];
                const dateCell = cells[2];

                // Simple heuristic: bid cell should contain $ and date cell should contain date-like text
                if (
                  bidCell.textContent?.includes("$") &&
                  dateCell.textContent?.includes("/")
                ) {
                  return {
                    bidder: bidderCell?.textContent?.trim() || "",
                    bid: bidCell?.textContent?.trim() || "",
                    date: dateCell?.textContent?.trim() || "",
                  };
                }
              }
            }
          }
          throw new Error("No bid history table found using any approach");
        }

        // Get the parent card and find the table
        const card = bidHistoryCard.closest(".card");
        if (!card) {
          throw new Error("Bid History card not found");
        }

        const table = card.querySelector("table.table-striped tbody");
        if (!table) {
          // Try alternative table selector
          const alternativeTable = card.querySelector("table tbody");
          if (!alternativeTable) {
            throw new Error("Bid History table not found");
          }

          const firstRow = alternativeTable.querySelector("tr:first-child");
          if (!firstRow) {
            throw new Error("No bids found in history");
          }

          const bidderCell = firstRow.querySelector("td:nth-child(1)");
          const bidCell = firstRow.querySelector("td:nth-child(2)");
          const dateCell = firstRow.querySelector("td:nth-child(3)");

          return {
            bidder: bidderCell?.textContent?.trim() || "",
            bid: bidCell?.textContent?.trim() || "",
            date: dateCell?.textContent?.trim() || "",
          };
        }

        // Get the first row (highest/most recent bid)
        const firstRow = table.querySelector("tr:first-child");
        if (!firstRow) {
          throw new Error("No bids found in history");
        }

        const bidderCell = firstRow.querySelector("td:nth-child(1)");
        const bidCell = firstRow.querySelector("td:nth-child(2)");
        const dateCell = firstRow.querySelector("td:nth-child(3)");

        return {
          bidder: bidderCell?.textContent?.trim() || "",
          bid: bidCell?.textContent?.trim() || "",
          date: dateCell?.textContent?.trim() || "",
        };
      });

      const result: SavMaxBidderInfo = {
        ...bidderInfo,
        domainName,
      };

      logger.info(`✅ Extracted max bidder info: ${JSON.stringify(result)}`);
      return result;
    } catch (error) {
      logger.error("❌ Error extracting max bidder info:", error);
      await this.screenshotManager.takeScreenshot(
        page,
        "bidder-extraction-error"
      );
      throw error;
    }
  }
}
