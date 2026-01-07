import { logger } from "../../config/logger";
import { scrapingBee } from "../../config/scrapingbee";
import axios from "axios";

/**
 * Snapnames Service
 * Handles Snapnames auction scraping operations
 */

export interface SnapnamesScrapingParams {
  orderByDateValue?: string;
  itemsPerPage?: string;
  listingTypes?: any;
}

export interface SnapnamesDomainItem {
  domainName: string;
  price: string;
  availableDate: string;
  status: string;
  bidders: number;
}

// Format a Date into "Mon DD, YYYY H:MM:00 AM/PM" in America/Los_Angeles
function formatDateInPT(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).formatToParts(date);
  const map: Record<string, string> = {} as any;
  for (const p of parts) map[p.type] = p.value;
  // Ensure hour has no leading zero; minute/second are 2-digit already
  const hour = map.hour ? String(parseInt(map.hour, 10)) : "";
  return `${map.month} ${map.day}, ${map.year} ${hour}:${map.minute}:${map.second} ${map.dayPeriod}`;
}

// Normalize availableDate (absolute like "Sep 13, 2025 1:20 PM" or relative like "9 h 45 m") to PDT with seconds
function normalizeAvailableDatePDT(text: string): string {
  if (!text) return "";
  const txt = text.replace(/\s+/g, " ").trim();

  // Absolute form: "Sep 13, 2025 1:20 PM" -> standardize spacing and append :00 seconds
  const absRe =
    /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}, \d{4} \d{1,2}:\d{2} ?[AP]M$/i;
  if (absRe.test(txt)) {
    return txt.replace(/\s*([AP]M)$/i, ":00 $1");
  }

  // Relative forms to handle: "X h Y m", "X h", "Y m"
  const relRe = /^(?:(\d+)\s*h)?(?:\s*(\d+)\s*m)?$/i;
  const rel = txt.match(relRe);
  if (rel && (rel[1] || rel[2])) {
    const hrs = parseInt(rel[1] || "0", 10);
    const mins = parseInt(rel[2] || "0", 10);
    const target = new Date(Date.now() + (hrs * 60 + mins) * 60 * 1000);
    return formatDateInPT(target);
  }

  // If unrecognized, return as-is (caller may log and inspect)
  return txt;
}

function parsePriceToDigits(value: string): string {
  if (!value) return "";
  const m = String(value).match(/\$\s*([0-9][0-9,]*)/);
  const raw = m ? m[1] : String(value).match(/([0-9][0-9,]*)/)?.[1] || "";
  return raw.replace(/,/g, "");
}

