/*
  Test all auctions API endpoints with sample payloads.
  Configure via environment variables:
  - BASE_URL (default: http://localhost:3000)
  - GODADDY_DOMAIN (default: alturaresort.com)
  - DROPCATCH_DOMAIN (default: FrancisMontesinos.com)
  - DROPCATCH_AUCTION_ID (default: 6536271)
  - NAMECHEAP_DOMAIN (default: catpets.com)
  - DYNADOT_DOMAIN (no default; will skip if missing)
  - SAV_DOMAIN, SAV_AUCTION_ID (no defaults; will skip if missing)
*/
const axios = require("axios");
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const API_BASE = `${BASE_URL}/api/domains`;
const REPORT_DIR =
  process.env.REPORT_DIR || path.resolve(process.cwd(), "reports");
const RUN_ID = new Date().toISOString().replace(/[:.]/g, "-");
const STARTED_AT = new Date().toISOString();
const REPORT_ITEMS = [];

function ensureDir(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
  } catch (_e) {}
}

function prettyPrint(title, obj) {
  // eslint-disable-next-line no-console
  console.log(`\n=== ${title} ===`);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(obj, null, 2));
}

async function callEndpoint(name, url, method, data) {
  try {
    const response = await axios({
      method,
      url,
      data,
      headers: { "Content-Type": "application/json" },
      timeout: 300000,
    });
    const summary = {
      status: response.status,
      success: response.data?.success,
      count: response.data?.count,
    };
    prettyPrint(`${name} SUMMARY`, summary);
    prettyPrint(`${name} RESPONSE`, response.data);

    REPORT_ITEMS.push({
      name,
      request: { method, url, body: data },
      summary,
      response: response.data,
      error: null,
    });
  } catch (error) {
    const message = error?.response?.data || error?.message || String(error);
    prettyPrint(`${name} ERROR`, message);

    REPORT_ITEMS.push({
      name,
      request: { method, url, body: data },
      summary: { status: error?.response?.status, success: false },
      response: null,
      error: message,
    });
  }
}

async function main() {
  ensureDir(REPORT_DIR);
  // GoDaddy bid history via API
  const godaddyDomain = process.env.GODADDY_DOMAIN || "oog.com";
  await callEndpoint(
    "GODADDY BID HISTORY",
    `${API_BASE}/auctions/godaddy/bid-history`,
    "post",
    { domain: godaddyDomain }
  );
  // // DropCatch bid history via API
  // const dropcatchDomain =
  //   process.env.DROPCATCH_DOMAIN || "FrancisMontesinos.com";
  // const dropcatchAuctionId = process.env.DROPCATCH_AUCTION_ID || 6536271;
  // await callEndpoint(
  //   "DROPCATCH BID HISTORY",
  //   `${API_BASE}/auctions/dropcatch/bid-history`,
  //   "post",
  //   { domain: dropcatchDomain, auctionId: dropcatchAuctionId }
  // );
  // // Namecheap bid history via API
  // const namecheapDomain = process.env.NAMECHEAP_DOMAIN || "stayhome.com";
  // await callEndpoint(
  //   "NAMECHEAP BID HISTORY",
  //   `${API_BASE}/auctions/namecheap/bid-history`,
  //   "post",
  //   { domain: namecheapDomain }
  // );
  // // Dynadot bid history via ZenRows (requires a real auction domain to work)
  // const dynadotDomain = process.env.DYNADOT_DOMAIN || "stayhome.com";
  // if (dynadotDomain) {
  //   await callEndpoint(
  //     "DYNADOT BID HISTORY (ZENROWS)",
  //     `${API_BASE}/auctions/dynadot/bid-history`,
  //     "post",
  //     { domain: dynadotDomain }
  //   );
  // } else {
  //   prettyPrint("DYNADOT SKIPPED", {
  //     reason: "Set DYNADOT_DOMAIN env to test this endpoint",
  //   });
  // }
  // // Sav auction details via ZenRows (requires domain and auctionId)
  // const savDomain = process.env.SAV_DOMAIN || "playbokep.homes";
  // const savAuctionId = process.env.SAV_AUCTION_ID || 7555994;
  // if (savDomain && savAuctionId) {
  //   await callEndpoint(
  //     "SAV AUCTION DETAILS (ZENROWS)",
  //     `${API_BASE}/auctions/sav/bid-history`,
  //     "post",
  //     { domain: savDomain, auctionId: savAuctionId }
  //   );
  // } else {
  //   prettyPrint("SAV SKIPPED", {
  //     reason: "Set SAV_DOMAIN and SAV_AUCTION_ID envs to test this endpoint",
  //   });
  // }

  // const finishedAt = new Date().toISOString();
  // const aggregate = {
  //   baseUrl: BASE_URL,
  //   startedAt: STARTED_AT,
  //   finishedAt,
  //   runId: RUN_ID,
  //   endpoints: REPORT_ITEMS,
  // };

  // const jsonReportPath = path.join(REPORT_DIR, `auctions-${RUN_ID}.json`);
  // const mdReportPath = path.join(REPORT_DIR, `auctions-${RUN_ID}.md`);

  // try {
  //   fs.writeFileSync(
  //     jsonReportPath,
  //     JSON.stringify(aggregate, null, 2),
  //     "utf8"
  //   );
  // } catch (_e) {}

  // try {
  //   const lines = [];
  //   lines.push(`# Auctions API Test Report (run: ${RUN_ID})`);
  //   lines.push("");
  //   lines.push(`Base URL: ${BASE_URL}`);
  //   lines.push(`Started: ${STARTED_AT}`);
  //   lines.push(`Finished: ${finishedAt}`);
  //   lines.push("");
  //   for (const item of REPORT_ITEMS) {
  //     lines.push(`## ${item.name}`);
  //     lines.push("");
  //     lines.push(`- URL: ${item.request.url}`);
  //     lines.push(`- Method: ${item.request.method.toUpperCase()}`);
  //     lines.push(`- Status: ${item.summary?.status ?? ""}`);
  //     if (typeof item.summary?.count !== "undefined") {
  //       lines.push(`- Count: ${item.summary.count}`);
  //     }
  //     lines.push("");
  //     lines.push("<details><summary>Request Body</summary>");
  //     lines.push("");
  //     lines.push("```json");
  //     lines.push(JSON.stringify(item.request.body, null, 2));
  //     lines.push("```");
  //     lines.push("</details>");
  //     lines.push("");
  //     lines.push("<details><summary>Response</summary>");
  //     lines.push("");
  //     lines.push("```json");
  //     lines.push(JSON.stringify(item.response ?? item.error, null, 2));
  //     lines.push("```");
  //     lines.push("</details>");
  //     lines.push("");
  //   }
  //   fs.writeFileSync(mdReportPath, lines.join("\n"), "utf8");
  // } catch (_e) {}

  // prettyPrint("REPORT FILES", { jsonReportPath, mdReportPath });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Test runner failed:", err);
  process.exit(1);
});
