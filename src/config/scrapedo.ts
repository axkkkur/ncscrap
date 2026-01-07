// src/config/scrapedo.ts
import axios, { AxiosResponse } from "axios";
import { logger } from "./logger";
import { SCRAPEDO_TOKEN } from "./config";

const DEFAULT_COOKIE = process.env.COOKIE ?? "";

const DEFAULT_WAIT_SELECTOR = ".card-body table tbody tr";
const DEFAULT_WIDTH = 1920;
const DEFAULT_HEIGHT = 1080;

/** Robust challenge detector (avoid false positives on generic “cloudflare” text) */
function isChallengePage(body: string): boolean {
  const markers = [
    /verify\s+you\s+are\s+human/i,
    /please\s+stand\s+by,\s*while\s*we\s*are\s*checking/i,
    /challenge-form/i,
    /cf-[-_\w]*challenge/i,
    /cf-turnstile/i,
    /hcaptcha/i,
    /g-recaptcha/i,
    /data-sitekey=/i,
  ];
  return typeof body === "string" && markers.some((re) => re.test(body));
}

/** Build Scrape.do request URLs (we pass params object to axios; axios encodes for us) */
function buildParams(
  url: string,
  base: Record<string, any>,
) {
  return {
    token: SCRAPEDO_TOKEN,
    url,
    render: true,
    waitSelector: DEFAULT_WAIT_SELECTOR,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    ...base,
  };
}

/** Internal: HTTP get with headers, cookie, and validation */
async function doRequest(
  params: Record<string, any>,
  headers: Record<string, string>
): Promise<AxiosResponse<string>> {
  const baseUrl = "https://api.scrape.do/";
  return axios.get<string>(baseUrl, {
    params,
    headers: {
      // Strong realistic headers
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: "https://www.google.com",
      ...headers,
    },
    responseType: "text",
    timeout: 300000,
    validateStatus: () => true,
  });
}

/**
 * Simple Scrape.do wrapper (rendering enabled by default) with:
 *  - dual candidates (normal + super mode)
 *  - retries + backoff
 *  - challenge detection
 *
 * Usage (same API as before):
 *   const html = await scrapedoGetHtml("https://www.sav.com/auctions/details/7779862/jeeva.com", {
 *     waitSelector: ".card-body table tbody tr"
 *   });
 */
export async function scrapedoGetHtml(
  url: string,
  params: Record<string, any> = {},
  headers: Record<string, string> = {}
): Promise<string> {
  if (!SCRAPEDO_TOKEN) {
    throw new Error("SCRAPEDO_TOKEN is not configured");
  }

  // Allow callers to override cookie via headers; otherwise use process env.
  const mergedHeaders = {
    ...(DEFAULT_COOKIE ? { Cookie: DEFAULT_COOKIE } : {}),
    ...headers,
  };

  // How many outer attempts (retry cycles)
  const attempts = Number(params._retries ?? 3);
  // Candidate order per attempt: normal → super (or reversed if caller sets _preferSuper)
  const preferSuper = Boolean(params._preferSuper ?? false);

  // Remove internal-only keys so they are not sent upstream
  const { _retries, _preferSuper, ...publicParams } = params;

  let lastErr: any = null;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const candidateFlags = preferSuper ? [true, false] : [false, true];

    for (const useSuper of candidateFlags) {
      try {
        const reqParams = buildParams(url, publicParams);
        const resp = await doRequest(reqParams, mergedHeaders);

        const status = resp.status;
        const body = resp.data || "";

        if (status >= 400) {
          // Hard upstream error
          logger.error("Scrape.do returned error status", {
            status,
            data: typeof body === "string" ? body.slice(0, 300) : body,
            super: useSuper,
            attempt,
          });
          lastErr = new Error(`Scrape.do request failed with status ${status}`);
          // try next candidate / retry
          continue;
        }

        // Detect bot/challenge pages only for typical statuses or obvious markers
        if ((status === 403 || status === 429 || status === 503) && isChallengePage(body)) {
          lastErr = new Error("Scrape.do fetched a challenge page (403/429/503). Provide session cookies.");
          continue;
        }

        // OK
        return body;
      } catch (e: any) {
        lastErr = e;
        // fall through to backoff
      }
    }

    // Exponential backoff before the next attempt block
    const backoff = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 300, 8000);
    await new Promise((r) => setTimeout(r, backoff));
  }

  logger.error("Scrape.do request failed after retries", {
    url,
    error: String(lastErr?.message || lastErr),
  });
  throw lastErr ?? new Error("Scrape.do request failed");
}
