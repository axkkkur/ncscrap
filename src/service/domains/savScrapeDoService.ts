import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import { scrapedoGetHtml } from "../../config/scrapedo";

export type SavBidRow = { bidder: string; bid: string; date: string };

export interface SavBidHistoryResult {
  success: boolean;
  url: string;
  count: number;
  data: any[];
  note?: string;
}

const WAIT_SELECTOR = ".card-body table tbody tr";
const WIDTH = 1920;
const HEIGHT = 1080;

export async function scrapeSavBidHistoryViaScrapeDo(domain: string, auctionId: string, headers: Record<string,string> = {}): Promise<SavBidHistoryResult> {
  const targetUrl = `https://www.sav.com/auctions/details/${encodeURIComponent(String(auctionId).trim())}/${encodeURIComponent(String(domain).trim())}`;

  const html = await scrapedoGetHtml(
    targetUrl,
    { render: true, waitSelector: WAIT_SELECTOR, width: WIDTH, height: HEIGHT, super: true },
    headers,
  );

  const $ = cheerio.load(html);

  const allTables = $("table").toArray() as AnyNode[];
  let table: cheerio.Cheerio<AnyNode> | null = null;
  let idxBidder = 0, idxBid = 1, idxDate = 2;

  for (const t of allTables) {
    const $t = $(t as any);
    const headersCells = $t
      .find("thead th, thead td, tr th")
      .toArray()
      .map((el) => $(el as any).text().trim().toLowerCase());

    const hasBidder = headersCells.some((h) => /bidder|user/.test(h));
    const hasBid = headersCells.some((h) => /^(bid|amount|price)$/.test(h)) || headersCells.some((h) => /(amount|price)/.test(h));
    const hasDate = headersCells.some((h) => /date|time/.test(h));

    if ((hasBidder && hasBid) || (hasBid && hasDate) || (hasBidder && hasDate)) {
      const card = $t.closest(".card");
      const cardTitle = card.find(".card-header, h2, h3").first().text().trim().toLowerCase();
      if (/bid\s*history/.test(cardTitle)) {
        const ib = headersCells.findIndex((h) => /bidder|user/.test(h));
        const iaExact = headersCells.findIndex((h) => /^(bid|amount|price)$/.test(h));
        const iaLoose = headersCells.findIndex((h) => /(amount|price)/.test(h));
        const id = headersCells.findIndex((h) => /date|time/.test(h));
        if (ib >= 0) idxBidder = ib;
        if (iaExact >= 0) idxBid = iaExact; else if (iaLoose >= 0) idxBid = iaLoose;
        if (id >= 0) idxDate = id;
        table = $t;
        break;
      }
    }
  }

  if (!table || !table.length) {
    const bidCard = $(".card").filter((_, el) => /bid\s*history/i.test($(el).find(".card-header, h2, h3").text()));
    const candidate = bidCard.find("table").first();
    if (candidate.length) table = candidate as any;
  }

  if (!table || !table.length) {
    return { success: true, url: targetUrl, count: 0, data: [], note: "Could not locate the Bid History table." };
  }

  const rowsEl = table.find("tbody tr").toArray() as AnyNode[];
  const headerCells = table.find("thead th, thead td, tr th").toArray();
  if (headerCells.length) {
    const heads = headerCells.map((h) => $(h as any).text().trim().toLowerCase());
    const ib = heads.findIndex((h) => /bidder|user/.test(h));
    const iaExact = heads.findIndex((h) => /^(bid|amount|price)$/.test(h));
    const iaLoose = heads.findIndex((h) => /(amount|price)/.test(h));
    const id = heads.findIndex((h) => /date|time/.test(h));
    if (ib >= 0) idxBidder = ib;
    if (iaExact >= 0) idxBid = iaExact; else if (iaLoose >= 0) idxBid = iaLoose;
    if (id >= 0) idxDate = id;
  }

  const items = rowsEl
    .map((tr) => {
      const tds = $(tr as any).find("td, th").toArray() as AnyNode[];
      if (tds.length < 2) return null;
      const text = (el?: AnyNode) => (el ? $(el as any).text() : "").replace(/\s+/g, " ").trim();
      const bidder = text(tds[Math.min(idxBidder, tds.length - 1)]);
      const bid = text(tds[Math.min(idxBid, tds.length - 1)]);
      const date = text(tds[Math.min(idxDate, tds.length - 1)]);
      const looksLikeBid = /\$|€|£|₹|¥|[0-9]/.test(bid) && !!bidder && !!date;
      return looksLikeBid ? { bidder, bid, date } : null;
    })
    .filter((x): x is SavBidRow => Boolean(x));

  const normalized = items.map((it) => ({
    name: it.bidder,
    bid: (() => {
      const n = parseFloat(String(it.bid).replace(/[^0-9.]/g, ''));
      return Number.isFinite(n) ? n : 0;
    })(),
    date: (() => {
      const m = String(it.date).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(am|pm)\s+(CDT|CST)$/i);
      if (!m) return String(it.date);
      const mm = parseInt(m[1], 10);
      const dd = parseInt(m[2], 10);
      const yyyy = parseInt(m[3], 10);
      let hh = parseInt(m[4], 10);
      const min = parseInt(m[5], 10);
      const ap = m[6].toLowerCase();
      const tz = m[7].toUpperCase();
      if (ap === 'pm' && hh < 12) hh += 12;
      if (ap === 'am' && hh === 12) hh = 0;
      const offset = tz === 'CDT' ? 5 : 6; // CDT=UTC-5, CST=UTC-6
      const utcMs = Date.UTC(yyyy, mm - 1, dd, hh + offset, min, 0);
      return new Date(utcMs).toISOString();
    })(),
    auto: false,
  }));

  return { success: true, url: targetUrl, count: normalized.length, data: normalized };
}


