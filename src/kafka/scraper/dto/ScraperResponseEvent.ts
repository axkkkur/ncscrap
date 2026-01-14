import { number } from "joi";

export interface ScraperResponseEvent {
  event: "SCRAPER_RESPONSE";
  version: "1.0";
  request_id: string;
  success: boolean;
  target: {
    platform: string;
    strategy: string;
  };
  data?: any;
  error?: string;
  meta: {
    finished_at: string;
    duration_ms?: number;
  };
}
