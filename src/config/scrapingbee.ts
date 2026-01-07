// src/config/scrapingbee.ts
import { ScrapingBeeClient } from "scrapingbee";
import { logger } from "./logger";
import { SCRAPINGBEE_API_KEY, SCRAPINGBEE_MAX_CONCURRENCY } from "./config";


/** ---- Client ---- */
export const scrapingBee = new ScrapingBeeClient(SCRAPINGBEE_API_KEY);

/** ---- ESM/CJS-safe p-limit loader + one global limiter ---- */
type PLimitCtor = (concurrency: number) => <T>(fn: () => Promise<T>) => Promise<T>;
let _pLimitCtorPromise: Promise<PLimitCtor> | null = null;
let _limitPromise: Promise<ReturnType<PLimitCtor>> | null = null;

function loadPLimit(): Promise<PLimitCtor> {
  if (!_pLimitCtorPromise) {
    // Use Function constructor to prevent TypeScript from converting dynamic import to require()
    // This ensures the dynamic import is preserved in the compiled CommonJS output
    _pLimitCtorPromise = new Function('return import("p-limit")')().then((m: any) => m.default as PLimitCtor);
  }
  return _pLimitCtorPromise as Promise<PLimitCtor>;
}

async function getLimiter() {
  if (!_limitPromise) {
    const ctor = await loadPLimit();
    const concurrency = Number(SCRAPINGBEE_MAX_CONCURRENCY ?? 5);
    _limitPromise = Promise.resolve(ctor(concurrency));
  }
  return _limitPromise;
}

/** ---- Service ---- */
export class ScrapingBeeService {
  /**
   * Scrape HTML with JavaScript rendering.
   */
  async scrapeHtml(
    url: string,
    options: {
      renderJs?: boolean;
      wait?: number;
      premiumProxy?: boolean;
      stealthProxy?: boolean;
      countryCode?: string;
      waitFor?: string;      // CSS/XPath selector
      waitBrowser?: string;  // e.g. "networkidle0"
      blockResources?: boolean;
      headers?: Record<string, string>;
    } = {}
  ): Promise<string> {
    const params: Record<string, any> = {
      render_js: options.renderJs ?? true,
      wait: options.wait ?? 2000,
      premium_proxy: options.premiumProxy ?? false,
    };
    if (options.stealthProxy !== undefined) params.stealth_proxy = options.stealthProxy;
    if (options.countryCode) params.country_code = options.countryCode;
    if (options.waitFor) params.wait_for = options.waitFor;
    if (options.waitBrowser) params.wait_browser = options.waitBrowser;
    if (options.blockResources !== undefined) params.block_resources = options.blockResources;

    try {
      const limit = await getLimiter();
      const resp = await limit(() =>
        scrapingBee.get({
          url,
          params,
          headers: options.headers,
        })
      );

      if (resp.status && resp.status >= 400) {
        throw new Error(`ScrapingBee HTTP ${resp.status}`);
      }
      return resp.data as unknown as string;
    } catch (error: any) {
      logger.error("ScrapingBee HTML scraping failed", {
        url,
        error: error?.message ?? String(error),
      });
      throw error;
    }
  }

  /**
   * Scrape JSON (respects basic options and parses safely).
   */
  async scrapeJson(
    url: string,
    options: {
      renderJs?: boolean;
      wait?: number;
      headers?: Record<string, string>;
    } = {}
  ): Promise<any> {
    const params: Record<string, any> = {
      render_js: options.renderJs ?? false, // default false for APIs
      wait: options.wait ?? 0,
    };

    try {
      const limit = await getLimiter();
      const resp = await limit(() =>
        scrapingBee.get({
          url,
          params,
          headers: options.headers,
        })
      );

      if (resp.status && resp.status >= 400) {
        throw new Error(`ScrapingBee HTTP ${resp.status}`);
      }

      const raw = resp.data;
      if (typeof raw === "string") {
        try {
          return JSON.parse(raw);
        } catch {
          // Not valid JSON—return raw so caller can inspect
          return raw;
        }
      }
      return raw;
    } catch (error: any) {
      logger.error("ScrapingBee JSON scraping failed", {
        url,
        error: error?.message ?? String(error),
      });
      throw error;
    }
  }
}

/** Singleton export */
export const scrapingBeeService = new ScrapingBeeService();
