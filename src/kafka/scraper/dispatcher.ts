import { ScraperRequestEvent } from "./dto/ScraperRequestEvent";
import {
  validateNamecheapParams,
  scrapeNamecheapBidHistory,
} from "../../service/domains/namecheapService";

import {
  validateDynadotParams,
  scrapeDynadotBidHistory,
} from "../../service/domains/dynadotService";

import {
  validateDropCatchParams,
  getDropCatchBidHistory,
} from "../../service/domains/dropcatchService";

import {
  validateGoDaddyParams,
  scrapeGoDaddyBidHistory,
} from "../../service/domains/godaddyService";

import {
  validateSnapnamesParams,
  scrapeSnapnamesAuction,
} from "../../service/domains/snapnamesService";

import { SavScraper } from "../../service/domains/sav";
import { scrapeSavBidHistoryViaScrapeDo } from "../../service/domains/savScrapeDoService";
import { scrapeSavBidHistory } from "../../service/domains/savZenrowsService";
import { scrapeSnapnamesViaScrapeDo } from "../../service/domains/snapnamesScrapeDoService";
import { scrapeDynadotBidHistoryViaScrapeDo } from "../../service/domains/dynadotScrapeDoService";

export async function dispatchScrape(event: ScraperRequestEvent): Promise<any> {
  const payload = event.payload as any;
  const { platform, strategy } = event.target;

  switch (platform) {
    case "namecheap": {
      if (strategy !== "bid_history") break;

      const v = validateNamecheapParams({ domain: payload?.domain });
      if (!v.isValid) throw new Error(v.error);

      return scrapeNamecheapBidHistory({
        domain: payload.domain,
        provider: payload.provider, // 👈 scrapingbee | scrapedo
      });
    }

    
case "dynadot": {
  if (strategy !== "bid_history") break;

  if (!payload.domain) {
    throw new Error("domain required");
  }

  if (payload.provider === "scrapedo") {
    return scrapeDynadotBidHistoryViaScrapeDo(payload.domain);
  }

  throw new Error(`Unsupported provider for dynadot: ${payload.provider}`);
}

    case "dropcatch": {
      const v = validateDropCatchParams({ domain: payload?.domain });
      if (!v.isValid) throw new Error(v.error);
      return getDropCatchBidHistory({
        domain: payload.domain,
        pageNumber: payload?.pageNumber ?? 1,
        pageSize: payload?.pageSize ?? 50,
      });
    }

    case "godaddy": {
      const v = validateGoDaddyParams({
        domain: payload?.domain,
        auctionId: payload?.auctionId,
      });
      if (!v.isValid) throw new Error(v.error);
      return scrapeGoDaddyBidHistory({
        domain: payload.domain,
        auctionId: String(payload.auctionId),
      });
    }

    case "sav": {
      if (strategy === "active_auction") {
        const scraper = new SavScraper();
        return scraper.scrapeDomains(payload);
      }

      if (strategy === "bid_history") {
        if (!payload.domain || !payload.auctionId) {
          throw new Error("domain and auctionId required");
        }

        if (payload.provider === "scrapedo") {
          return scrapeSavBidHistoryViaScrapeDo(
            payload.domain,
            payload.auctionId
          );
        }

        if (payload.provider === "zenrows") {
          return scrapeSavBidHistory({
            domain: payload.domain,
            auctionId: payload.auctionId,
          });
        }

        throw new Error(
          `Unsupported provider for SAV bid_history: ${payload.provider}`
        );
      }

      break;
    }

   case "snapnames": {
      const v = validateSnapnamesParams(payload);
      if (!v.isValid) throw new Error(v.error);

      if (payload.provider === "scrapingbee") {
        return scrapeSnapnamesAuction(payload);
      }

      if (payload.provider === "scrapedo") {
        return scrapeSnapnamesViaScrapeDo(payload);
      }

      throw new Error(`Unsupported SnapNames provider`);
    }
  }

  throw new Error(
    `Unsupported scraper combination: ${platform} + ${strategy}`
  );
}