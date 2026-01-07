import { Page } from "puppeteer";
import { logger } from "../../../config/logger";
import fs from "fs";
import * as path from "path";
import {
  ensureScreenshotPath,
  createScreenshotPath,
} from "../../../utils/screenshot";

export class ScreenshotManager {
  private screenshotsDir: string;
  private isDevelopment: boolean;

  constructor() {
    this.screenshotsDir = "scraper/sav/screenshots";
    this.isDevelopment = process.env.NODE_ENV !== "production";
    this.ensureScreenshotsDir();
  }

  private ensureScreenshotsDir(): void {
    if (!this.isDevelopment) {
      return;
    }

    if (!fs.existsSync(this.screenshotsDir)) {
      logger.info(`Creating screenshots directory at: ${this.screenshotsDir}`);
      fs.mkdirSync(this.screenshotsDir, { recursive: true });
    }
  }

  private getScreenshotPath(prefix: string, id: string = ""): string {
    return createScreenshotPath(prefix, this.screenshotsDir, id);
  }

  async takeScreenshot(
    page: Page | null,
    filename: string,
    options: { fullPage?: boolean } = {}
  ): Promise<boolean> {
    // Skip screenshots in production
    if (!this.isDevelopment || !page) {
      return false;
    }

    try {
      const screenshotPath = this.getScreenshotPath(filename);

      await page.screenshot({
        path: ensureScreenshotPath(screenshotPath),
        fullPage: options.fullPage !== undefined ? options.fullPage : true,
      });

      logger.info(`📷 Screenshot saved: ${screenshotPath}`);
      return true;
    } catch (error) {
      logger.warn(`Failed to save screenshot ${filename}:`, {
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }

  async takeTimedScreenshot(
    page: Page | null,
    prefix: string,
    operationId?: string
  ): Promise<boolean> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = operationId
      ? `${prefix}-${operationId}-${timestamp}`
      : `${prefix}-${timestamp}`;

    return this.takeScreenshot(page, filename);
  }

  getScreenshotsDirectory(): string {
    return this.screenshotsDir;
  }

  isEnabled(): boolean {
    return this.isDevelopment;
  }
}
