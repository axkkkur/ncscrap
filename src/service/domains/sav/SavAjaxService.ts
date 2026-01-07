import axios from "axios";
import * as cheerio from "cheerio";
import { logger } from "../../../config/logger";

export interface SavAjaxOptions {
  domainNameSearch?: string;
  type?: string;
  tlds?: string[];
  endingBefore?: number;
  currentBidMin?: number;
  currentBidMax?: number;
  bidsMin?: number;
  bidsMax?: number;
  biddersMin?: number;
  biddersMax?: number;
  number_per_page?: number;
  page?: number; // Which page to retrieve (1, 2, 3, etc.)
}

export interface SavAjaxDomain {
  auction_id: string;
  domain_name: string;
  current_bid: string;
  current_bid_amount: number;
  bidders: number;
  bids: number;
  time_left: string;
  type: string;
  status: string;
  min_bid: string;
  detail_url: string;
}

interface ProxyConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  protocol: string;
}

export interface SavAjaxResponse {
  success: boolean;
  domains: SavAjaxDomain[];
  total_count: number;
}

export class SavAjaxService {
  private static readonly BASE_URL =
    "https://www.sav.com/auctions/load_domains_ajax";
  private proxyConfig: ProxyConfig;

  constructor() {
    this.proxyConfig = {
      host: "gw.dataimpulse.com",
      port: 823,
      username: "c0fbf9b1710f0613ed13",
      password: "2c695af587d074d9",
      protocol: "http",
    };
  }

  async searchDomains(options: SavAjaxOptions = {}): Promise<SavAjaxResponse> {
    const startTime = Date.now();

    try {
      // Set defaults
      const {
        domainNameSearch = "",
        type = "",
        tlds = [],
        endingBefore = 1759208400, // Use the timestamp from your examples
        currentBidMin,
        currentBidMax,
        bidsMin,
        bidsMax,
        biddersMin,
        biddersMax,
        number_per_page = 25,
        page = 1, // Default to page 1
      } = options;

      // Calculate URL number: number_per_page * page_number
      // For page 1: 25 * 1 = 25, but URL should be /0, so we use (page - 1) * number_per_page
      const pageNumber = page;
      const numberPerPage = number_per_page;
      const urlNumber = (pageNumber - 1) * numberPerPage;

      // Construct the URL with urlNumber as the path parameter
      const url = `${SavAjaxService.BASE_URL}/${urlNumber}`;

      // Prepare form data exactly as in working examples
      const formData = new URLSearchParams();
      formData.append("domain_name_search", domainNameSearch);
      formData.append("type", type);

      // Add TLD array
      tlds.forEach((tld) => {
        formData.append("tlds[]", tld);
      });

      formData.append("ending_before", endingBefore.toString());
      formData.append(
        "current_bid_min",
        currentBidMin ? currentBidMin.toString() : ""
      );
      formData.append(
        "current_bid_max",
        currentBidMax ? currentBidMax.toString() : ""
      );
      formData.append("bids_min", bidsMin ? bidsMin.toString() : "");
      formData.append("bids_max", bidsMax ? bidsMax.toString() : "");
      formData.append("bidders_min", biddersMin ? biddersMin.toString() : "");
      formData.append("bidders_max", biddersMax ? biddersMax.toString() : "");
      formData.append("status", "all");
      formData.append("page_number", pageNumber.toString());
      formData.append("number_per_page", numberPerPage.toString());
      formData.append("sort_by", "current_bid_amount");

      logger.info("🚀 Making AJAX request to Sav.com via proxy", {
        url,
        proxy: `${this.proxyConfig.host}:${this.proxyConfig.port}`,
        pageNumber,
        urlNumber,
        numberPerPage,
        options: {
          domainNameSearch,
          type,
          tlds,
          endingBefore,
          currentBidMin,
          currentBidMax,
          bidsMin,
          bidsMax,
          biddersMin,
          biddersMax,
          number_per_page,
        },
      });

      // Import tunnel for proxy support
      const tunnel = require("tunnel");

      // Create tunnel agent for proxy
      const agent = tunnel.httpsOverHttp({
        proxy: {
          host: this.proxyConfig.host,
          port: this.proxyConfig.port,
          proxyAuth: `${this.proxyConfig.username}:${this.proxyConfig.password}`,
        },
      });

      const response = await axios.post(url, formData, {
        httpsAgent: agent,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:141.0) Gecko/20100101 Firefox/141.0",
          Accept: "*/*",
          "Accept-Language": "en-US,en;q=0.5",
          "Accept-Encoding": "gzip, deflate, br, zstd",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
          Origin: "https://www.sav.com",
          Pragma: "no-cache",
          Priority: "u=0",
          Referer: "https://www.sav.com/domains/auctions",
          "Sec-Fetch-Dest": "empty",
          "Sec-Fetch-Mode": "cors",
          "Sec-Fetch-Site": "same-origin",
          "Sec-GPC": "1",
          TE: "trailers",
          "X-Requested-With": "XMLHttpRequest",
        },
        timeout: 30000,
      });

