import mongoose, { Schema, Document } from "mongoose";

export interface IFiber extends Document {
  domain: string;
  data: any; // Full API response from Fiber.ai
  createdAt: Date;
  updatedAt: Date;
}

const fiberSchema = new Schema<IFiber>(
  {
    domain: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    data: {
      type: Schema.Types.Mixed, // Flexible schema to store full API response
      required: true,
    },
  },
  {
    timestamps: true, // This automatically adds createdAt and updatedAt fields
  }
);

// Indexes for faster queries
fiberSchema.index({ domain: 1, createdAt: -1 }); // For finding latest data by domain

export const Fiber = mongoose.model<IFiber>("Fiber", fiberSchema);