function parseBidders(value: string): number {
  const m = String(value || "").match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

/**
 * Scrape Snapnames auction data using ScrapingBee
 */
export async function scrapeSnapnamesAuction(params: SnapnamesScrapingParams): Promise<SnapnamesDomainItem[]> {
  const {
    orderByDateValue = "1", // 1 day
    itemsPerPage = "500",
    listingTypes: listingTypesAny,
  } = params;

  // Normalize listingTypes into array of SnapNames values ["1","2","3"]
  const normalizeListingTypes = (val: any): string[] => {
    if (val == null) return [];
    const arr = Array.isArray(val) ? val : [val];
    const map: Record<string, string> = {
      // names
      inauction: "1",
      "in auction": "1",
      availableSoon: "2",
      availablesoon: "2",
      "available soon": "2",
      buyItNow: "3",
      buyitnow: "3",
      bin: "3",
      // numeric strings
      "1": "1",
      "2": "2",
      "3": "3",
    };
    return arr
      .map((x) => String(x))
      .map((s) => map[s] || map[s.toLowerCase()] || "")
      .filter((s) => s === "1" || s === "2" || s === "3");
  };
  const desiredListingValues = normalizeListingTypes(listingTypesAny);

  const url = "https://www.snapnames.com/store/exclusivestorefront.action";

  logger.info("Scraping Snapnames auction via ScrapingBee", { url, orderByDateValue, itemsPerPage, desiredListingValues });

  // Helpers to build scenarios
  const buildInstructions = (minimal: boolean): any[] => {
    const ins: any[] = [];
    if (!minimal) {
      ins.push({ wait: 2000 });
      ins.push({ fill: ["#orderByDate", String(orderByDateValue)] });
      ins.push({ wait: 600 });
    } else {
      ins.push({ wait: 3500 });
    }
    // ensure exclusions nohyphens and nonum are checked
    const ensureExclusionsScript = `(
      function(){
        try {
          var ensure = function(v){
            document.querySelectorAll('input[name="exclusions"][value="'+v+'"]').forEach(function(el){
              if(!el.checked){ el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }
            });
          };
          ensure('nohyphens');
          ensure('nonum');
        } catch(e) { console.warn('exclusions toggle error', e); }
      }
    )();`;
    ins.push({ evaluate: ensureExclusionsScript });
    ins.push({ wait: 300 });
    // listing types
    if (desiredListingValues.length > 0) {
      const desiredJson = JSON.stringify(desiredListingValues);
      const evalScript = `(
        function(){
          try {
            var desired = new Set(${desiredJson});
            var nodes = document.querySelectorAll("input[name=\\"listingType\\"]");
            nodes.forEach(function(el){
              var val = el.value;
              var should = desired.has(val);
              if (el.checked !== should) {
                el.checked = should;
                el.dispatchEvent(new Event('change', { bubbles: true }));
              }
            });
          } catch(e) { console.warn('listingType toggle error', e); }
        }
      )();`;
      ins.push({ evaluate: evalScript });
      ins.push({ wait: 600 });
    }
    ins.push({ fill: [".itemsPerPageSelect", String(itemsPerPage)] });
    ins.push({ wait: 1200 });
    return ins;
  };

  const extractRules = {
    rows: {
      selector: "#searchTable tbody tr",
      type: "list",
      output: {
        domain: "td:nth-of-type(2) a",
        domain_url: { selector: "td:nth-of-type(2) a", output: "@href" },
        age: "td.domainage .displayDate",
        bidders: "td:nth-of-type(8) .biddersCount",
        min_bid: "td.minbid .resultsMinimumBid",
        order_by: "td.dtOrderBy",
        status: "td.status",
      },
    },
  } as const;

  const callBee = async (opts: {
    useWaitFor: boolean;
    premium: boolean;
    minimal: boolean;
  }) => {
    const jsScenario = {
      strict: false,
      instructions: buildInstructions(opts.minimal),
    };

    const params: any = {
      url,
      render_js: "true",
      block_resources: "false",
      js_scenario: JSON.stringify(jsScenario),
      extract_rules: JSON.stringify(extractRules),
      json_response: "true",
    };

    if (opts.useWaitFor) {
      params.wait_for = "#searchTable tbody tr";
    } else {
      params.wait = "7000";
    }

    if (opts.premium) {
      params.premium_proxy = "true";
    }

    // Use the centralized ScrapingBee client
    const response = await scrapingBee.get({
      url,
      params
    });

    // Parse the JSON response from ScrapingBee
    try {
      const data = JSON.parse(response.data);
      return {
        status: 200,
        data: data
      };
    } catch (parseError) {
      // If not JSON, return as HTML response
      return {
        status: 200,
        data: { html: response.data }
      };
    }
  };

  const isCF = (data: any): boolean => {
    try {
      if (!data || typeof data !== "object") return false;
      if (data["initial-status-code"] === 403) return true;
      const headers = data.headers || {};
      if (typeof headers["cf-mitigated"] === "string") return true;
    } catch {}
    return false;
  };

  try {
    // Try primary call
    let response = await callBee({
      useWaitFor: true,
      premium: false,
      minimal: false,
    });

    if (
      response.status < 200 ||
      response.status >= 300 ||
      isCF(response.data)
    ) {
      logger.warn(
        "Primary ScrapingBee call failed or CF challenge detected. Retrying with wait and minimal scenario..."
      );
      response = await callBee({
        useWaitFor: false,
        premium: false,
        minimal: true,
      });
    }

    if (
      response.status < 200 ||
      response.status >= 300 ||
      isCF(response.data)
    ) {
      logger.warn(
        "Second ScrapingBee attempt failed. Retrying with premium proxy..."
      );
      response = await callBee({
        useWaitFor: false,
        premium: true,
        minimal: true,
      });
    }

    if (response.status < 200 || response.status >= 300) {
      logger.error("ScrapingBee returned non-2xx after retries", {
        status: response.status,
        data:
          typeof response.data === "string"
            ? response.data.slice(0, 500)
            : response.data,
      });
      throw new Error(`ScrapingBee error status ${response.status}`);
    }

    const data = response.data || {};
    const rows = (data.rows || data.body?.rows || []) as Array<any>;
    const mapped = rows
      .map((r) => {
        const domainName = String(r.domain || "").trim();
        if (!domainName) return null;
        return {
          domainName,
          price: parsePriceToDigits(r.min_bid || ""),
          availableDate: normalizeAvailableDatePDT(String(r.order_by || "")),
          status: String(r.status || "").trim(),
          bidders: parseBidders(r.bidders || "0"),
        };
      })
      .filter((item): item is SnapnamesDomainItem => item !== null);

    logger.info("Successfully scraped Snapnames auction", {
      domainCount: mapped.length,
    });

    return mapped;
  } catch (error) {
    logger.error("Failed to scrape Snapnames auction", {
      error: error instanceof Error ? error.message : String(error)
    });
    throw new Error(`Snapnames scraping error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Validate Snapnames scraping parameters
 */
export function validateSnapnamesParams(params: any): { isValid: boolean; error?: string } {
  // Snapnames parameters are all optional with defaults
  return { isValid: true };
}
