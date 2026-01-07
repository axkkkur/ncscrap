import { ScraperRequest } from './types';
import { validateDynadotParams, scrapeDynadotBidHistory } from '../../service/domains/dynadotService';
import { validateNamecheapParams, scrapeNamecheapBidHistory } from '../../service/domains/namecheapService';
import { validateDropCatchParams, getDropCatchBidHistory } from '../../service/domains/dropcatchService';
import { validateGoDaddyParams, scrapeGoDaddyBidHistory } from '../../service/domains/godaddyService';
import { validateSnapnamesParams, scrapeSnapnamesAuction } from '../../service/domains/snapnamesService';
import { SavScraper } from '../../service/domains/sav';
import { scrapeSavBidHistoryViaScrapeDo } from '../../service/domains/savScrapeDoService';

export async function dispatchScrape(req: ScraperRequest): Promise<any> {
  const { platform, strategy, payload } = req;

  switch (platform) {
    case 'dynadot':
      if (strategy === 'bid_history') {
        const v = validateDynadotParams({ domain: payload?.domain });
        if (!v.isValid) throw new Error(v.error || 'Invalid params');
        return await scrapeDynadotBidHistory({ domain: payload.domain });
      }
      break;

    case 'namecheap':
      if (strategy === 'bid_history') {
        const v = validateNamecheapParams({ domain: payload?.domain });
        if (!v.isValid) throw new Error(v.error || 'Invalid params');
        return await scrapeNamecheapBidHistory({ domain: payload.domain });
      }
      break;

    case 'dropcatch':
      if (strategy === 'bid_history') {
        const v = validateDropCatchParams({ domain: payload?.domain });
        if (!v.isValid) throw new Error(v.error || 'Invalid params');
        return await getDropCatchBidHistory({
          domain: payload.domain,
          pageNumber: payload?.pageNumber ?? 1,
          pageSize: payload?.pageSize ?? 50,
        });
      }
      break;

    case 'godaddy':
      if (strategy === 'bid_history') {
        const v = validateGoDaddyParams({ domain: payload?.domain, auctionId: payload?.auctionId });
        if (!v.isValid) throw new Error(v.error || 'Invalid params');
        return await scrapeGoDaddyBidHistory({ domain: payload.domain, auctionId: String(payload.auctionId) });
      }
      break;

    case 'sav':
      if (strategy === 'active_auction') {
        const scraper = new SavScraper();
        const domains = await scraper.scrapeDomains({
          type: payload?.type,
          tlds: payload?.tlds,
          endingBefore: payload?.endingBefore,
          currentBidMin: payload?.currentBidMin,
          currentBidMax: payload?.currentBidMax,
          bidsMin: payload?.bidsMin,
          bidsMax: payload?.bidsMax,
          biddersMin: payload?.biddersMin,
          biddersMax: payload?.biddersMax,
          domainNameSearch: payload?.domainNameSearch,
          page: payload?.page,
        });
        return { success: true, count: domains.length, data: domains };
      }
      if (strategy === 'bid_history') {
        const domain = payload?.domain;
        const auctionId = payload?.auctionId;
        if (!domain || !auctionId) throw new Error('domain and auctionId are required');
        return await scrapeSavBidHistoryViaScrapeDo(String(domain), String(auctionId));
      }
      break;

    case 'snapnames':
      if (strategy === 'active_auction') {
        const v = validateSnapnamesParams(payload || {});
        if (!v.isValid) throw new Error(v.error || 'Invalid params');
        return await scrapeSnapnamesAuction(payload || {});
      }
      break;
  }

  throw new Error(`Unsupported combination: ${platform} + ${strategy}`);
}


