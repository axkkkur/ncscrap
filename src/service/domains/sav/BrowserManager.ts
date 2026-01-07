import puppeteer, { Browser, Page } from "puppeteer";
import { logger } from "../../../config/logger";
import { performance } from "perf_hooks";
import { execSync } from "child_process";

export interface BrowserConfig {
  headless: boolean;
  args: string[];
  defaultViewport: { width: number; height: number };
  timeout?: number;
  executablePath?: string;
  product?: "chrome" | "firefox";
}

export class BrowserManager {
  private browser: Browser | null = null;
  private page: Page | null = null;
  private config: BrowserConfig;

  constructor() {
    this.config = this.createBrowserConfig();
  }

  private async findBrowserExecutable(): Promise<string | null> {
    // Check architecture to determine available browsers
    const isARM64 =
      process.arch === "arm64" ||
      (process.platform === "darwin" && process.arch === "x64");

    const browsers = isARM64
      ? [
          // ARM64 browsers (M1 Mac, ARM64 Linux)
          "/usr/bin/chromium",
          "/usr/bin/chromium-browser",
          "/usr/bin/firefox-esr",
          "/usr/bin/firefox",
        ]
      : [
          // x86_64 browsers (Intel Mac, x86_64 Linux)
          "/usr/bin/google-chrome-stable",
          "/usr/bin/google-chrome",
          "/usr/bin/chromium-browser",
          "/usr/bin/chromium",
          "/usr/bin/firefox-esr",
          "/usr/bin/firefox",
        ];

    for (const browser of browsers) {
      try {
        execSync(`which ${browser}`, { stdio: "ignore" });
        logger.info(`✅ Found browser: ${browser}`);
        return browser;
      } catch (error) {
        // Browser not found, continue to next
      }
    }

    logger.warn("⚠️ No browser found in system PATH");
    return null;
  }

  private createBrowserConfig(): BrowserConfig {
    const userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/98.0.4758.102 Safari/537.36";

    // Check if we're in Docker environment
    const isDocker =
      process.env.DOCKER_ENV === "true" ||
      process.env.NODE_ENV === "production" ||
      process.env.PUPPETEER_EXECUTABLE_PATH;

    logger.info(
      `🔧 Browser config - Docker: ${isDocker}, NODE_ENV: ${process.env.NODE_ENV}`
    );

    // Base arguments for all environments
    const baseArgs = [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
    ];

    // Add Docker-specific arguments if in Docker
    if (isDocker) {
      baseArgs.push(
        "--no-zygote",
        "--single-process",
        "--disable-software-rasterizer",
        "--disable-extensions",
        "--disable-plugins",
        "--mute-audio",
        "--hide-scrollbars",
        "--no-first-run",
        "--disable-default-apps",
        "--disable-infobars",
        "--disable-breakpad",
        "--disable-canvas-aa",
        "--disable-2d-canvas-clip-aa",
        "--disable-background-networking",
        "--disable-sync",
        "--disable-translate",
        "--disable-logging",
        "--force-color-profile=srgb",
        "--disable-features=TranslateUI",
        "--disable-background-downloads",
        "--disable-client-side-phishing-detection",
        "--disable-component-update",
        "--disable-web-security",
        "--disable-features=VizDisplayCompositor",
        "--disable-ipc-flooding-protection",
        "--disable-background-timer-throttling",
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
        "--disable-features=IsolateOrigins,site-per-process",
        "--disable-blink-features=AutomationControlled",
        "--exclude-switches=enable-automation",
        "--disable-automation"
      );
    } else {
      // Local development arguments
      baseArgs.push(
        "--disable-web-security",
        "--disable-features=IsolateOrigins,site-per-process",
        `--user-agent=${userAgent}`
      );
    }

    const config: BrowserConfig = {
      headless: true,
      args: baseArgs,
      defaultViewport: { width: 1280, height: 800 },
      timeout: parseInt(process.env.PUPPETEER_PAGE_LOAD_TIMEOUT || "60000", 10),
    };

    // Determine executable path
    if (isDocker) {
      // In Docker, try to use the environment variable first
      if (process.env.PUPPETEER_EXECUTABLE_PATH) {
        config.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
        logger.info(
          `🐋 Docker: Using specified browser at ${config.executablePath}`
        );
      } else if (process.env.CHROME_BIN) {
        config.executablePath = process.env.CHROME_BIN;
        logger.info(`🐋 Docker: Using Chrome at ${config.executablePath}`);
      } else if (process.env.CHROMIUM_BIN) {
        config.executablePath = process.env.CHROMIUM_BIN;
        logger.info(`🐋 Docker: Using Chromium at ${config.executablePath}`);
      } else if (process.env.FIREFOX_BIN) {
        config.executablePath = process.env.FIREFOX_BIN;
        config.product = "firefox";
        logger.info(`🐋 Docker: Using Firefox at ${config.executablePath}`);
      } else {
        // Architecture-aware fallback
        const isARM64 = process.arch === "arm64";
        if (isARM64) {
          config.executablePath = "/usr/bin/chromium";
          logger.info(`🐋 Docker: Using Chromium for ARM64 architecture`);
        } else {
          config.executablePath = "/usr/bin/google-chrome-stable";
          logger.info(`🐋 Docker: Using Chrome for x86_64 architecture`);
        }
      }
    } else {
      logger.info(`💻 Local: Using system browser`);
    }

    return config;
  }

