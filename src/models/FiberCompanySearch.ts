import mongoose, { Schema, Document } from "mongoose";

export interface IFiberCompanySearch extends Document {
  requestHash: string; // Hash of the request payload (excluding apiKey)
  data: any; // Full API response from Fiber.ai
  createdAt: Date;
  updatedAt: Date;
}

const fiberCompanySearchSchema = new Schema<IFiberCompanySearch>(
  {
    requestHash: {
      type: String,
      required: true,
      unique: true,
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
fiberCompanySearchSchema.index({ requestHash: 1, createdAt: -1 }); // For finding latest data by request hash

export const FiberCompanySearch = mongoose.model<IFiberCompanySearch>("FiberCompanySearch", fiberCompanySearchSchema);

