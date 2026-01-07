#!/usr/bin/env node
'use strict';

require('dotenv/config');
const { Kafka } = require('kafkajs');

const SCRAPER_REQUEST_TOPIC = process.env.SCRAPER_REQUEST_TOPIC || 'scraper_request';
const SCRAPER_RESPONSE_TOPIC = process.env.SCRAPER_RESPONSE_TOPIC || 'scraper_response';

async function main() {
  const clientId = process.env.KAFKA_CLIENT_ID || 'nk-admin';
  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
  const ssl = ['true','1','yes'].includes((process.env.KAFKA_SSL || '').toLowerCase());
  const username = process.env.KAFKA_USERNAME || '';
  const password = process.env.KAFKA_PASSWORD || '';

  const kafka = new Kafka({
    clientId,
    brokers,
    ssl,
    sasl: username && password ? { mechanism: 'plain', username, password } : undefined,
  });

  const admin = kafka.admin();
  await admin.connect();

  const topics = [SCRAPER_REQUEST_TOPIC, SCRAPER_RESPONSE_TOPIC];

  try {
    console.log('Deleting topics if they exist:', topics);
    await admin.deleteTopics({ topics, timeout: 30000 });
  } catch (e) {
    console.warn('Delete topics error (ignored if not existing):', e.message || e);
  }

  // Wait briefly to ensure deletion propagates
  await new Promise(r => setTimeout(r, 2000));

  console.log('Recreating topics:', topics);
  await admin.createTopics({
    topics: topics.map(t => ({ topic: t, numPartitions: 1, replicationFactor: 1 })),
    waitForLeaders: true,
    timeout: 30000,
  });

  console.log('Done. Topics reset.');
  await admin.disconnect();
}

main().catch((err) => {
  console.error('Reset failed:', err);
  process.exit(1);
});


