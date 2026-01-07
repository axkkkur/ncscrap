#!/usr/bin/env node
'use strict';

require('dotenv/config');
const { Kafka } = require('kafkajs');

const SCRAPER_REQUEST_TOPIC = process.env.SCRAPER_REQUEST_TOPIC || 'scraper_request';
const SCRAPER_RESPONSE_TOPIC = process.env.SCRAPER_RESPONSE_TOPIC || 'scraper_response';

function createKafka() {
  const clientId = process.env.KAFKA_CLIENT_ID || 'nk-suite';
  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
  const ssl = ['true','1','yes'].includes((process.env.KAFKA_SSL || '').toLowerCase());
  const username = process.env.KAFKA_USERNAME || '';
  const password = process.env.KAFKA_PASSWORD || '';
  return new Kafka({
    clientId,
    brokers,
    ssl,
    sasl: username && password ? { mechanism: 'plain', username, password } : undefined,
    connectionTimeout: parseInt(process.env.KAFKA_CONNECTION_TIMEOUT_MS || '10000', 10),
    requestTimeout: parseInt(process.env.KAFKA_REQUEST_TIMEOUT_MS || '30000', 10),
  });
}

async function runScenario(producer, consumer, req) {
  const requestId = req.request_id;
  await consumer.subscribe({ topic: SCRAPER_RESPONSE_TOPIC, fromBeginning: false });

  // Start the consumer run loop first so GROUP_JOIN can fire
  const resultPromise = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Timeout waiting for ${requestId}`)), 90000);
    consumer.run({
      autoCommit: true,
      eachMessage: async ({ message }) => {
        const raw = message.value?.toString();
        if (!raw) return;
        try {
          const resp = JSON.parse(raw);
          if (resp && resp.request_id === requestId) {
            clearTimeout(timeout);
            resolve(resp);
          }
        } catch(_) {}
      }
    }).catch(reject);
  });

  // Wait until the consumer has joined the group before publishing
  await new Promise((resolve) => {
    const onJoin = () => {
      try { consumer.off(consumer.events.GROUP_JOIN, onJoin); } catch(_) {}
      resolve();
    };
    consumer.on(consumer.events.GROUP_JOIN, onJoin);
  });

  await producer.send({
    topic: SCRAPER_REQUEST_TOPIC,
    messages: [{ key: requestId, value: JSON.stringify(req) }],
  });

  const resp = await resultPromise;
  try { await consumer.stop(); } catch(_) {}
  return resp;
}

function nowId(prefix) { return `${prefix}-${Date.now()}`; }

async function main() {
  const kafka = createKafka();
  const producer = kafka.producer();

  await producer.connect();

  const scenarios = [
    { // dynadot + bid_history
      request_type: 'scraper_request',
      request_id: nowId('dynadot'),
      platform: 'dynadot',
      strategy: 'bid_history',
      metadata: { suite: true },
      payload: { domain: 'dooplan.com' } // example domain used above, adjust if needed
    },
    { // namecheap + bid_history
      request_type: 'scraper_request',
      request_id: nowId('namecheap'),
      platform: 'namecheap',
      strategy: 'bid_history',
      metadata: { suite: true },
      payload: { domain: 'magpress.com' }
    },
    { // dropcatch + bid_history
      request_type: 'scraper_request',
      request_id: nowId('dropcatch'),
      platform: 'dropcatch',
      strategy: 'bid_history',
      metadata: { suite: true },
      payload: { domain: 'CosMix.com', pageNumber: 1, pageSize: 20 }
    },
    { // godaddy + bid_history (requires auctionId)
      request_type: 'scraper_request',
      request_id: nowId('godaddy'),
      platform: 'godaddy',
      strategy: 'bid_history',
      metadata: { suite: true },
      payload: { domain: 'bq8.com', auctionId: '664958471' } // replace with a real auctionId for a true-positive test
    },
    { // sav + active_auction
      request_type: 'scraper_request',
      request_id: nowId('sav-active'),
      platform: 'sav',
      strategy: 'active_auction',
      metadata: { suite: true },
      payload: { type: 'Auction', page: 1, number_per_page: 50 }
    },
    { // snapnames + active_auction
      request_type: 'scraper_request',
      request_id: nowId('snapnames'),
      platform: 'snapnames',
      strategy: 'active_auction',
      metadata: { suite: true },
      payload: {
        "orderByDateValue": "1",
        "itemsPerPage": "500",
        "listingTypes": ["inauction", "availableSoon", "buyItNow"]
      }
    },
    { // sav + bid_history
      request_type: 'scraper_request',
      request_id: nowId('sav-bid-history'),
      platform: 'sav',
      strategy: 'bid_history',
      metadata: { suite: true },
      payload: { domain: "jeeva.com", auctionId: "7779862" }

    }
  ];

  for (const s of scenarios) {
    const consumer = kafka.consumer({ groupId: `nk-suite-${s.request_id}` });
    try {
      await consumer.connect();
      console.log(`\n=== Running scenario: ${s.platform} + ${s.strategy} (request_id=${s.request_id}) ===`);
      const resp = await runScenario(producer, consumer, s);
      console.dir(resp, { depth: 5 });
    } catch (e) {
      console.error(`Scenario failed: ${s.platform} + ${s.strategy}`, e.message || e);
    } finally {
      try { await consumer.disconnect(); } catch(_) {}
    }
  }

  await producer.disconnect();
}

main().catch((err) => {
  console.error('Suite failed:', err);
  process.exit(1);
});


