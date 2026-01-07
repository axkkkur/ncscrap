export const environment = process.env.NODE_ENV!;
export const port = process.env.PORT!;
export const timezone = process.env.TZ!;

export const logDirectory = process.env.LOG_DIR!;

// Cache configuration for socials data
export const socialsCacheDays = parseInt(process.env.SOCIALS_CACHE_DAYS!, 10);

// Fiber AI configuration
export const FIBER_API_KEY = process.env.FIBER_API_KEY!;
export const FIBER_CACHE_DAYS = parseInt(process.env.FIBER_CACHE_DAYS || '7', 10);

export const ZENROWS_API_KEY = process.env.ZENROWS_API_KEY!;
export const SCRAPINGBEE_API_KEY = process.env.SCRAPINGBEE_API_KEY!;
export const SCRAPINGBEE_MAX_CONCURRENCY = parseInt(process.env.SCRAPINGBEE_MAX_CONCURRENCY || '5', 10);

// ZenRows Scraping Browser configuration
export const ZENROWS_BROWSER_WSS = process.env.ZENROWS_BROWSER_WSS!;

// Bounded waits for dynamic content steps (ms)
export const ZENROWS_BROWSER_WAIT_MS = parseInt(process.env.ZENROWS_BROWSER_WAIT_MS!, 10);
export const ZENROWS_BROWSER_SCROLL_WAIT_MS = parseInt(process.env.ZENROWS_BROWSER_SCROLL_WAIT_MS!, 10);

// Kafka / Azure Event Hubs configuration
export const KAFKA_BROKERS = process.env.KAFKA_BROKERS || 'localhost:9092';
export const KAFKA_SSL = ['true', '1', 'yes'].includes((process.env.KAFKA_SSL || '').toLowerCase());
export const KAFKA_USERNAME = process.env.KAFKA_USERNAME || '';
export const KAFKA_PASSWORD = process.env.KAFKA_PASSWORD || '';
export const KAFKA_CLIENT_ID = process.env.KAFKA_CLIENT_ID || 'nk-scraper';
export const KAFKA_CONNECTION_TIMEOUT_MS = parseInt(process.env.KAFKA_CONNECTION_TIMEOUT_MS || '10000', 10);
export const KAFKA_REQUEST_TIMEOUT_MS = parseInt(process.env.KAFKA_REQUEST_TIMEOUT_MS || '30000', 10);

// Scraper Kafka topics
export const SCRAPER_REQUEST_TOPIC = process.env.SCRAPER_REQUEST_TOPIC || 'scraper_request';
export const SCRAPER_RESPONSE_TOPIC = process.env.SCRAPER_RESPONSE_TOPIC || 'scraper_response';

export const SCRAPEDO_TOKEN = process.env.SCRAPEDO_TOKEN

// Jina AI configuration
export const JINA_API_KEY = process.env.JINA_API_KEY!
