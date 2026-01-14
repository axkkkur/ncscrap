import axios from "axios";
import fs from "fs";
import { SCRAPEDO_TOKEN } from "../../config/config";

/* ---------------- helpers ---------------- */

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
  const txt = String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();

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

  return txt;
}

function normalizeListingTypes(val: any): string {
  if (val == null) return "";
  const arr = Array.isArray(val) ? val : [val];

  const map: Record<string, string> = {
    "1": "1",
    inauction: "1",
    auction: "1",
    "2": "2",
    availablesoon: "2",
    "3": "3",
    buyitnow: "3",
    bin: "3",
  };

  return arr
    .map((x) => String(x).trim().toLowerCase())
    .map((s) => map[s] || "")
    .filter((s) => s)
    .join(",");
}

/* ---------------- main service ---------------- */

export async function scrapeSnapnamesViaScrapeDo(payload: any) {
  if (!SCRAPEDO_TOKEN) {
    throw new Error("Missing SCRAPEDO_TOKEN");
  }

  const snapnamesUrl = "https://www.snapnames.com/store/search.action";

  const scrapeDoUrl =
    `https://api.scrape.do?token=${SCRAPEDO_TOKEN}` +
    `&URL=${encodeURIComponent(snapnamesUrl)}` +
    `&render=true&super=true`;

  const listingTypeCsv =
    payload.listingType ?? normalizeListingTypes(payload.listingTypes);

  const itemsPerPage = payload.itemsPerPage ?? "25";

  const body = [
    `searchTerm=`,
    `searchType=contains`,
    `orderByDate=${payload.orderByDateValue ?? ""}`,
    `listingType=${listingTypeCsv}`,
    `itemsPerPage=${itemsPerPage}`,
    `sortDir=${payload.sortDir ?? "desc"}`,
    `sortColumn=${payload.sortColumn ?? "Bidders"}`,
    `storeName=exclusiveAll`,
  ].join("&");

  const res = await axios.post(scrapeDoUrl, body, {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: "https://www.snapnames.com/",
    },
  });

  // Save raw HTML response to file for debugging
  fs.writeFileSync(
    "snapnames.html",
    typeof res.data === "string" ? res.data : JSON.stringify(res.data)
  );

  let rawData: any = res.data;
  if (typeof rawData === "string") {
    try {
      rawData = JSON.parse(rawData);
    } catch {}
  }

  if (Array.isArray(rawData?.data)) {
    const transformed = rawData.data.map((it: any) => ({
      domainName:
        it.DomainName ?? it.WidgetDomainName ?? it.CondenseDomainName ?? null,
      price: parsePriceToDigits(it.MinimumBid ?? it.CurrentBid),
      availableDate: normalizeAvailableDatePDT(it.OrderBy ?? it.TimeRemaining),
      bidders: parseBidders(it.BidderCount),
      status: it.Status ?? null,
    }));

    return {
      success: true,
      count: transformed.length,
      data: transformed,
      meta: {
        recordsTotal: rawData.RecordsTotal ?? rawData.recordsTotal ?? null,
      },
    };
  }

  return { success: true, data: rawData };
}
