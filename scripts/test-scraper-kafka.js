#!/usr/bin/env node
'use strict';

require('dotenv/config');
const { Kafka } = require('kafkajs');

const SCRAPER_REQUEST_TOPIC = process.env.SCRAPER_REQUEST_TOPIC || 'scraper_request';
const SCRAPER_RESPONSE_TOPIC = process.env.SCRAPER_RESPONSE_TOPIC || 'scraper_response';

async function main() {
  const clientId = process.env.KAFKA_CLIENT_ID || 'nk-local-test';
  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
  const ssl = ['true','1','yes'].includes((process.env.KAFKA_SSL || '').toLowerCase());
  const username = process.env.KAFKA_USERNAME || '';
  const password = process.env.KAFKA_PASSWORD || '';

  const kafka = new Kafka({
    clientId,
    brokers,
    ssl,
    sasl: username && password ? { mechanism: 'plain', username, password } : undefined,
    connectionTimeout: parseInt(process.env.KAFKA_CONNECTION_TIMEOUT_MS || '10000', 10),
    requestTimeout: parseInt(process.env.KAFKA_REQUEST_TIMEOUT_MS || '30000', 10),
  });

  const producer = kafka.producer();
  const consumer = kafka.consumer({ groupId: `nk-scraper-test-${Date.now()}` });

  const requestId = `req-${Date.now()}`;

  // Choose a lightweight test: dropcatch + bid_history
  const testMessage = {
    request_type: 'scraper_request',
    request_id: requestId,
    platform: 'dropcatch',
    strategy: 'bid_history',
    metadata: { source: 'test-script' },
    payload: {
      domain: 'CosMix.com',
      pageNumber: 1,
      pageSize: 20,
    },
  };

  console.log('Connecting producer & consumer...');
  await producer.connect();
  await consumer.connect();

  await consumer.subscribe({ topic: SCRAPER_RESPONSE_TOPIC, fromBeginning: false });

  const done = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timed out waiting for response')), 60000);

    consumer.run({
      autoCommit: true,
      eachMessage: async ({ message }) => {
        const raw = message.value?.toString();
        if (!raw) return;
        try {
          const resp = JSON.parse(raw);
          if (resp && resp.request_id === requestId) {
            clearTimeout(timeout);
            console.log('Received scraper_response for request_id:', requestId);
            console.dir(resp, { depth: 5 });
            resolve();
          }
        } catch (e) {
          // ignore invalid json
        }
      }
    }).catch(reject);
  });

  // Ensure consumer has joined group before we publish
  await new Promise((resolve) => {
    const onJoin = () => {
      try { consumer.off(consumer.events.GROUP_JOIN, onJoin); } catch (_) {}
      resolve();
    };
    consumer.on(consumer.events.GROUP_JOIN, onJoin);
  });

  console.log('Publishing test scraper_request:', testMessage);
  await producer.send({
    topic: SCRAPER_REQUEST_TOPIC,
    messages: [{ key: requestId, value: JSON.stringify(testMessage) }],
  });

  try {
    await done;
  } finally {
    await consumer.disconnect();
    await producer.disconnect();
  }
}

main().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});


