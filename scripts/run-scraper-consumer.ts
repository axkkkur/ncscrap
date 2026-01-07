import 'dotenv/config';
import { scraperConsumer } from '../src/kafka/scraper/consumer';

(async () => {
  try {
    await scraperConsumer.start();
    // Keep process alive
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    process.stdin.resume();
  } catch (err) {
    console.error('Failed to start scraper consumer', err);
    process.exit(1);
  }
})();


