import * as cheerio from 'cheerio';
import { writeFile } from 'fs/promises';
import path from 'path';
import axios from 'axios';
import { jinaSearch } from '../../config/jina';
import { logger } from '../../config/logger';
import { TracxnCompanyDetails } from '../../types/tracxn.t';
import { scrapedoGetHtml } from '../../config/scrapedo';

// Helper function to extract safe error information for logging
function getSafeErrorInfo(error: any): any {
  if (!error) return error;

  const safeError: any = {
    message: error.message || String(error),
    name: error.name,
    stack: error.stack,
  };

  // Extract axios-specific error information
  if (error.isAxiosError) {
    safeError.isAxiosError = true;
    safeError.code = error.code;
    safeError.status = error.response?.status;
    safeError.statusText = error.response?.statusText;
    safeError.url = error.config?.url;
    safeError.method = error.config?.method;
  } else if (error.code) {
    safeError.code = error.code;
  }

  return safeError;
}

// Normalize relative/protocol-relative URLs to absolute
function normalizeUrl(u?: string | null): string | null {
  if (!u) return null;
  const url = u.trim();
  if (!url) return null;
  if (url.startsWith('http')) return url;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `https://tracxn.com${url}`;
  return url;
}

/**
 * Search for company on Tracxn using Jina AI
 */
