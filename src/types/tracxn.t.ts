/**
 * Type definitions for Tracxn company data
 */

export interface TracxnSocials {
  x: string | null;
  facebook: string | null;
  linkedin: string | null;
  instagram: string | null;
}

export interface TracxnAbout {
  description: string;
  companyDetails?: string | null;
  website: string | null;
  socials: TracxnSocials;
  email: string | null;
  phone: string | null;
  registeredAddress: string | null;
  industry: string | null;
}

export interface TracxnRanking {
  rank: number | null;
  totalCompetitors: number | null;
}

export interface TracxnRevenue {
  amount: string | null;
  asOn: string | null;
}

export interface TracxnEmployeeCount {
  range: string | null;
  asOn: string | null;
}

export interface TracxnKeyMetrics {
  foundedYear: string | null;
  location: string | null;
  stage: string | null;
  ranking: TracxnRanking;
  annualRevenue: TracxnRevenue;
  employeeCount: TracxnEmployeeCount;
}

export interface TracxnLegalEntity {
  name: string;
  cin: string | null;
  dateOfIncorporation: string | null;
  revenue: string | null;
  employeeCount: string | null;
  country: string | null;
  status: string | null;
}

export interface TracxnFunding {
  totalFunding: string | null;
  rounds: number;
  message: string | null;
  latestFundingRound?: string | null;
}

export interface TracxnFounder {
  name: string;
  profileUrl: string | null;
  role: string | null;
  description: string | null;
}

export interface TracxnBoardMember {
  name: string;
  type: string | null;
  representing: string | null;
  status: string | null;
  duration: string | null;
  profileUrl: string | null;
}

export interface TracxnTeam {
  founders: TracxnFounder[];
  boardMembers: TracxnBoardMember[];
}

export interface TracxnCompetitor {
  rank: number | null;
  name: string;
  foundedYear: string | null;
  location: string | null;
  stage: string | null;
  description: string | null;
  totalFunding: string | null;
  investors: string[];
  tracxnScore: string | null;
  url: string | null;
}

export interface TracxnInvestments {
  count: number;
  message: string | null;
}

export interface TracxnCompanyDetails {
  companyName: string;
  query: string;
  about: TracxnAbout;
  keyMetrics: TracxnKeyMetrics;
  legalEntities: TracxnLegalEntity[];
  funding: TracxnFunding;
  team: TracxnTeam;
  competitors: TracxnCompetitor[];
  investments: TracxnInvestments;
  tracxnUrl: string;
}

export interface JinaSearchResult {
  title: string;
  url: string;
  description: string;
  date?: string;
  content?: string;
  usage?: {
    tokens: number;
  };
}

export interface JinaSearchResponse {
  code: number;
  status: number;
  data: JinaSearchResult[];
  meta?: {
    usage: {
      tokens: number;
    };
  };
}