      const duration = Date.now() - startTime;

      if (response.status === 200) {
        // Parse HTML response
        const htmlContent = response.data;
        const domains = this.parseDomainsFromHTML(htmlContent);

        logger.info(
          `✅ Successfully retrieved and parsed domains from Sav.com AJAX in ${duration}ms`,
          {
            domainsCount: domains.length,
            proxy: `${this.proxyConfig.host}:${this.proxyConfig.port}`,
          }
        );

        return {
          success: true,
          domains,
          total_count: domains.length,
        };
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(
        `❌ Failed to retrieve domains from Sav.com AJAX after ${duration}ms`,
        {
          error: error instanceof Error ? error.message : String(error),
          options,
        }
      );

      throw new Error(
        `Failed to fetch domains from Sav.com: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  private parseDomainsFromHTML(htmlContent: string): SavAjaxDomain[] {
    const $ = cheerio.load(htmlContent);
    const domains: SavAjaxDomain[] = [];

    logger.info("📊 Parsing HTML content for domain data...");

    // Find all table rows in tbody (excluding header)
    $("table.domain-details tbody tr").each((index, element) => {
      try {
        const $row = $(element);

        // Extract domain name and auction ID from the link
        const domainLink = $row.find("td").eq(1).find("a");
        const href = domainLink.attr("href") || "";
        const domainName = domainLink.text().trim();

        // Extract auction ID from href: /auctions/details/7532663/stafo.com
        const auctionIdMatch = href.match(/\/auctions\/details\/(\d+)\//);
        const auctionId = auctionIdMatch ? auctionIdMatch[1] : "";

        if (!domainName || !auctionId) {
          logger.warn(`⚠️ Skipping row ${index}: missing domain or auction ID`);
          return;
        }

        // Extract current bid amount
        const currentBidText = $row.find("td").eq(2).text().trim();
        const currentBidMatch = currentBidText.match(/\$([0-9,]+\.?\d*)/);
        const currentBid = currentBidMatch ? currentBidMatch[1] : "0";
        const currentBidAmount = parseFloat(currentBid.replace(/,/g, "")) || 0;

        // Extract bidders count
        const biddersText = $row.find("td").eq(3).text().trim();
        const bidders = parseInt(biddersText) || 0;

        // Extract bids count
        const bidsText = $row.find("td").eq(4).text().trim();
        const bids = parseInt(bidsText) || 0;

        // Extract minimum bid from input placeholder
        const minBidInput = $row.find("input.auction_bid");
        const placeholder = minBidInput.attr("placeholder") || "";
        const minBidMatch = placeholder.match(/\$([0-9,]+\.?\d*)/);
        const minBid = minBidMatch ? `$${minBidMatch[1]}` : currentBidText;

        // Extract time left
        const timeLeft = $row.find("td").eq(6).text().trim();

        // Extract type
        const type = $row.find("td").eq(7).text().trim();

        // Extract status
        const status = $row.find("td").eq(8).text().trim();

        // Construct detail URL
        const detailUrl = `https://www.sav.com${href}`;

        const domainData: SavAjaxDomain = {
          auction_id: auctionId,
          domain_name: domainName,
          current_bid: currentBidText,
          current_bid_amount: currentBidAmount,
          bidders,
          bids,
          time_left: timeLeft,
          type,
          status,
          min_bid: minBid,
          detail_url: detailUrl,
        };

        domains.push(domainData);

        logger.debug(`✅ Parsed domain: ${domainName} - ${currentBidText}`);
      } catch (error) {
        logger.warn(`⚠️ Error parsing row ${index}:`, error);
      }
    });

    logger.info(`📊 Successfully parsed ${domains.length} domains from HTML`);
    return domains;
  }
}
