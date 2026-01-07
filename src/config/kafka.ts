import { Kafka } from 'kafkajs';
import {
  KAFKA_CLIENT_ID,
  KAFKA_BROKERS,
  KAFKA_SSL,
  KAFKA_USERNAME,
  KAFKA_PASSWORD,
  KAFKA_CONNECTION_TIMEOUT_MS,
  KAFKA_REQUEST_TIMEOUT_MS,
} from './config';

interface KafkaConfig {
  clientId: string;
  brokers: string;
  ssl: boolean;
  sasl?: {
    mechanism: 'plain';
    username: string;
    password: string;
  };
  connectionTimeout: number;
  requestTimeout: number;
}

const kafkaConfig: KafkaConfig = {
  clientId: KAFKA_CLIENT_ID,
  brokers: KAFKA_BROKERS,
  ssl: KAFKA_SSL,
  sasl: (KAFKA_USERNAME && KAFKA_PASSWORD) ? {
    mechanism: 'plain',
    username: KAFKA_USERNAME,
    password: KAFKA_PASSWORD,
  } : undefined,
  connectionTimeout: KAFKA_CONNECTION_TIMEOUT_MS,
  requestTimeout: KAFKA_REQUEST_TIMEOUT_MS,
};

// Create Kafka instance
const kafka = new Kafka({
  clientId: kafkaConfig.clientId,
  brokers: kafkaConfig.brokers.split(','), // Split comma-separated brokers
  ssl: kafkaConfig.ssl,
  sasl: kafkaConfig.sasl,
  connectionTimeout: kafkaConfig.connectionTimeout,
  requestTimeout: kafkaConfig.requestTimeout,
});

// Single topic configuration for mail events only
export const MAIL_EVENT_TOPIC = 'mail-event-test';

// Export kafka instance and topic
export { kafka };
export default kafkaConfig;
