export interface ScraperRequest {
  request_type: 'scraper_request';
  request_id: string;
  platform: Platform;
  strategy: Strategy;
  metadata?: Record<string, any>;
  payload: any;
}

export interface ScraperSuccess {
  success: true;
  data: any;
}

export interface ScraperFailure {
  success: false;
  error: string;
}

export interface ScraperResponse {
  request_type: 'scraper_response';
  request_id: string;
  platform: Platform;
  strategy: Strategy;
  metadata?: Record<string, any>;
  result: ScraperSuccess | ScraperFailure;
  processedAt: string;
}

export type Platform = 'dynadot' | 'sav' | 'namecheap' | 'dropcatch' | 'godaddy' | 'snapnames';
export type Strategy = 'bid_history' | 'active_auction' | 'other';

export interface ScraperRequest {
  request_type: 'scraper_request';
  request_id: string;
  platform: Platform;
  strategy: Strategy;
  metadata?: Record<string, any>;
  payload: any;
}

export interface ScraperSuccess {
  success: true;
  data: any;
}

export interface ScraperFailure {
  success: false;
  error: string;
}

export interface ScraperResponse {
  request_type: 'scraper_response';
  request_id: string;
  platform: Platform;
  strategy: Strategy;
  metadata?: Record<string, any>;
  result: ScraperSuccess | ScraperFailure;
  processedAt: string;
}