  async initialize(): Promise<{ browser: Browser; page: Page }> {
    const initId = Math.random().toString(36).substring(2, 8);
    logger.info(`🚀 [${initId}] Initializing browser for Sav.com scraper`);

    try {
      const launchStartTime = performance.now();

      // Try to find browser executable if not specified
      if (!this.config.executablePath) {
        const foundBrowser = await this.findBrowserExecutable();
        if (foundBrowser) {
          this.config.executablePath = foundBrowser;
        }
      }

      const launchOptions: any = {
        headless: this.config.headless,
        args: this.config.args,
        defaultViewport: this.config.defaultViewport,
        timeout: this.config.timeout,
        ignoreHTTPSErrors: true,
      };

      // Add executable path if specified
      if (this.config.executablePath) {
        launchOptions.executablePath = this.config.executablePath;
      }

      // Add product if specified (for Firefox)
      if (this.config.product) {
        launchOptions.product = this.config.product;
      }

      logger.info(`🔧 Launch options:`, {
        headless: launchOptions.headless,
        executablePath: launchOptions.executablePath,
        product: launchOptions.product,
        argsCount: launchOptions.args?.length || 0,
        args: launchOptions.args?.slice(0, 5), // Log first 5 args for debugging
      });

      // Try to launch browser with fallback options
      let launchError: Error | null = null;

      try {
        this.browser = await puppeteer.launch(launchOptions);
      } catch (error) {
        launchError = error as Error;
        logger.warn(`⚠️ Primary browser launch failed: ${launchError.message}`);

        // Try fallback browsers (architecture-aware)
        const isARM64 = process.arch === "arm64";
        const fallbackBrowsers = isARM64
          ? [
              { path: "/usr/bin/chromium", product: "chrome" },
              { path: "/usr/bin/firefox-esr", product: "firefox" },
              { path: "/usr/bin/firefox", product: "firefox" },
            ]
          : [
              { path: "/usr/bin/google-chrome-stable", product: "chrome" },
              { path: "/usr/bin/chromium", product: "chrome" },
              { path: "/usr/bin/firefox-esr", product: "firefox" },
              { path: "/usr/bin/firefox", product: "firefox" },
            ];

        for (const fallback of fallbackBrowsers) {
          try {
            logger.info(`🔄 Trying fallback browser: ${fallback.path}`);
            this.browser = await puppeteer.launch({
              ...launchOptions,
              executablePath: fallback.path,
              product: fallback.product as "chrome" | "firefox",
            });
            logger.info(
              `✅ Fallback browser launched successfully: ${fallback.path}`
            );
            break;
          } catch (fallbackError) {
            logger.warn(
              `⚠️ Fallback browser failed: ${fallback.path} - ${
                (fallbackError as Error).message
              }`
            );
          }
        }
      }

      if (!this.browser) {
        throw new Error(
          `All browser launch attempts failed. Last error: ${
            launchError?.message || "Unknown error"
          }`
        );
      }

      const launchDuration = Math.round(performance.now() - launchStartTime);
      logger.info(`✅ [${initId}] Browser launched in ${launchDuration}ms`);

      // Create new page
      this.page = await this.browser.newPage();

      // Set viewport size
      await this.page.setViewport(this.config.defaultViewport);

      // Set timeouts
      this.page.setDefaultNavigationTimeout(
        parseInt(process.env.PUPPETEER_NAVIGATION_TIMEOUT || "45000", 10)
      );
      this.page.setDefaultTimeout(
        parseInt(process.env.PUPPETEER_DEFAULT_TIMEOUT || "30000", 10)
      );

      logger.info(`✅ [${initId}] Browser initialization completed`);

      return {
        browser: this.browser,
        page: this.page,
      };
    } catch (error) {
      logger.error(`❌ Browser launch failed:`, {
        error: error instanceof Error ? error.message : String(error),
        config: {
          headless: this.config.headless,
          executablePath: this.config.executablePath,
          product: this.config.product,
          argsCount: this.config.args?.length || 0,
        },
      });

      // Clean up resources in case of error
      await this.close();
      throw new Error(
        `Browser launch failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
      logger.info("🔒 Browser closed");
    }
  }

  getBrowser(): Browser | null {
    return this.browser;
  }

  getPage(): Page | null {
    return this.page;
  }

  isInitialized(): boolean {
    return this.browser !== null && this.page !== null;
  }
}
