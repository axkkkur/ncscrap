type MediaResult = {
  linkedin: string | null;
  facebook: string | null;
  instagram: string | null;
  x: string | null;
};

// Detailed social media information types
type LinkedInInfo = {
  profileUrl: string;
  followers: number | null;
  employees: string | null;
};

type FacebookInfo = {
  profileUrl: string;
  likes: number | null;
  followers: number | null;
};

type InstagramInfo = {
  profileUrl: string;
  followers: number | null;
  followings: number | null;
  posts: number | null;
};

type TwitterInfo = {
  profileUrl: string;
  followings: number | null;
  followers: number | null;
};

type DetailedMediaResult = {
  linkedin: LinkedInInfo | null;
  facebook: FacebookInfo | null;
  instagram: InstagramInfo | null;
  x: TwitterInfo | null;
};

type FetchMethod = {
  linkedin: string;
  facebook: string;
  instagram: string;
  x: string;
};

type WebhookPayload = {
  url: string;
  socials: DetailedMediaResult;
  fetchMethod?: FetchMethod;
  executionTime?: number;
  timestamp?: string;
};

// Other types
interface LeadSocialsDetails {
  linkedin: LinkedInInfo | null;
  facebook: FacebookInfo | null;
  instagram: InstagramInfo | null;
  x: TwitterInfo | null;
}

// Interface for original query results
interface QuerySocialsDetails {
  query: string;
  socials: LeadSocialsDetails;
}

export type { 
  MediaResult, 
  LeadSocialsDetails,
  QuerySocialsDetails,
  DetailedMediaResult,
  LinkedInInfo,
  FacebookInfo,
  InstagramInfo,
  TwitterInfo,
  FetchMethod,
  WebhookPayload
};
