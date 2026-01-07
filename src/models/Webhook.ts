import mongoose, { Document, Schema } from 'mongoose';

export interface IWebhook extends Document {
  url: string;
  data: any;
  createdAt: Date;
  updatedAt: Date;
}

const WebhookSchema: Schema = new Schema(
  {
    url: {
      type: String,
      required: true,
      index: true, // Add index for faster lookups
      trim: true,
    },
    data: {
      type: Schema.Types.Mixed, // Flexible schema to store any JSON data
      required: true,
    }
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Create a compound index for efficient lookups
WebhookSchema.index({ url: 1, createdAt: -1 });

export default mongoose.model<IWebhook>('Webhook', WebhookSchema); 