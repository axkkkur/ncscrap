// src/routes/__e2e__/domains.e2e.test.ts
import "dotenv/config";
import express from "express";
import request from "supertest";
import router from "../domainsRouter";

const SCRAPE_DELAY_MS =
  Number(process.env.E2E_SCRAPE_DELAY_MS ?? 25_000); // ← 20–30s window
jest.setTimeout(300_000); // allow up to 5 minutes for the whole suite

// Minimal real app, mounted like prod
const app = express();
app.use(express.json());
app.use("/api/domains", router);

// Silence console.log during tests (optional)
let logSpy: jest.SpyInstance | undefined;
beforeAll(() => {
  process.env.NODE_ENV = process.env.NODE_ENV || "test";
  logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
});
afterAll(() => {
  logSpy?.mockRestore();
});

// Small helpers
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function postWithRetry(
  path: string,
  body: Record<string, unknown>,
  tries = 2,
  backoffMs = 1500
): Promise<request.Response> {
  let last: request.Response | undefined;
  for (let i = 0; i < tries; i++) {
    const res = await request(app).post(path).set("Accept", "application/json").send(body);
    if (res.status < 500) return res;
    last = res;
    await sleep(backoffMs);
  }
  return last!;
}

async function expect2xx(res: request.Response) {
  if (res.status < 200 || res.status >= 300) {
    // eslint-disable-next-line no-console
    console.error("E2E failure:", {
      status: res.status,
      body: res.body,
      text: res.text,
      headers: res.headers,
    });
  }
  expect(res.status).toBeGreaterThanOrEqual(200);
  expect(res.status).toBeLessThan(300);
}

describe("Live scraping E2E (prod paths)", () => {
  it("GoDaddy bid history is responsive (2xx OR known domain error JSON)", async () => {
    // throttle before hitting external site
    await sleep(SCRAPE_DELAY_MS);

    const res = await postWithRetry(
      "/api/domains/auctions/godaddy/bid-history",
      { domain: "bq8.com", auctionId: "664958471" }
    );

    if (res.status >= 200 && res.status < 300) {
      await expect2xx(res);
      expect(typeof res.body).toBe("object");
    } else {
      expect(res.status).toBe(500);
      expect(res.body).toEqual(
        expect.objectContaining({
          success: false,
          message: expect.stringMatching(/GoDaddy|bid history/i),
          error: expect.stringMatching(/GoDaddy|bid history|No bid history/i),
        })
      );
    }
  });

  it("Dynadot bid history returns 2xx", async () => {
    await sleep(SCRAPE_DELAY_MS);

    const res = await postWithRetry(
      "/api/domains/auctions/dynadot/bid-history",
      { domain: "dooplan.com" }
    );
    await expect2xx(res);
    expect(typeof res.body).toBe("object");
  });

  it("Namecheap bid history returns 2xx", async () => {
    await sleep(SCRAPE_DELAY_MS);

    const res = await postWithRetry(
      "/api/domains/auctions/namecheap/bid-history",
      { domain: "magpress.com" }
    );
    await expect2xx(res);
    expect(typeof res.body).toBe("object");
  });

  it("Dropcatch bid history returns 2xx", async () => {
    await sleep(SCRAPE_DELAY_MS);

    const res = await postWithRetry(
      "/api/domains/auctions/dropcatch/bid-history",
      { domain: "CosMix.com" }
    );
    await expect2xx(res);
    expect(typeof res.body).toBe("object");
  });

  it("Snapnames via ScrapingBee returns 2xx", async () => {
    await sleep(SCRAPE_DELAY_MS);

    const res = await postWithRetry(
      "/api/domains/snapnames/scrapingbee/scrape",
      { domainName: "jeeva.com" }
    );
    await expect2xx(res);
    expect(typeof res.body).toBe("object");
  });
});
