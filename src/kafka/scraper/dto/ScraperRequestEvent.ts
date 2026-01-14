export interface ScraperRequestEvent {
  event: 'SCRAPER_REQUEST';
  version: '1.0';

  request_id: string;
  priority: number;

  target: {
    platform:
      | 'namecheap'
      | 'godaddy'
      | 'dynadot'
      | 'sav'
      | 'dropcatch'
      | 'snapnames';

    strategy:
      | 'bid_history'
      | 'active_auction'
      | 'other';
  };

  payload: {
    domain: string;
    [key: string]: any;
  };

  meta: {
    source: 'api';
    route: string;
    requested_at: string;
  };
}
