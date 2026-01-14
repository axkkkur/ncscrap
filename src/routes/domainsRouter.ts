import express from "express";
import { getNamecheapScrapingBeeController } from "../controllers/auctions/namecheapApiController";
import { getNamecheapScrapeDoController } from "../controllers/auctions/namecheapScrapeDoController";
import { getDropcatchScrapingBeeController } from "../controllers/auctions/dropcatchScrapingBeeController";
import { getDynadotBidHistoryViaScrapingBee } from "../controllers/auctions/dynadotScrapingBeeApiController";
import { getGodaddyBidHistoryViaScrapingBee } from "../controllers/auctions/godaddyScrapingBeeApiController";
import { scrapeDomains } from "../controllers/domains/savController";
import { getSavAuctionDetailsViaScrapeDo } from "../controllers/auctions/savScrapeDoController";
import { proxySnapnamesViaScrapedo } from "../controllers/auctions/snapnamesScrapingdoController";
import { scrapeSavAuctionDetailsViaZenrows } from "../controllers/auctions/savZenrowsController";
import { scrapeSnapnamesViaScrapingBee } from "../controllers/auctions/snapnamesScrapingbeeController";

const router = express.Router();

// Sav Bid History & Domain Auction Details via SCrapedo
router.post("/auctions/sav/bid-history", getSavAuctionDetailsViaScrapeDo);

// Dynadot Bid History & Domain Auction Details API via ScrapingBee
// router.post(
//   "/auctions/dynadot/bid-history",                          
//   getDynadotBidHistoryViaScrapingBee
// );
// import { getDynadotBidHistoryViaScrapeDo } from "../controllers/auctions/dynadotScrapeDoController";

router.post(
  "/auctions/dynadot/bid-history-scrapedo",
  getDynadotBidHistoryViaScrapingBee
);

// Godaddy Bid History & Domain Auction Details API via ScrapingBee
router.post(
  "/auctions/godaddy/bid-history",
  getGodaddyBidHistoryViaScrapingBee
);

// Namecheap Bid History & Domain Auction Details API via ScrapingBee
router.post(
  "/auctions/namecheap/bid-history",
  getNamecheapScrapingBeeController
);

// Namecheap Bid History & Domain Auction Details API via ScrapeDo
router.post(
  "/auctions/namecheap/bid-history-scrapedo",
  getNamecheapScrapeDoController
);

// DropCatch Bid History & Domain Auction Details API via API
router.post(
  "/auctions/dropcatch/bid-history",
  getDropcatchScrapingBeeController
);

// NameJet Domain Scraper via ScrapingBee
router.post("/snapnames/scrape", proxySnapnamesViaScrapedo);

// SnapNames Active Auctions via ScrapingBee 
router.post("/snapnames/scrapingbee/scrape", scrapeSnapnamesViaScrapingBee);

// Sav Scrape
router.post("/sav/scrape", scrapeDomains);
router.post("/sav/zenrows/bid-history", scrapeSavAuctionDetailsViaZenrows);
export default router;
