import { Request, Response } from "express";
import axios from "axios";
import { SCRAPEDO_TOKEN } from "../../config/config";

// --- Minimal Snapnames Scrapedo Proxy Controller ---
// This will forward a URL-encoded POST body to SnapNames via Scrape.do

function parsePriceToDigits(v: string | undefined | null): string {
  const s = String(v ?? "");
  const m = s.match(/\$\s*([0-9][0-9,]*)/) || s.match(/([0-9][0-9,]*)/);
  return (m?.[1] || "").replace(/,/g, "");
}

function parseBidders(v: string | number | undefined | null): number {
  if (typeof v === "number") return v;
  const s = String(v ?? "");
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

function normalizeAvailableDatePDT(text: string | undefined | null): string {
  const txt = String(text ?? "").replace(/\s+/g, " ").trim();
  // Handle duration like "14 h 38 m"
  const r = txt.match(/^(?:(\d+)\s*h)?(?:\s*(\d+)\s*m)?$/i);
  if (r && (r[1] || r[2])) {
    const hrs = parseInt(r[1] || "0", 10);
    const mins = parseInt(r[2] || "0", 10);
    const target = new Date(Date.now() + (hrs * 60 + mins) * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    }).formatToParts(target);
  const m: Record<string, string> = {};
  for (const p of parts) m[p.type] = p.value;
  const hour = m.hour ? String(parseInt(m.hour, 10)) : "";
  return `${m.month} ${m.day}, ${m.year} ${hour}:${m.minute}:${m.second} ${m.dayPeriod}`;
}
  return txt; // fallback: return as-is
}

function normalizeListingTypes(val: any): string {
  if (val == null) return "";
  const arr = Array.isArray(val) ? val : [val];
  const map: Record<string, string> = {
    "1": "1", inauction: "1", "in auction": "1", auction: "1",
    "2": "2", availablesoon: "2", "available soon": "2",
    "3": "3", buyitnow: "3", "buy it now": "3", bin: "3",
  };
  const values = arr
    .map((x) => String(x).trim())
    .map((s) => map[s] || map[s.toLowerCase()] || (/(^[123]$)/.test(s) ? s : ""))
    .filter((s) => s === "1" || s === "2" || s === "3");
  return values.join(",");
}

export const proxySnapnamesViaScrapedo = async (req: Request, res: Response) => {
  try {
    if (!SCRAPEDO_TOKEN) {
      return res.status(500).json({ success: false, message: "Missing SCRAPEDO_TOKEN" });
    }

    // Target SnapNames endpoint
    const snapnamesUrl = "https://www.snapnames.com/store/search.action";

    // Build Scrape.do URL with query params to mirror the provided curl
    const scrapeDoParams = new URLSearchParams({
      token: SCRAPEDO_TOKEN,
      URL: snapnamesUrl,
      super: "true",
    });
    const scrapeDoUrl = `https://api.scrape.do?${scrapeDoParams.toString()}`;

    // Prepare payload as URL-encoded string (not JSON), matching the curl
    // Support both legacy keys and the new shape
    const body = (req.body || {}) as Record<string, any>;

    const orderByDate = body.orderByDateValue ?? body.orderByDate ?? ""; // e.g., "1"
    const listingTypeCsv = body.listingType ?? normalizeListingTypes(body.listingTypes);
    const itemsPerPage = body.itemsPerPage ?? "25"; // e.g., "25"

    // If user passed a pre-encoded raw string, use it as-is
    const raw = typeof req.body === "string" ? req.body : body.__raw;

    const payload = typeof raw === "string" && raw.length > 0
      ? raw
      : [
          `searchTerm=${encodeURIComponent("")}`,
          `searchType=${encodeURIComponent("contains")}`,
          `category=${encodeURIComponent("")}`,
          `orderByDate=${encodeURIComponent(orderByDate)}`,
          `tld=${encodeURIComponent("")}`,
          `sourceType=${encodeURIComponent("")}`,
          `listingType=${encodeURIComponent(listingTypeCsv)}`,
          `exclusions=${encodeURIComponent("")}`,
          `maxPrice=${encodeURIComponent("")}`,
          `maxCharacters=${encodeURIComponent("")}`,
          `maxWords=${encodeURIComponent("")}`,
          `age_min=${encodeURIComponent("")}`,
          `view_min=${encodeURIComponent("")}`,
          `parkingrev_min=${encodeURIComponent("")}`,
          `sortDir=${encodeURIComponent(body.sortDir ?? "desc")}`,
          `sortColumn=${encodeURIComponent(body.sortColumn ?? "Bidders")}`,
          `age_max=${encodeURIComponent("")}`,
          `view_max=${encodeURIComponent("")}`,
          `parkingrev_max=${encodeURIComponent("")}`,
          `searchResultKey=${encodeURIComponent("1")}`,
          `itemsPerPage=${encodeURIComponent(String(itemsPerPage))}`,
          `storeName=${encodeURIComponent("exclusiveAll")}`,
        ].join("&");

    // Headers to match the curl
    const scrapeDoHeaders = {
      "Accept-Encoding": "gzip, deflate, br",
      "Content-Type": "application/json",
    } as const;

    // Send POST to Scrape.do with URL-encoded string payload
    const scrapeDoRes = await axios.post(scrapeDoUrl, payload, { headers: scrapeDoHeaders });

    // Try to transform response if it's JSON with `data` array
    let rawData: any = scrapeDoRes.data;
    try {
      if (typeof rawData === "string") {
        rawData = JSON.parse(rawData);
                }
              } catch {}

    if (rawData && Array.isArray(rawData.data)) {
      const transformed = rawData.data.map((it: any) => {
        const domainName = it.DomainName ?? it.WidgetDomainName ?? it.CondenseDomainName ?? null;
        const price = parsePriceToDigits(it.MinimumBid ?? it.CurrentBid ?? "");
        const availableDate = (it.OrderBy ?? it.TimeRemaining ?? "");
        const status = it.Status ?? null;
        const bidders = parseBidders(it.BidderCount);
        return {
          domainName,
          price,
          availableDate,
          status,
          bidders,
          ...it,
        };
      });
      return res.status(200).json({
        success: true,
        count: transformed.length,
        data: transformed,
        meta: {
          recordsTotal: rawData.RecordsTotal ?? rawData.recordsTotal ?? undefined,
          searchResultsKey: rawData.SearchResultsKey ?? rawData.searchResultsKey ?? undefined,
        },
      });
    }

    // Fallback: proxy back the response as-is
    return res.status(scrapeDoRes.status).send(scrapeDoRes.data);
  } catch (error: any) {
    return res.status(error?.response?.status || 500).json({
      success: false,
      message: error?.message ?? String(error),
      data: error?.response?.data,
    });
  }
};