export async function searchCompanyOnTracxn(companyDomain: string): Promise<string | null> {
  try {
    const searchQuery = `site:tracxn.com "${companyDomain}"`;
    logger.info(`Searching Tracxn for: ${searchQuery}`);

    const searchResults = await jinaSearch(searchQuery);

    if (!searchResults || !searchResults.data || searchResults.data.length === 0) {
      logger.warn(`No Tracxn results found for ${companyDomain}`);
      return null;
    }

    // Prefer company profile URLs first, then fallback to the first result
    const preferred = searchResults.data.find((r: any) => typeof r.url === 'string' && /\/d\/companies\//.test(r.url));
    const result = preferred || searchResults.data[0];
    const tracxnUrl = result.url;

    logger.info(`Found Tracxn URL: ${tracxnUrl}`);
    return tracxnUrl;
  } catch (error: any) {
    logger.error(`Error searching Tracxn for ${companyDomain}:`, getSafeErrorInfo(error));
    throw error;
  }
}

/**
 * Scrape company details from Tracxn HTML
 */
export function scrapeTracxnCompanyDetails(html: string, query: string): TracxnCompanyDetails {
  const $ = cheerio.load(html);

  // Helpers
  const getBody = () => {
    const $body = $('body').clone();
    $body.find('script, style, noscript, svg, iframe, meta, link').remove();
    return $body;
  };

  const pageText = () => getBody().text().replace(/\s+/g, ' ').trim();


  // Extract company name from the page title or header or meta tags
  let companyName =
    $('meta[property="og:title"]').attr('content')?.trim() ||
    $('meta[name="twitter:title"]').attr('content')?.trim() ||
    $('h1').first().text().trim() ||
    $('h2').first().text().trim() ||
    $('.txn--text-headline, .txn--font-bold').first().text().trim() ||
    $('title').text().trim();
  if (companyName) {
    companyName = companyName.replace(/\s*-\s*(Company Profile|Tracxn).*/i, '').trim();
  }

  // Extract about section
  const about = extractAboutSection($, query);

  // Extract key metrics
  const keyMetrics = extractKeyMetrics($);

  // Extract legal entities
  const legalEntities = extractLegalEntities($);

  // Prefer company name from Legal Entities table when present
  if (legalEntities && legalEntities.length > 0) {
    const firstEntityName = legalEntities[0].legalEntityName
      ? legalEntities[0].legalEntityName.split('\n')[0].trim()
      : null;
    if (firstEntityName) {
      companyName = firstEntityName;
    }
  }

  // Extract funding information
  const funding = extractFunding($);

  // Extract team information
  const team = extractTeam($);

  // Extract competitors
  const competitors = extractCompetitors($);

  // Extract investments
  const investments = extractInvestments($);

  const companyDetails: TracxnCompanyDetails = {
    companyName,
    query,
    about,
    keyMetrics,
    legalEntities,
    funding,
    team,
    competitors,
    investments,
    tracxnUrl: '', // This will be set by the controller
  };

  logger.info(`Successfully extracted details for ${companyName}`);
  return companyDetails;
}

/**
 * Extract about section
 */
function extractAboutSection($: cheerio.CheerioAPI, query: string) {
  // Look for description in various possible locations
  let description = '';
  let companyDetails: string | null = null;

  // Try different selectors for description
  const descriptionSelectors = [
    '.txn--seo-companies__question-wrapper',
    '.txn--background-color-white p',
    '.txn--seo-companies__description',
    '.txn--text-body',
    '.txn--font-medium:contains("About") + div',
    'section:contains("About") p'
  ];

  for (const selector of descriptionSelectors) {
    const desc = $(selector).first().text().trim();
    if (desc && desc.length > 10) {
      description = desc;
      break;
    }
  }

  // Company details - explicitly capture the requested block if present
  const detailsEl = $('.txn--margin-bottom-16').first();
  if (detailsEl.length) {
    const detailsText = detailsEl.text().trim();
    if (detailsText && detailsText.length > 10) {
      companyDetails = detailsText;
    }
  }

  // Website - look for links containing the domain
  let website: string | null = null;
  const domain = (query || '').replace(/^https?:\/\//, '').replace(/^www\./, '').trim();
  // Try meta first
  website = $('a[rel="nofollow noopener"]:contains("Website")').attr('href') || null;
  if (!website && domain) {
    $('a[href]').each((_, el) => {
      const href = ($(el).attr('href') || '').trim();
      if (!href) return;
      const absolute = normalizeUrl(href);
      if (absolute && absolute.includes(domain)) {
        website = absolute;
        return false;
      }
    });
  }

  // Socials - only capture LinkedIn per requirement
  const socials: { x: string | null, facebook: string | null, linkedin: string | null, instagram: string | null } = {
    x: null,
    facebook: null,
    linkedin: null,
    instagram: null,
  };
  const linkedinLink = $('a[href*="linkedin.com"]').first().attr('href') || null;
  socials.linkedin = normalizeUrl(linkedinLink);

  // Email - look for email patterns
  let email = null;
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  const textForRegex = $('body').clone().find('script,style,noscript').remove().end().text();
  const emailMatch = textForRegex.match(emailRegex);
  if (emailMatch) {
    email = emailMatch[0];
  }

  // Phone - look for phone patterns
  let phone = null;
  const phoneRegex = /(\+?\d[\d\s\-\(\)]{7,}\d)/;
  const phoneMatch = textForRegex.match(phoneRegex);
  if (phoneMatch) {
    phone = phoneMatch[1].trim();
  }

  // Registered Address - look for address patterns
  let registeredAddress = null;
  // 1) Exact structure: dt label "Registered Address" with dd sibling value
  const regAddrLabel = $('dt.txn--seo-companies__details__label').filter((_, el) => $(el).text().trim().toLowerCase() === 'registered address').first();
  if (regAddrLabel.length) {
    const dd = regAddrLabel.next('dd.txn--seo-companies__details__value');
    const txt = dd.text().trim();
    if (txt) registeredAddress = txt;
  }
  // 2) Fallback to keyword-based search if needed
  if (!registeredAddress) {
    const addressKeywords = ['Registered Address', 'Address', 'FLAT NO', 'SECTOR'];
    for (const keyword of addressKeywords) {
      const addressElement = $(`*:contains("${keyword}")`).filter(function () {
        const tag = (this as any).tagName?.toLowerCase();
        return tag !== 'script' && tag !== 'style' && tag !== 'noscript';
      }).first();
      if (addressElement.length) {
        registeredAddress = addressElement.text().trim();
        break;
      }
    }
  }

  // Industry - look for industry patterns
  let industry = null;
  // 1) Exact structure: dt label "Industry" with dd sibling value
  const industryLabel = $('dt.txn--seo-companies__details__label').filter((_, el) => $(el).text().trim().toLowerCase() === 'industry').first();
  if (industryLabel.length) {
    const dd = industryLabel.next('dd.txn--seo-companies__details__value');
    const txt = dd.text().trim();
    if (txt) industry = txt;
  }
  // 2) Fallback to keyword-based search if needed
  if (!industry) {
    const industryKeywords = ['Industry', 'Sector', 'Business Type'];
    for (const keyword of industryKeywords) {
      const industryElement = $(`*:contains("${keyword}")`).filter(function () {
        const tag = (this as any).tagName?.toLowerCase();
        return tag !== 'script' && tag !== 'style' && tag !== 'noscript';
      }).first();
      if (industryElement.length) {
        // Try to get the value from the next sibling or parent
        const nextSibling = industryElement.next('dd');
        if (nextSibling.length) {
          industry = nextSibling.text().trim();
        } else {
          // Try to extract from the same element or nearby
          const text = industryElement.text().trim();
          const parts = text.split(/[:\n]/);
          if (parts.length > 1) {
            industry = parts.slice(1).join(' ').trim();
          }
        }
        if (industry) break;
      }
    }
  }

  return {
    description,
    companyDetails,
    website,
    socials,
    email,
    phone,
    registeredAddress,
    industry,
  };
}

/**
 * Extract key metrics
 */
function extractKeyMetrics($: cheerio.CheerioAPI) {
  // Look for metrics in various possible locations
  const pageText = $('body').clone().find('script,style,noscript').remove().end().text();

  // Founded Year - look for year patterns
  let foundedYear: string | null = null;
  const yearMatch = pageText.match(/(?:Founded|Established|Since)\s*:?\s*(\d{4})/i);
  if (yearMatch) {
    foundedYear = yearMatch[1];
  }

  // Location - look for location patterns
  let location: string | null = null;
  const locationKeywords = ['Location', 'Headquarters', 'Based in', 'India', 'United States'];
  for (const keyword of locationKeywords) {
    const locationElement = $(`*:contains("${keyword}")`).first();
    if (locationElement.length) {
      const text = locationElement.text();
      const locationMatch = text.match(/(?:Location|Headquarters|Based in)\s*:?\s*([^,\n]+)/i);
      if (locationMatch) {
        location = locationMatch[1].trim();
        break;
      }
    }
  }

  // Stage - prefer Key Metrics block, then fallback to keywords
  let stage: string | null = null;
  const stageBlock = $('.txn--key-metrics__container .txn--text-break-word').filter((_, el) =>
    $(el).find('.txn--font-medium').first().text().trim().toLowerCase() === 'stage'
  ).first();
  if (stageBlock.length) {
    const valueDiv = stageBlock.children('div').eq(1);
    const valueText = valueDiv.text().replace(/\s+/g, ' ').trim();
    stage = valueText || null;
  }
  if (!stage) {
    const stageKeywords = ['Stage', 'Series', 'Seed', 'Pre-seed', 'IPO', 'Acquired', 'Unfunded'];
    for (const keyword of stageKeywords) {
      const stageElement = $(`*:contains("${keyword}")`).first();
      if (stageElement.length) {
        const text = stageElement.text();
        const stageMatch = text.match(/(?:Stage|Series|Seed|Pre-seed|IPO|Acquired|Unfunded)\s*:?\s*([^,\n]+)/i);
        if (stageMatch) {
          stage = stageMatch[1].trim();
          break;
        }
      }
    }
  }

  // Ranking - look for ranking information
  let ranking: { rank: number | null, totalCompetitors: number | null } = { rank: null, totalCompetitors: null };
  const rankingText = pageText.match(/(?:Ranked|Rank)\s*:?\s*(\d+)(?:st|nd|rd|th)?\s*(?:out of|among|in)\s*(\d+)/i);
  if (rankingText) {
    ranking.rank = parseInt(rankingText[1], 10);
    ranking.totalCompetitors = parseInt(rankingText[2], 10);
  }

  // Annual Revenue - try Key Metrics block first, then fallback to regex
  let annualRevenue: { amount: string | null, asOn: string | null } = { amount: null, asOn: null };
  const revenueBlock = $('.txn--key-metrics__container .txn--text-break-word').filter((_, el) =>
    $(el).find('.txn--font-medium').first().text().trim().toLowerCase() === 'annual revenue'
  ).first();
  if (revenueBlock.length) {
    const valueDiv = revenueBlock.children('div').eq(1);
    const valueText = valueDiv.text().replace(/\s+/g, ' ').trim();
    const amountMatch = valueText.match(/([₹$€£]?[\d.,]+\s*(?:K|M|B|Cr|Lac)?)/);
    const asOnMatch = valueText.match(/(as on|as of)\s*[^,\n]+(?:,\s*\d{4})?/i);
    annualRevenue.amount = amountMatch ? amountMatch[1].trim() : null;
    annualRevenue.asOn = asOnMatch ? asOnMatch[0].trim() : null;
  } else {
    const revenueMatch = pageText.match(/(?:Annual Revenue|Revenue)\s*:?\s*([₹$€£]?[\d,]+(?:\.\d+)?[KMB]?)\s*(?:as on|as of)?\s*([^,\n]*)/i);
    if (revenueMatch) {
      annualRevenue.amount = revenueMatch[1].trim();
      annualRevenue.asOn = revenueMatch[2] ? revenueMatch[2].trim() || null : null;
    }
  }

  // Employee Count - try Key Metrics block first, then fallback to regex
  let employeeCount: { range: string | null, asOn: string | null } = { range: null, asOn: null };
  const empBlock = $('.txn--key-metrics__container .txn--text-break-word').filter((_, el) =>
    $(el).find('.txn--font-medium').first().text().trim().toLowerCase() === 'employee count'
  ).first();
  if (empBlock.length) {
    const valueDiv = empBlock.children('div').eq(1);
    const anchorText = valueDiv.find('a').first().text().replace(/\s+/g, ' ').trim();
    const valueText = valueDiv.text().replace(/\s+/g, ' ').trim();
    const asOnMatch = valueText.match(/(as on|as of)\s*[^,\n]+(?:,\s*\d{4})?/i);
    // Prefer anchor text for the range (captures numbers with commas, e.g., "5,263")
    employeeCount.range = anchorText || null;
    employeeCount.asOn = asOnMatch ? asOnMatch[0].trim() : null;
    if (!employeeCount.range) {
      const rangeMatch = valueText.match(/([\d,\.\s\-\+]+)(?=\s*(?:as on|as of)|$)/i);
      employeeCount.range = rangeMatch ? rangeMatch[1].trim() : null;
    }
  } else {
    const employeeMatch = pageText.match(/(?:Employee Count|Employees)\s*:?\s*([\d,\.\s\-\+]+)\s*(?:as on|as of)?\s*([^,\n]*)/i);
    if (employeeMatch) {
      employeeCount.range = employeeMatch[1].trim();
      employeeCount.asOn = employeeMatch[2] ? employeeMatch[2].trim() || null : null;
    }
  }

  return {
    foundedYear,
    location,
    stage,
    ranking,
    annualRevenue,
    employeeCount,
  };
}

/**
 * Extract legal entities from the table
 */
function extractLegalEntities($: cheerio.CheerioAPI) {
  const entities: Array<any> = [];

  const isLegalEntitiesTable = ($table: cheerio.Cheerio<any>): boolean => {
    const headers = $table
      .find('thead th')
      .map((_, th) => $(th).text().trim().toLowerCase())
      .get();

    if (!headers || headers.length === 0) return false;

    const requiredHeaders = [
      'legal entity name',
      'date of incorporation',
      'revenue',
      'latest employee count',
    ];

    return requiredHeaders.every((header) =>
      headers.some((h) => h.includes(header))
    );
  };

  let tables = $('table').filter((_, table) => isLegalEntitiesTable($(table)));

  if (!tables || tables.length === 0) {
    // Fallback: include tables whose first row resembles the expected header
    tables = $('.txn--seo-table, table').filter((_, table) => {
      const $table = $(table);
      if (isLegalEntitiesTable($table)) return true;

      const firstRowCells = $table.find('tr').first().find('th, td');
      if (firstRowCells.length < 5) return false;

      const combinedHeaderText = firstRowCells
        .map((_, cell) => $(cell).text().trim().toLowerCase())
        .get()
        .join(' ');

      return (
        combinedHeaderText.includes('legal entity name') &&
        combinedHeaderText.includes('date of incorporation') &&
        combinedHeaderText.includes('latest employee count')
      );
    });
  }

  tables.each((_, table) => {
    const $table = $(table);
    $table.find('tbody tr').each((_, row) => {
      const entity = parseLegalEntityRow($, $(row));
      if (entity) {
        entities.push(entity);
      }
    });
  });

  return entities;
}

/**
 * Parse a single legal entity row from the table
 * Returns raw column values as strings without parsing
 */
function parseLegalEntityRow($: cheerio.CheerioAPI, $row: cheerio.Cheerio<any>): any {
  const cells = $row.find('td');

  if (cells.length < 2) {
    return null;
  }

  const nameCell = $(cells[0]);
  const parts: string[] = [];

  const anchor = nameCell.find('a').first();
  if (anchor.length) {
    const anchorText = anchor.text().trim();
    if (anchorText) {
      parts.push(anchorText);
    }
  }

  nameCell.find('div').each((_, div) => {
    const text = $(div).text().trim();
    if (text) {
      parts.push(text);
    }
  });

  if (parts.length === 0) {
    const fallbackText = nameCell.text().trim();
    if (fallbackText) {
      parts.push(fallbackText);
    }
  }

  const legalEntityName = parts.join('\n');

  const getCellText = (index: number) =>
    cells.length > index ? $(cells[index]).text().trim() : '';

  // Only return if we have at least a name
  if (!legalEntityName || legalEntityName.length < 2) {
    return null;
  }

  return {
    legalEntityName,
    dateOfIncorporation: getCellText(1),
    revenue: getCellText(2),
    latestEmployeeCount: getCellText(3),
    documents: getCellText(4),
  };
}

/**
 * Extract funding information
 */
function extractFunding($: cheerio.CheerioAPI) {
  const pageText = $('body').clone().find('script,style,noscript').remove().end().text();

  // Look for funding information
  let totalFunding = null;
  let rounds = 0;
  let message = null;
  let latestFundingRound: string | null | undefined = undefined;

  // Try to find total funding amount
  const fundingMatch = pageText.match(/(?:Total Funding|Funding|Raised)\s*:?\s*([₹$€£]?[\d,]+(?:\.\d+)?[KMB]?)/i);
  if (fundingMatch) {
    totalFunding = fundingMatch[1].trim();
  }

  // Try to find number of funding rounds
  const roundsMatch = pageText.match(/(?:Rounds|Funding Rounds)\s*:?\s*(\d+)/i);
  if (roundsMatch) {
    rounds = parseInt(roundsMatch[1], 10);
  }

  // Look for funding section content
  const fundingSelectors = [
    '#funding-and-investors',
    '.txn--seo-companies__question-wrapper',
    '*:contains("funding")',
    '*:contains("investors")'
  ];

  for (const selector of fundingSelectors) {
    const element = $(selector).first();
    if (element.length) {
      const text = element.text().trim();
      if (text && text.length > 10) {
        message = text;
        break;
      }
    }
  }

  // Latest Funding Round from Key Metrics container
  const latestBlock = $('.txn--key-metrics__container .txn--text-break-word').filter((_, el) =>
    $(el).find('.txn--font-medium').first().text().trim().toLowerCase() === 'latest funding round'
  ).first();
    if (latestBlock.length) {
      const valueDiv = latestBlock.children('div').eq(1);
      const valueText = valueDiv.text().replace(/\s+/g, ' ').trim();
      // Keep the whole value as-is so shape stays a single string
      latestFundingRound = valueText || null;
    }

    return {
      totalFunding,
      rounds,
      message,
      latestFundingRound,
    };
}

/**
 * Extract team information
 */
function extractTeam($: cheerio.CheerioAPI) {
  // Extract founders
  const founders: Array<any> = [];

  // Look for founders in various structures
  const founderSelectors = [
    '.txn--seo-companies__question-wrapper ul li',
    'ul li:contains("Founder")',
    'ul li:contains("CEO")',
    'ul li:contains("Co-founder")',
    '*:contains("Founder") li',
    '*:contains("CEO") li'
  ];

  for (const selector of founderSelectors) {
    $(selector).each((_, li) => {
      const $li = $(li);
      const founderLink = $li.find('a').first();
      const name = founderLink.text().trim() || $li.text().trim();
      const profileUrl = normalizeUrl(founderLink.attr('href') || null);
      const role = $li.text().match(/:\s*([^\.]+)/)?.[1]?.trim() ||
                   $li.text().match(/(Founder|CEO|Co-founder|CTO|COO)/i)?.[1] || null;
      const description = $li.text().trim();

      if (name && name.length > 2 && !founders.some(f => f.name === name)) {
        founders.push({
          name,
          profileUrl,
          role,
          description,
        });
      }
    });
  }

  // Extract board members
  const boardMembers: Array<any> = [];

  // Look for board members in various table structures
  const boardSelectors = [
    '.txn--seo-table tbody tr',
    'table tbody tr',
    '.txn--table tbody tr'
  ];

  for (const selector of boardSelectors) {
    $(selector).each((_, row) => {
      const $row = $(row);
      const cells = $row.find('td');

      if (cells.length >= 2) {
        const name = $(cells[0]).find('a').text().trim() || $(cells[0]).text().trim();
        const profileUrl = $(cells[0]).find('a').attr('href') || null;

        if (name && name.length > 2) {
          const member = {
            name,
            type: cells.length > 1 ? $(cells[1]).text().trim() || null : null,
            representing: cells.length > 2 ? $(cells[2]).text().trim() || null : null,
            status: cells.length > 3 ? $(cells[3]).text().trim() || null : null,
            duration: cells.length > 4 ? $(cells[4]).text().trim() || null : null,
            profileUrl,
          };

          if (!boardMembers.some(b => b.name === name)) {
            boardMembers.push(member);
          }
        }
      }
    });
  }

  return {
    founders,
    boardMembers,
  };
}

/**
 * Extract competitors
 */
function extractCompetitors($: cheerio.CheerioAPI) {
  const competitors: Array<any> = [];

  // Look for competitors in various table structures
  const competitorSelectors = [
    '.txn--seo-table tbody tr',
    'table tbody tr',
    '.txn--table tbody tr',
    '#competitors-and-alternates tbody tr'
  ];

  for (const selector of competitorSelectors) {
    $(selector).each((_, row) => {
      const $row = $(row);
      const cells = $row.find('td');

      if (cells.length >= 2) {
        // Extract rank
        const rankText = $(cells[0]).text().trim();
        const rankMatch = rankText.match(/(\d+)(?:st|nd|rd|th)?/);

        // Extract company details
        const companyCell = $(cells[1]);
        const name = companyCell.find('a').text().trim() || companyCell.text().trim();
        const url = companyCell.find('a').attr('href') || null;
        const detailsText = companyCell.text();
        const yearMatch = detailsText.match(/(\d{4})/);
        const locationMatch = detailsText.match(/,\s*([^(]+)\s*\(/);
        const stageMatch = detailsText.match(/\)\s*,\s*(.+)$/);

        // Extract investors
        const investorsCell = cells.length > 4 ? $(cells[4]) : null;
        const investors: string[] = [];
        if (investorsCell) {
          investorsCell.find('a').each((_, a) => {
            const investorName = $(a).text().trim();
            if (investorName) investors.push(investorName);
          });
        }

        if (name && name.length > 2) {
          const competitor = {
            rank: rankMatch ? parseInt(rankMatch[1], 10) : null,
            name,
            foundedYear: yearMatch ? yearMatch[1] : null,
            location: locationMatch ? locationMatch[1].trim() : null,
            stage: stageMatch ? stageMatch[1].trim() : null,
            description: cells.length > 2 ? $(cells[2]).text().trim() || null : null,
            totalFunding: cells.length > 3 ? $(cells[3]).text().trim() || null : null,
            investors,
            tracxnScore: cells.length > 5 ? $(cells[5]).text().trim() || null : null,
            url: normalizeUrl(url),
          };

          if (!competitors.some(c => c.name === name)) {
            competitors.push(competitor);
          }
        }
      }
    });
  }

  return competitors;
}

/**
 * Extract investments and acquisitions
 */
function extractInvestments($: cheerio.CheerioAPI) {
  const pageText = $('body').clone().find('script,style,noscript').remove().end().text();

  // Look for investment count
  let count = 0;
  const countMatch = pageText.match(/(?:Investments|Acquisitions)\s*:?\s*(\d+)/i);
  if (countMatch) {
    count = parseInt(countMatch[1], 10);
  }

  // Look for investment section content
  let message = null;
  const investmentSelectors = [
    '#investments-and-acquisitions',
    '*:contains("investments")',
    '*:contains("acquisitions")',
    '*:contains("portfolio")'
  ];

  for (const selector of investmentSelectors) {
    const element = $(selector).first();
    if (element.length) {
      const text = element.text().trim();
      if (text && text.length > 10) {
        message = text;
        break;
      }
    }
  }

  return {
    count,
    message,
  };
}

/**
 * Main function to get complete Tracxn company details
 */
export async function getTracxnCompanyDetails(companyDomain: string): Promise<TracxnCompanyDetails | null> {
  try {
    // Step 1: Search for the company on Tracxn
    const tracxnUrl = await searchCompanyOnTracxn(companyDomain);

    if (!tracxnUrl) {
      return null;
    }

    // Step 2: Fetch the HTML content using Scrape.do with basic configuration
    logger.info(`Fetching Tracxn page via Scrape.do: ${tracxnUrl}`);

    try {
      // Use Scrape.do with minimal configuration - just fetch the DOM
      const htmlContent = await scrapedoGetHtml(
        tracxnUrl,
        {
          // Basic configuration - no special proxies needed
          render: true, // Enable rendering
          waitSelector: 'body', // Just wait for body to load
          _retries: 2, // Retry twice if needed
        }
      );

      if (!htmlContent || htmlContent.trim().length === 0) {
        logger.error(`Failed to retrieve HTML content from Tracxn URL: ${tracxnUrl}`);
        return null;
      }



      // Step 3: Extract company details from the HTML
      const companyDetails = scrapeTracxnCompanyDetails(htmlContent, companyDomain);
      companyDetails.tracxnUrl = tracxnUrl; // Set the URL

      return companyDetails;
    } catch (error: any) {
      logger.error(`Failed to fetch Tracxn page ${tracxnUrl}:`, getSafeErrorInfo(error));
      return null;
    }
  } catch (error: any) {
    logger.error(`Failed to get Tracxn details for ${companyDomain}:`, getSafeErrorInfo(error));
    throw error;
  }
}

