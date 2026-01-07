# NKScrapeMaster API Documentation

## Table of Contents
1. [Overview](#overview)
2. [Auction APIs](#auction-apis)
3. [Domain APIs](#domain-apis)
4. [Fiber AI APIs](#fiber-ai-apis)
5. [Kafka Integration](#kafka-integration)
6. [Configuration](#configuration)


---

## Overview

NKScrapeMaster is a comprehensive domain auction scraping service that supports multiple platforms:
- **Dynadot** - Bid history scraping
- **Namecheap** - Bid history scraping
- **DropCatch** - Bid history via public API
- **GoDaddy** - Bid history scraping
- **Sav.com** - Active auctions & bid history
- **SnapNames** - Active auction listings
- **Fiber.ai** - Company search and data retrieval

The service provides both **REST APIs** and **Kafka-based event-driven scraping**.

---

## Auction APIs

### 1. Dynadot Bid History

**Endpoint:** `POST /api/domains/auctions/dynadot/bid-history`

**Description:** Scrapes Dynadot auction page to fetch bid history for a specific domain. The response includes the auction currency.

**Request Body:**
```json
{
  "domain": "example.com"
}
```

**Response:**
```json
{
  "success": true,
  "url": "https://www.dynadot.com/market/auction/example.com",
  "count": 15,
  "currency": "USD",
  "data": [
    {
      "name": "bidder123",
      "bid": 250.00,
      "date": "2025-10-14T10:30:00.000Z",
      "auto": false
    },
    {
      "name": "bidder456",
      "bid": 240.00,
      "date": "2025-10-14T09:15:00.000Z",
      "auto": true
    }
  ]
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/domains/auctions/dynadot/bid-history \
  -H "Content-Type: application/json" \
  -d '{"domain": "example.com"}'
```

**Error Response:**
```json
{
  "success": false,
  "message": "Domain is required"
}
```

---

### 2. Namecheap Bid History

**Endpoint:** `POST /api/domains/auctions/namecheap/bid-history`

**Description:** Scrapes Namecheap auction page to fetch bid history.

**Request Body:**
```json
{
  "domain": "example.com"
}
```

**Response:**
```json
{
  "success": true,
  "url": "https://www.namecheap.com/market/buy-domains/auction/example.com",
  "count": 8,
  "data": [
    {
      "name": "user789",
      "bid": 150.00,
      "date": "2025-10-14T11:00:00.000Z",
      "auto": false
    }
  ]
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/domains/auctions/namecheap/bid-history \
  -H "Content-Type: application/json" \
  -d '{"domain": "example.com"}'
```

---

### 3. DropCatch Bid History

**Endpoint:** `POST /api/domains/auctions/dropcatch/bid-history`

**Description:** Fetches bid history from DropCatch's public API.

**Request Body:**
```json
{
  "domain": "CosMix.com",
  "pageNumber": 1,
  "pageSize": 50
}
```

**Response:**
```json
{
  "success": true,
  "domain": "CosMix.com",
  "count": 12,
  "data": [
    {
      "name": "dc_user_123",
      "bid": 500.00,
      "date": "2025-10-14T12:00:00.000Z",
      "auto": false
    },
    {
      "name": "dc_user_456",
      "bid": 490.00,
      "date": "2025-10-14T11:45:00.000Z",
      "auto": true
    }
  ]
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/domains/auctions/dropcatch/bid-history \
  -H "Content-Type: application/json" \
  -d '{
    "domain": "CosMix.com",
    "pageNumber": 1,
    "pageSize": 50
  }'
```

**Parameters:**
- `domain` (required): Domain name
- `pageNumber` (optional, default: 1): Page number for pagination
- `pageSize` (optional, default: 50): Number of results per page

---

### 4. GoDaddy Bid History

**Endpoint:** `POST /api/domains/auctions/godaddy/bid-history`

**Description:** Scrapes GoDaddy auction page to fetch bid history.

**Request Body:**
```json
{
  "domain": "bq8.com",
  "auctionId": "664958471"
}
```

**Response:**
```json
{
  "success": true,
  "url": "https://auctions.godaddy.com/trpItemListing.aspx?isc=664958471",
  "count": 20,
  "data": [
    {
      "name": "gd_bidder_1",
      "bid": 1200.00,
      "date": "2025-10-14T13:30:00.000Z",
      "auto": false
    }
  ]
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/domains/auctions/godaddy/bid-history \
  -H "Content-Type: application/json" \
  -d '{
    "domain": "bq8.com",
    "auctionId": "664958471"
  }'
```

**Parameters:**
- `domain` (required): Domain name
- `auctionId` (required): GoDaddy auction ID

---

### 5. Sav.com Bid History

**Endpoint:** `POST /api/domains/auctions/sav/bid-history`

**Description:** Scrapes Sav.com auction details page to fetch bid history using Scrape.do service.

**Request Body:**
```json
{
  "domain": "jeeva.com",
  "auctionId": "7779862"
}
```

**Response:**
```json
{
  "success": true,
  "domain": "jeeva.com",
  "count": 25,
  "data": [
    {
      "name": "r_k_94abad",
      "bid": 2510.00,
      "date": "2025-10-13T15:27:00.000Z",
      "auto": false
    },
    {
      "name": "w_h_f3bee3",
      "bid": 2500.00,
      "date": "2025-10-13T15:27:00.000Z",
      "auto": false
    }
  ]
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/domains/auctions/sav/bid-history \
  -H "Content-Type: application/json" \
  -d '{
    "domain": "jeeva.com",
    "auctionId": "7779862"
  }'
```

**Parameters:**
- `domain` (required): Domain name
- `auctionId` (required): Sav.com auction ID

**Date Format:** All dates are returned in UTC ISO 8601 format. The service automatically converts from CDT/CST timezone to UTC.

**Environment Requirement:** This endpoint uses Scrape.do and requires `SCRAPEDO_TOKEN` to be configured. If missing, the endpoint returns a 502 error.

**Error Response (from logs):**
```json
{
  "success": false,
  "error": "SCRAPEDO_TOKEN is not configured"
}
```

---

### 6. SnapNames Active Auctions

**Endpoint:** `POST /api/domains/snapnames/scrapingbee/scrape`

**Description:** Scrapes SnapNames active auction listings with filtering options.

**Request Body:**
```json
{
  "orderByDateValue": "1",
  "itemsPerPage": "100",
  "listingTypes": [".com", ".net", ".org"]
}
```

**Alternative Request (by listing type codes):**
```json
{
  "orderByDateValue": "1",
  "itemsPerPage": "100",
  "listingTypes": ["inauction", "availableSoon", "buyItNow"]
}
```

**Response:**
```json
{
  "success": true,
  "count": 45,
  "data": [
    {
      "domainName": "example.com",
      "currentBid": 350.00,
      "bidders": 5,
      "timeLeft": "2d 5h",
      "listingType": "inauction"
    }
  ]
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/domains/snapnames/scrapingbee/scrape \
  -H "Content-Type: application/json" \
  -d '{
    "orderByDateValue": "1",
    "itemsPerPage": "100",
    "listingTypes": [".com", ".net", ".org"]
  }'
```

**Parameters:**
- `orderByDateValue` (optional): Sort order ("1" for ascending, "2" for descending)
- `itemsPerPage` (optional, default: "100"): Number of items per page
- `listingTypes` (optional): Array of TLDs (e.g., [".com", ".net"]) or listing types (e.g., ["inauction", "buyItNow"])

Note: Based on runtime logs, the returned `count` can vary from 0 to 500 depending on site state and filters. 503 errors can occur intermittently; retries may succeed.

---

## Domain APIs

### 1. Sav.com Active Auctions (Browser Scraping)

**Endpoint:** `POST /api/domains/sav/scrape`

**Description:** Scrapes Sav.com active auction listings using browser automation with advanced filtering.

**Request Body:**
```json
{
  "type": "Auction",
  "tlds": [".com", ".net"],
  "endingBefore": "24h",
  "currentBidMin": 100,
  "currentBidMax": 5000,
  "bidsMin": 5,
  "bidsMax": 100,
  "biddersMin": 2,
  "biddersMax": 50,
  "domainNameSearch": "tech",
  "page": 1
}
```

**Response:**
```json
{
  "success": true,
  "count": 32,
  "data": [
    {
      "domainName": "techsolutions.com",
      "currentBid": 1250.00,
      "bidders": 12,
      "bids": 45,
      "timeLeft": "5h 23m",
      "auctionType": "Auction",
      "endTime": "2025-10-14T18:30:00.000Z"
    }
  ]
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/domains/sav/scrape \
  -H "Content-Type: application/json" \
  -d '{
    "type": "Auction",
    "tlds": [".com"],
    "currentBidMin": 100,
    "page": 1
  }'
```

**Parameters:**
- `type` (optional): Auction type ("Auction", "BuyNow", etc.)
- `tlds` (optional): Array of TLDs to filter (e.g., [".com", ".net"])
- `endingBefore` (optional): Time filter (e.g., "24h", "7d")
- `currentBidMin` (optional): Minimum current bid amount
- `currentBidMax` (optional): Maximum current bid amount
- `bidsMin` (optional): Minimum number of bids
- `bidsMax` (optional): Maximum number of bids
- `biddersMin` (optional): Minimum number of bidders
- `biddersMax` (optional): Maximum number of bidders
- `domainNameSearch` (optional): Domain name search keyword
- `page` (optional, default: 1): Page number

---

## Fiber AI APIs

### 1. Company Search by Domain

**Endpoint:** `POST /api/fiber/search`

**Description:** Search for company information using Fiber.ai API by domain(s). Supports intelligent caching with configurable cache expiry. Can handle both single domain and bulk domain searches.

**Request Body:**
```json
{
  "domains": "google.com",
  "realData": false,
  "searchParams": {}
}
```

**Bulk Request (Multiple Domains):**
```json
{
  "domains": ["google.com", "microsoft.com", "apple.com"],
  "realData": false,
  "searchParams": {}
}
```

**Response (Single Domain):**
```json
{
  "success": true,
  "domain": "google.com",
  "data": {
    "output": {
      "data": [
        {
          "linkedin_id": "1441",
          "preferred_name": "Google",
          "domains": ["google.com"],
          "employee_count_consensus": {
            "gte": 100000,
            "lte": 200000
          },
          "founded_on_consensus": "1998-09-04",
          "location_consensus": {
            "city": "Mountain View",
            "state_code": "CA",
            "country_code": "USA"
          },
          "standard_industries": ["Software"],
          "linkedin_slugs": ["google"],
          "websites": ["https://www.google.com"]
        }
      ],
      "nextCursor": null
    },
    "chargeInfo": {
      "method": "charged-now",
      "creditsCharged": 1
    }
  },
  "metadata": {
    "cached": false,
    "lastUpdated": "2025-10-14T15:30:00.000Z"
  }
}
```

**Response (Bulk - Multiple Domains):**
```json
{
  "success": true,
  "count": 3,
  "results": [
    {
      "domain": "google.com",
      "success": true,
      "data": {
        "output": {
          "data": [...]
        }
      },
      "metadata": {
        "cached": false,
        "lastUpdated": "2025-10-14T15:30:00.000Z"
      }
    },
    {
      "domain": "microsoft.com",
      "success": true,
      "data": {
        "output": {
          "data": [...]
        }
      },
      "metadata": {
        "cached": true,
        "lastUpdated": "2025-10-13T10:00:00.000Z"
      }
    },
    {
      "domain": "apple.com",
      "success": true,
      "data": {
        "output": {
          "data": [...]
        }
      },
      "metadata": {
        "cached": false,
        "lastUpdated": "2025-10-14T15:30:05.000Z"
      }
    }
  ]
}
```

**Example cURL (Single Domain with Cache):**
```bash
curl -X POST http://localhost:3000/api/fiber/search \
  -H "Content-Type: application/json" \
  -d '{
    "domains": "google.com",
    "realData": false
  }'
```

**Example cURL (Single Domain - Force Fresh Data):**
```bash
curl -X POST http://localhost:3000/api/fiber/search \
  -H "Content-Type: application/json" \
  -d '{
    "domains": "google.com",
    "realData": true
  }'
```

**Example cURL (Bulk Domain Search):**
```bash
curl -X POST http://localhost:3000/api/fiber/search \
  -H "Content-Type: application/json" \
  -d '{
    "domains": ["google.com", "microsoft.com", "apple.com"],
    "realData": false
  }'
```

**Example cURL (With Additional Search Parameters):**
```bash
curl -X POST http://localhost:3000/api/fiber/search \
  -H "Content-Type: application/json" \
  -d '{
    "domains": "google.com",
    "realData": false,
    "searchParams": {
      "headquartersCountryCode": {
        "anyOf": ["USA"]
      },
      "employeeCountV2": {
        "lowerBoundExclusive": 1000,
        "upperBoundInclusive": 100000
      }
    }
  }'
```

**Parameters:**
- `domains` (required): Single domain as string or array of domains for bulk search
- `realData` (optional, default: `false`): 
  - `true`: Always fetch fresh data from Fiber.ai API, bypass cache
  - `false`: Check cache first; if data exists and is less than `FIBER_CACHE_DAYS` old, return cached data; otherwise fetch from API
- `searchParams` (optional): Additional search parameters to pass to Fiber.ai API. See [Fiber.ai API Documentation](https://api.fiber.ai/docs) for available options.

**Caching Behavior:**
- When `realData = false`:
  - System checks MongoDB for existing data for each domain
  - If cached data exists and is less than `FIBER_CACHE_DAYS` old (default: 7 days), returns cached data
  - If no cached data exists or cache is expired, fetches from Fiber.ai API and saves to database
- When `realData = true`:
  - Always fetches fresh data from Fiber.ai API
  - Updates database with new data
  - Returns fresh API response

**Cache Configuration:**
- Cache expiry is controlled by `FIBER_CACHE_DAYS` environment variable (default: 7 days)
- Each domain is cached independently
- Cache is stored in MongoDB `fiber` collection

**Error Response:**
```json
{
  "success": false,
  "error": "domains is required (string or array of strings)"
}
```

**Error Response (API Error):**
```json
{
  "domain": "invalid-domain.com",
  "success": false,
  "error": "Fiber API error: 400 - Invalid domain format"
}
```

**Bulk Error Response:**
```json
{
  "success": false,
  "count": 3,
  "results": [
    {
      "domain": "google.com",
      "success": true,
      "data": {...}
    },
    {
      "domain": "invalid-domain",
      "success": false,
      "error": "Invalid domain format"
    },
    {
      "domain": "microsoft.com",
      "success": true,
      "data": {...}
    }
  ]
}
```

**Response Data Structure:**
The API returns the full Fiber.ai response structure, which includes:
- `output.data`: Array of company objects with detailed information including:
  - Company names, domains, LinkedIn information
  - Employee counts, funding information
  - Location data, industries
  - Social media links, contact information
  - And much more (see Fiber.ai API documentation for complete schema)
- `output.nextCursor`: Pagination cursor for retrieving more results
- `chargeInfo`: Information about API credits charged

**Environment Requirements:**
- `FIBER_API_KEY`: Your Fiber.ai API key (required)
- `FIBER_CACHE_DAYS`: Cache expiry in days (optional, default: 7)
- MongoDB connection must be configured for caching to work

**Notes:**
- Domains are automatically normalized (lowercased and trimmed)
- Bulk requests process domains sequentially to respect API rate limits
- Each domain in a bulk request is cached independently
- The `metadata.cached` field indicates whether the returned data came from cache
- The `metadata.lastUpdated` field shows when the data was last fetched/updated

---

## Kafka Integration

### Overview

The Kafka integration enables event-driven scraping where you can publish scraping requests to a Kafka topic and receive results asynchronously on another topic.

**Topics:**
- **Request Topic:** `scraper_request` (configurable via `SCRAPER_REQUEST_TOPIC`)
- **Response Topic:** `scraper_response` (configurable via `SCRAPER_RESPONSE_TOPIC`)

**Consumer Group:** `nk-scraper-consumer`

### Message Schemas

#### Scraper Request Schema

```typescript
{
  request_type: 'scraper_request',
  request_id: string,           // Unique identifier for tracking
  platform: Platform,           // 'dynadot' | 'sav' | 'namecheap' | 'dropcatch' | 'godaddy' | 'snapnames'
  strategy: Strategy,           // 'bid_history' | 'active_auction' | 'other'
  metadata?: Record<string, any>, // Optional metadata for tracking
  payload: any                  // Platform-specific parameters
}
```

#### Scraper Response Schema

```typescript
{
  request_type: 'scraper_response',
  request_id: string,           // Matches the request_id from request
  platform: Platform,
  strategy: Strategy,
  metadata?: Record<string, any>,
  result: {
    success: boolean,
    data?: any,                 // Present if success: true
    error?: string              // Present if success: false
  },
  processedAt: string           // ISO 8601 timestamp
}
```

---

### Supported Platform + Strategy Combinations

| Platform | Strategy | Payload Requirements |
|----------|----------|---------------------|
| `dynadot` | `bid_history` | `{ domain: string }` |
| `namecheap` | `bid_history` | `{ domain: string }` |
| `dropcatch` | `bid_history` | `{ domain: string, pageNumber?: number, pageSize?: number }` |
| `godaddy` | `bid_history` | `{ domain: string, auctionId: string }` |
| `sav` | `bid_history` | `{ domain: string, auctionId: string }` |
| `sav` | `active_auction` | `{ type?: string, tlds?: string[], page?: number, ... }` |
| `snapnames` | `active_auction` | `{ orderByDateValue?: string, itemsPerPage?: string, listingTypes?: string[] }` |

---

### Kafka Request Examples

#### 1. Dynadot Bid History Request

```json
{
  "request_type": "scraper_request",
  "request_id": "dynadot-req-1697234567890",
  "platform": "dynadot",
  "strategy": "bid_history",
  "metadata": {
    "source": "api-gateway",
    "userId": "user123"
  },
  "payload": {
    "domain": "example.com"
  }
}
```

**Expected Response:**
```json
{
  "request_type": "scraper_response",
  "request_id": "dynadot-req-1697234567890",
  "platform": "dynadot",
  "strategy": "bid_history",
  "metadata": {
    "source": "api-gateway",
    "userId": "user123"
  },
  "result": {
    "success": true,
    "data": {
      "success": true,
      "url": "https://www.dynadot.com/market/auction/example.com",
      "count": 15,
      "data": [
        {
          "name": "bidder123",
          "bid": 250.00,
          "date": "2025-10-14T10:30:00.000Z",
          "auto": false
        }
      ]
    }
  },
  "processedAt": "2025-10-14T14:30:00.000Z"
}
```

---

#### 2. Namecheap Bid History Request

```json
{
  "request_type": "scraper_request",
  "request_id": "namecheap-req-1697234567891",
  "platform": "namecheap",
  "strategy": "bid_history",
  "metadata": {
    "priority": "high"
  },
  "payload": {
    "domain": "magpress.com"
  }
}
```

---

#### 3. DropCatch Bid History Request

```json
{
  "request_type": "scraper_request",
  "request_id": "dropcatch-req-1697234567892",
  "platform": "dropcatch",
  "strategy": "bid_history",
  "metadata": {
    "retryCount": 0
  },
  "payload": {
    "domain": "CosMix.com",
    "pageNumber": 1,
    "pageSize": 50
  }
}
```

---

#### 4. GoDaddy Bid History Request

```json
{
  "request_type": "scraper_request",
  "request_id": "godaddy-req-1697234567893",
  "platform": "godaddy",
  "strategy": "bid_history",
  "metadata": {
    "source": "scheduled-job"
  },
  "payload": {
    "domain": "bq8.com",
    "auctionId": "664958471"
  }
}
```

---

#### 5. Sav.com Bid History Request

```json
{
  "request_type": "scraper_request",
  "request_id": "sav-bid-req-1697234567894",
  "platform": "sav",
  "strategy": "bid_history",
  "metadata": {
    "source": "user-request"
  },
  "payload": {
    "domain": "jeeva.com",
    "auctionId": "7779862"
  }
}
```

**Expected Response:**
```json
{
  "request_type": "scraper_response",
  "request_id": "sav-bid-req-1697234567894",
  "platform": "sav",
  "strategy": "bid_history",
  "metadata": {
    "source": "user-request"
  },
  "result": {
    "success": true,
    "data": {
      "success": true,
      "url": "https://www.sav.com/auctions/details/7779862/jeeva.com",
      "count": 25,
      "data": [
        {
          "name": "r_k_94abad",
          "bid": 2510.00,
          "date": "2025-10-13T15:27:00.000Z",
          "auto": false
        }
      ]
    }
  },
  "processedAt": "2025-10-14T14:35:00.000Z"
}
```

---

#### 6. Sav.com Active Auction Request

```json
{
  "request_type": "scraper_request",
  "request_id": "sav-active-req-1697234567895",
  "platform": "sav",
  "strategy": "active_auction",
  "metadata": {
    "batchId": "batch-001"
  },
  "payload": {
    "type": "Auction",
    "tlds": [".com", ".net"],
    "currentBidMin": 100,
    "currentBidMax": 5000,
    "page": 1
  }
}
```

**Expected Response:**
```json
{
  "request_type": "scraper_response",
  "request_id": "sav-active-req-1697234567895",
  "platform": "sav",
  "strategy": "active_auction",
  "metadata": {
    "batchId": "batch-001"
  },
  "result": {
    "success": true,
    "data": {
      "success": true,
      "count": 32,
      "data": [
        {
          "domainName": "techsolutions.com",
          "currentBid": 1250.00,
          "bidders": 12,
          "timeLeft": "5h 23m"
        }
      ]
    }
  },
  "processedAt": "2025-10-14T14:40:00.000Z"
}
```

---

#### 7. SnapNames Active Auction Request

```json
{
  "request_type": "scraper_request",
  "request_id": "snapnames-req-1697234567896",
  "platform": "snapnames",
  "strategy": "active_auction",
  "metadata": {
    "source": "daily-scan"
  },
  "payload": {
    "orderByDateValue": "1",
    "itemsPerPage": "100",
    "listingTypes": [".com", ".net", ".org"]
  }
}
```

---

### Error Response Example

When a scraping request fails, you'll receive an error response:

```json
{
  "request_type": "scraper_response",
  "request_id": "dynadot-req-1697234567890",
  "platform": "dynadot",
  "strategy": "bid_history",
  "metadata": {
    "source": "api-gateway"
  },
  "result": {
    "success": false,
    "error": "Domain is required"
  },
  "processedAt": "2025-10-14T14:30:00.000Z"
}
```

Additional real-world errors observed in logs:
- ScrapingBee 401/500 responses for Dynadot/GoDaddy; the system retries with alternate proxies where applicable.
- SnapNames may return HTTP 503 intermittently; subsequent attempts often succeed.
- Sav.com Bid History returns 502 with `SCRAPEDO_TOKEN` missing, as noted above.

---

## How to Use Kafka Integration

### Prerequisites

1. **Kafka Cluster:** Ensure you have access to a Kafka cluster (local or cloud-based like Azure Event Hubs)
2. **Environment Variables:** Configure the following in your `.env` file:

```env
# Kafka Configuration
KAFKA_BROKERS=localhost:9092
KAFKA_CLIENT_ID=nk-scraper
KAFKA_USERNAME=
KAFKA_PASSWORD=
KAFKA_SSL=false
KAFKA_CONNECTION_TIMEOUT_MS=10000
KAFKA_REQUEST_TIMEOUT_MS=30000

# Kafka Topics
SCRAPER_REQUEST_TOPIC=scraper_request
SCRAPER_RESPONSE_TOPIC=scraper_response

# Scraping Service Tokens
SCRAPINGBEE_API_KEY=your_scrapingbee_key
SCRAPINGBEE_MAX_CONCURRENCY=5
SCRAPEDO_TOKEN=your_scrapedo_token
ZENROWS_API_KEY=your_zenrows_key
```

---

### Producing Scraper Requests (Node.js Example)

```javascript
const { Kafka } = require('kafkajs');

// Initialize Kafka client
const kafka = new Kafka({
  clientId: 'my-app',
  brokers: ['localhost:9092'],
});

const producer = kafka.producer();

async function sendScraperRequest() {
  await producer.connect();

  const request = {
    request_type: 'scraper_request',
    request_id: `req-${Date.now()}`,
    platform: 'dropcatch',
    strategy: 'bid_history',
    metadata: { source: 'my-app' },
    payload: {
      domain: 'CosMix.com',
      pageNumber: 1,
      pageSize: 50
    }
  };

  await producer.send({
    topic: 'scraper_request',
    messages: [
      {
        key: request.request_id,
        value: JSON.stringify(request)
      }
    ]
  });

  console.log('Scraper request sent:', request.request_id);
  await producer.disconnect();
}

sendScraperRequest().catch(console.error);
```

---

### Consuming Scraper Responses (Node.js Example)

```javascript
const { Kafka } = require('kafkajs');

// Initialize Kafka client
const kafka = new Kafka({
  clientId: 'my-app',
  brokers: ['localhost:9092'],
});

const consumer = kafka.consumer({ groupId: 'my-app-consumer' });

async function consumeScraperResponses() {
  await consumer.connect();
  await consumer.subscribe({
    topic: 'scraper_response',
    fromBeginning: false
  });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      const response = JSON.parse(message.value.toString());

      console.log('Received scraper response:');
      console.log('Request ID:', response.request_id);
      console.log('Platform:', response.platform);
      console.log('Strategy:', response.strategy);
      console.log('Success:', response.result.success);

      if (response.result.success) {
        console.log('Data:', response.result.data);
        // Process the scraped data here
      } else {
        console.error('Error:', response.result.error);
        // Handle the error here
      }
    },
  });
}

consumeScraperResponses().catch(console.error);
```

---

### Full Request-Response Cycle Example (Node.js)

```javascript
const { Kafka } = require('kafkajs');

const kafka = new Kafka({
  clientId: 'test-client',
  brokers: ['localhost:9092'],
});

async function testScraperFlow() {
  const producer = kafka.producer();
  const consumer = kafka.consumer({
    groupId: `test-${Date.now()}`
  });

  const requestId = `test-${Date.now()}`;

  // Connect producer and consumer
  await producer.connect();
  await consumer.connect();

  // Subscribe to response topic
  await consumer.subscribe({
    topic: 'scraper_response',
    fromBeginning: false
  });

  // Set up response listener
  const responsePromise = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error('Timeout waiting for response'));
    }, 60000);

    consumer.run({
      eachMessage: async ({ message }) => {
        const response = JSON.parse(message.value.toString());
        if (response.request_id === requestId) {
          clearTimeout(timeout);
          resolve(response);
        }
      }
    });
  });

  // Wait for consumer to join group
  await new Promise((resolve) => {
    consumer.on(consumer.events.GROUP_JOIN, resolve);
  });

  // Send scraper request
  const request = {
    request_type: 'scraper_request',
    request_id: requestId,
    platform: 'dropcatch',
    strategy: 'bid_history',
    metadata: { test: true },
    payload: {
      domain: 'CosMix.com',
      pageNumber: 1,
      pageSize: 20
    }
  };

  await producer.send({
    topic: 'scraper_request',
    messages: [
      {
        key: requestId,
        value: JSON.stringify(request)
      }
    ]
  });

  console.log('Request sent, waiting for response...');

  // Wait for response
  const response = await responsePromise;

  console.log('Response received:');
  console.dir(response, { depth: 5 });

  // Cleanup
  await consumer.disconnect();
  await producer.disconnect();
}

testScraperFlow().catch(console.error);
```

---

### Python Example (using kafka-python)

#### Producer

```python
from kafka import KafkaProducer
import json
import time

producer = KafkaProducer(
    bootstrap_servers=['localhost:9092'],
    value_serializer=lambda v: json.dumps(v).encode('utf-8')
)

request = {
    'request_type': 'scraper_request',
    'request_id': f'req-{int(time.time() * 1000)}',
    'platform': 'dropcatch',
    'strategy': 'bid_history',
    'metadata': {'source': 'python-app'},
    'payload': {
        'domain': 'CosMix.com',
        'pageNumber': 1,
        'pageSize': 50
    }
}

producer.send('scraper_request', key=request['request_id'].encode(), value=request)
producer.flush()
print(f"Request sent: {request['request_id']}")
```

#### Consumer

```python
from kafka import KafkaConsumer
import json

consumer = KafkaConsumer(
    'scraper_response',
    bootstrap_servers=['localhost:9092'],
    group_id='python-consumer',
    value_deserializer=lambda m: json.loads(m.decode('utf-8')),
    auto_offset_reset='latest'
)

print("Waiting for scraper responses...")

for message in consumer:
    response = message.value
    print(f"\nReceived response:")
    print(f"Request ID: {response['request_id']}")
    print(f"Platform: {response['platform']}")
    print(f"Strategy: {response['strategy']}")
    print(f"Success: {response['result']['success']}")

    if response['result']['success']:
        print(f"Data count: {response['result']['data'].get('count', 0)}")
    else:
        print(f"Error: {response['result']['error']}")
```

---

## Configuration

### Environment Variables

```env
# Server Configuration
NODE_ENV=development
PORT=3000
TZ=UTC

# Logging
LOG_DIR=./logs
LOG_LEVEL=debug
SOCIALS_CACHE_DAYS=30

# Fiber AI Configuration
FIBER_API_KEY=your_fiber_api_key_here
FIBER_CACHE_DAYS=7

# ScrapingBee Configuration
SCRAPINGBEE_API_KEY=your_api_key_here
SCRAPINGBEE_MAX_CONCURRENCY=5

# Scrape.do Configuration
SCRAPEDO_TOKEN=your_token_here

# ZenRows Configuration
ZENROWS_API_KEY=your_api_key_here
ZENROWS_BROWSER_WSS=wss://your-browser-endpoint
ZENROWS_BROWSER_WAIT_MS=3000
ZENROWS_BROWSER_SCROLL_WAIT_MS=1000

# Kafka Configuration
KAFKA_BROKERS=localhost:9092
KAFKA_CLIENT_ID=nk-scraper
KAFKA_USERNAME=
KAFKA_PASSWORD=
KAFKA_SSL=false
KAFKA_CONNECTION_TIMEOUT_MS=10000
KAFKA_REQUEST_TIMEOUT_MS=30000

# Kafka Topics
SCRAPER_REQUEST_TOPIC=scraper_request
SCRAPER_RESPONSE_TOPIC=scraper_response
```

---

### Concurrency Limits

**ScrapingBee Free Tier:** Maximum 5 concurrent requests

The system automatically manages ScrapingBee concurrency using `p-limit` to ensure you don't exceed the free tier limit. This is configured via `SCRAPINGBEE_MAX_CONCURRENCY`.

**Platforms using ScrapingBee:**
- Dynadot (bid_history)
- Namecheap (bid_history)
- GoDaddy (bid_history)
- SnapNames (active_auction)

**Platforms using Scrape.do:**
- Sav.com (bid_history)

**Platforms using ZenRows:**
- Sav.com (active_auction via browser automation)

---

## Testing

### Test Scripts

The project includes comprehensive test scripts:

#### 1. Single Request Test
```bash
npm run test:scraper:kafka
```

Tests a single scraper request (DropCatch bid history) end-to-end.

#### 2. Full Suite Test
```bash
npm run test:scraper:suite
```

Tests all platform + strategy combinations (except deprecated Zenrows implementation).

#### 3. Reset Kafka Topics
```bash
npm run kafka:reset-scraper-topics
```

Deletes and recreates both `scraper_request` and `scraper_response` topics.

#### 4. Run Standalone Consumer
```bash
npm run dev:scraper:consumer
```

Runs the Kafka consumer in standalone mode for testing.

---

## Common Issues & Troubleshooting

### Issue: Kafka Consumer Timeout

**Symptom:** Consumer doesn't receive messages or times out.

**Solution:**
1. Ensure consumer joins the group before producer sends messages
2. Use `consumer.events.GROUP_JOIN` event to wait for group membership
3. Check that topics exist and are properly configured

### Issue: ScrapingBee Rate Limit

**Symptom:** 429 Too Many Requests errors.

**Solution:**
1. Verify `SCRAPINGBEE_MAX_CONCURRENCY` is set to 5 or lower
2. Check your ScrapingBee account quota
3. Consider upgrading to a paid tier for higher concurrency

### Issue: Empty Data Returned

**Symptom:** Scraper returns `count: 0` or empty data array.

**Solution:**
1. Verify the domain/auctionId exists and is valid
2. Check if the target website structure has changed
3. Review logs for parsing errors
4. Ensure scraping service credentials are valid

### Issue: Date Format Inconsistencies

**Symptom:** Dates are in different formats across platforms.

**Solution:**
All dates are now normalized to UTC ISO 8601 format (`YYYY-MM-DDTHH:mm:ss.sssZ`). If you see inconsistencies, ensure you're using the latest version of the service.

---

## Support & Contact

For issues, questions, or feature requests, please contact the development team or create an issue in the project repository.

**Last Updated:** October 14, 2025
**Version:** 2.0.0

