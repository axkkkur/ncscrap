import mongoose, { Schema, Document } from "mongoose";

export interface ISocials extends Document {
  query: string;
  version: number;
  socials: {
    linkedin?: {
      profileUrl: string;
      followers?: number;
      employees?: string;
    };
    facebook?: {
      profileUrl: string;
      likes?: number;
      followers?: number;
    };
    instagram?: {
      profileUrl: string;
      followers?: number;
      followings?: number;
      posts?: number;
    };
    x?: {
      profileUrl: string;
      followings?: number;
      followers?: number;
    };
  };
  createdAt: Date;
  updatedAt: Date;
}

const socialsSchema = new Schema<ISocials>(
  {
    query: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    version: {
      type: Number,
      default: 1,
    },
    socials: {
      linkedin: {
        profileUrl: {
          type: String,
          required: false,
        },
        followers: {
          type: Number,
          required: false,
        },
        employees: {
          type: String,
          required: false,
        },
      },
      facebook: {
        profileUrl: {
          type: String,
          required: false,
        },
        likes: {
          type: Number,
          required: false,
        },
        followers: {
          type: Number,
          required: false,
        },
      },
      instagram: {
        profileUrl: {
          type: String,
          required: false,
        },
        followers: {
          type: Number,
          required: false,
        },
        followings: {
          type: Number,
          required: false,
        },
        posts: {
          type: Number,
          required: false,
        },
      },
      x: {
        profileUrl: {
          type: String,
          required: false,
        },
        followings: {
          type: Number,
          required: false,
        },
        followers: {
          type: Number,
          required: false,
        },
      },
    },
  },
  {
    timestamps: true, // This automatically adds createdAt and updatedAt fields
  }
);

// Indexes for faster queries
socialsSchema.index({ query: 1, createdAt: -1 }); // For finding latest version
socialsSchema.index({ query: 1, version: -1 }); // For version-based queries

// Handle index migration - drop old unique index if it exists
socialsSchema.post("init", async function () {
  try {
    const collection = this.collection;

    // Get all existing indexes
    const indexes = await collection.listIndexes().toArray();

    // Check if the old unique query index exists
    const oldQueryIndex = indexes.find(
      (index) =>
        index.name === "query_1" &&
        index.unique === true &&
        Object.keys(index.key).length === 1 &&
        index.key.query === 1
    );

    if (oldQueryIndex) {
      console.log("Dropping old unique query index...");
      await collection.dropIndex("query_1");
      console.log("Old unique query index dropped successfully");
    }
  } catch (error) {
    // Silently handle errors - index might not exist or already dropped
    console.log("Index migration check completed");
  }
});

export const Socials = mongoose.model<ISocials>("Socials", socialsSchema);
