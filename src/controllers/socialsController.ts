import { Request, Response } from "express";
import asyncHandler from "../helpers/asyncHandler";
import { getSocialMediaResults } from "../service/socials/socialsFetcher";
import { LeadSocialsDetails } from "../types/socials.t";
import getFacebookData from "../service/socials/facebookFetcher";
import getInstagramData from "../service/socials/instagramFetcher";
import getLinkedinData from "../service/socials/linkedinFetcher";
import getTwitterData from "../service/socials/twitterFetcher";
import getSocialsFromWebsite, {
} from "../service/socials/websiteSocialsFetcher";
import getSocialsFromGemini from "../service/socials/geminiSocialsFetcher";
import getSocialsFromMicroservice from "../service/socials/microserviceFetcher";
import { logger } from "../config/logger";
import {
  getLeadSocialDetails,
  getWebsiteSocialDetails,
  getGeminiSocialDetails,
} from "../service/socials/socialsService";
import { Socials } from "../models/Socials";
import { socialsCacheDays } from "../config/config";

// Helper function to get the latest version of a query
const getLatestSocialData = async (query: string) => {
  return await Socials.findOne({ query: query.toLowerCase() })
    .sort({ createdAt: -1 })
    .exec();
};

// Helper function to get the next version number for a query
const getNextVersion = async (query: string): Promise<number> => {
  const latestData = await Socials.findOne({ query: query.toLowerCase() })
    .sort({ version: -1 })
    .exec();
  return latestData ? latestData.version + 1 : 1;
};

// Helper function to convert employee count to string
function employeeCountToString(count: number | string | null): string | null {
  if (count === null) return null;
  return count.toString();
}

export const getWebsiteSocials = asyncHandler(
  async (req: Request, res: Response) => {
    const { websiteUrl } = req.body;

    // Handle the request - could be single URL or array
    const results = await getWebsiteSocialDetails(websiteUrl);

    // Send the response to the client
    res.json(results);
  }
);

export const getGeminiSocials = asyncHandler(
  async (req: Request, res: Response) => {
    const { companyName } = req.body;
    const results = await getGeminiSocialDetails(companyName);
    res.json(results);
  }
);

export const getMicroserviceSocials = asyncHandler(
  async (req: Request, res: Response) => {
    const { companyName } = req.body;

    // Handle both single company name and array of company names
    const companies = Array.isArray(companyName) ? companyName : [companyName];
    const results = [];

    for (const singleCompany of companies) {
      if (!singleCompany) {
        results.push({
          companyName: singleCompany,
          socials: {
            linkedin: null,
            facebook: null,
            instagram: null,
            x: null,
          },
        });
        continue;
      }

      const socialLinks = await getSocialsFromMicroservice(singleCompany);

      const finalSocialDetails: LeadSocialsDetails = {
        linkedin: null,
        facebook: null,
        instagram: null,
        x: null,
      };

      // Facebook
      if (socialLinks.facebook) {
        const facebookData = await getFacebookData(socialLinks.facebook);
        finalSocialDetails.facebook = {
          profileUrl: socialLinks.facebook,
          likes: facebookData?.likes ?? null,
          followers: facebookData?.followers ?? null,
        };
      }

      // LinkedIn
      if (socialLinks.linkedin) {
        const linkedinData = await getLinkedinData(socialLinks.linkedin);
        finalSocialDetails.linkedin = {
          profileUrl: socialLinks.linkedin,
          followers: linkedinData.followers,
          employees: employeeCountToString(linkedinData.employees),
        };
      }

      // Instagram
      if (socialLinks.instagram) {
        const instagramData = await getInstagramData(socialLinks.instagram);
        finalSocialDetails.instagram = {
          profileUrl: socialLinks.instagram,
          followers: instagramData.followers,
          followings: instagramData.following,
          posts: instagramData.posts,
        };
      }

      // Twitter
      if (socialLinks.x) {
        const twitterData = await getTwitterData(socialLinks.x);
        finalSocialDetails.x = {
          profileUrl: socialLinks.x,
          followings: twitterData?.following ?? null,
          followers: twitterData?.followers ?? null,
        };
      }

      results.push({
        companyName: singleCompany,
        socials: finalSocialDetails,
      });
    }

    res.json(Array.isArray(companyName) ? results : results[0].socials);
  }
);

export const getComprehensiveSocials = asyncHandler(
  async (req: Request, res: Response) => {
    const { urls } = req.body;

    // Handle both single URL and array of URLs
    const urlsList = Array.isArray(urls) ? urls : [urls];
    const results = [];

    for (const url of urlsList) {
      logger.info(`Processing comprehensive socials for URL: ${url}`);

      // Store results from all methods
      const allResults: {
        [key: string]: {
          linkedin: {
            profileUrl: string;
            followers: number | null;
            employees: string | null;
          } | null;
          facebook: {
            profileUrl: string;
            likes: number | null;
            followers: number | null;
          } | null;
          instagram: {
            profileUrl: string;
            followers: number | null;
            followings: number | null;
            posts: number | null;
          } | null;
          x: {
            profileUrl: string;
            followings: number | null;
            followers: number | null;
          } | null;
        };
      } = {
        website: {
          linkedin: null,
          facebook: null,
          instagram: null,
          x: null,
        },
        direct: {
          linkedin: null,
          facebook: null,
          instagram: null,
          x: null,
        },
        gemini: {
          linkedin: null,
          facebook: null,
          instagram: null,
          x: null,
        },
        microservice: {
          linkedin: null,
          facebook: null,
          instagram: null,
          x: null,
        },
      };

      const sources = [];

      // Method 1: Website scraping
      try {
        logger.info(`Trying website method for ${url}`);
        sources.push("website");
        const websiteSocials = await getSocialsFromWebsite(url);

        // Process Facebook
        if (websiteSocials.facebook) {
          const facebookData = await getFacebookData(websiteSocials.facebook);
          allResults.website.facebook = {
            profileUrl: websiteSocials.facebook,
            likes: facebookData?.likes ?? null,
            followers: facebookData?.followers ?? null,
          };
        }

        // Process LinkedIn
        if (websiteSocials.linkedin) {
          const linkedinData = await getLinkedinData(websiteSocials.linkedin);
          allResults.website.linkedin = {
            profileUrl: websiteSocials.linkedin,
            followers: linkedinData.followers,
            employees: employeeCountToString(linkedinData.employees),
          };
        }

        // Process Instagram
        if (websiteSocials.instagram) {
          const instagramData = await getInstagramData(
            websiteSocials.instagram
          );
          allResults.website.instagram = {
            profileUrl: websiteSocials.instagram,
            followers: instagramData.followers,
            followings: instagramData.following,
            posts: instagramData.posts,
          };
        }

        // Process Twitter/X
        if (websiteSocials.x) {
          const twitterData = await getTwitterData(websiteSocials.x);
          allResults.website.x = {
            profileUrl: websiteSocials.x,
            followings: twitterData?.following ?? null,
            followers: twitterData?.followers ?? null,
          };
        }
      } catch (error) {
        logger.error(`Error with website method for ${url}: ${error}`);
      }

      // Method 2: Direct social search
      try {
        logger.info(`Trying direct social search for ${url}`);
        sources.push("direct");
        const socialMediaResults = await getSocialMediaResults(url);

        // Process Facebook
        if (socialMediaResults.facebook) {
          const facebookData = await getFacebookData(
            socialMediaResults.facebook
          );
          allResults.direct.facebook = {
            profileUrl: socialMediaResults.facebook,
            likes: facebookData?.likes ?? null,
            followers: facebookData?.followers ?? null,
          };
        }

        // Process LinkedIn
        if (socialMediaResults.linkedin) {
          const linkedinData = await getLinkedinData(
            socialMediaResults.linkedin
          );
          allResults.direct.linkedin = {
            profileUrl: socialMediaResults.linkedin,
            followers: linkedinData.followers,
            employees: employeeCountToString(linkedinData.employees),
          };
        }

        // Process Instagram
        if (socialMediaResults.instagram) {
          const instagramData = await getInstagramData(
            socialMediaResults.instagram
          );
          allResults.direct.instagram = {
            profileUrl: socialMediaResults.instagram,
            followers: instagramData.followers,
            followings: instagramData.following,
            posts: instagramData.posts,
          };
        }

        // Process Twitter/X
        if (socialMediaResults.x) {
          const twitterData = await getTwitterData(socialMediaResults.x);
          allResults.direct.x = {
            profileUrl: socialMediaResults.x,
            followings: twitterData?.following ?? null,
            followers: twitterData?.followers ?? null,
          };
        }
      } catch (error) {
        logger.error(`Error with direct social search for ${url}: ${error}`);
      }

      // Method 3: Gemini
      try {
        logger.info(`Trying AI/Gemini for ${url}`);
        sources.push("gemini");
        // Extract domain for company name
        const domain = new URL(url).hostname.replace("www.", "").split(".")[0];
        const companyName = domain.charAt(0).toUpperCase() + domain.slice(1);

        const geminiSocials = await getSocialsFromGemini(companyName);

        // Process Facebook
        if (geminiSocials.facebook) {
          const facebookData = await getFacebookData(geminiSocials.facebook);
          allResults.gemini.facebook = {
            profileUrl: geminiSocials.facebook,
            likes: facebookData?.likes ?? null,
            followers: facebookData?.followers ?? null,
          };
        }

        // Process LinkedIn
        if (geminiSocials.linkedin) {
          const linkedinData = await getLinkedinData(geminiSocials.linkedin);
          allResults.gemini.linkedin = {
            profileUrl: geminiSocials.linkedin,
            followers: linkedinData.followers,
            employees: employeeCountToString(linkedinData.employees),
          };
        }

        // Process Instagram
        if (geminiSocials.instagram) {
          const instagramData = await getInstagramData(geminiSocials.instagram);
          allResults.gemini.instagram = {
            profileUrl: geminiSocials.instagram,
            followers: instagramData.followers,
            followings: instagramData.following,
            posts: instagramData.posts,
          };
        }

        // Process Twitter/X
        if (geminiSocials.x) {
          const twitterData = await getTwitterData(geminiSocials.x);
          allResults.gemini.x = {
            profileUrl: geminiSocials.x,
            followings: twitterData?.following ?? null,
            followers: twitterData?.followers ?? null,
          };
        }
      } catch (error) {
        logger.error(`Error with Gemini AI for ${url}: ${error}`);
      }

      // Method 4: Microservice
      try {
        logger.info(`Trying microservice for ${url}`);
        sources.push("microservice");
        // Extract domain for company name
        const domain = new URL(url).hostname.replace("www.", "").split(".")[0];
        const companyName = domain.charAt(0).toUpperCase() + domain.slice(1);

        const microserviceSocials = await getSocialsFromMicroservice(
          companyName
        );

        // Process Facebook
        if (microserviceSocials.facebook) {
          const facebookData = await getFacebookData(
            microserviceSocials.facebook
          );
          allResults.microservice.facebook = {
            profileUrl: microserviceSocials.facebook,
            likes: facebookData?.likes ?? null,
            followers: facebookData?.followers ?? null,
          };
        }

        // Process LinkedIn
        if (microserviceSocials.linkedin) {
          const linkedinData = await getLinkedinData(
            microserviceSocials.linkedin
          );
          allResults.microservice.linkedin = {
            profileUrl: microserviceSocials.linkedin,
            followers: linkedinData.followers,
            employees: employeeCountToString(linkedinData.employees),
          };
        }

        // Process Instagram
        if (microserviceSocials.instagram) {
          const instagramData = await getInstagramData(
            microserviceSocials.instagram
          );
          allResults.microservice.instagram = {
            profileUrl: microserviceSocials.instagram,
            followers: instagramData.followers,
            followings: instagramData.following,
            posts: instagramData.posts,
          };
        }

        // Process Twitter/X
        if (microserviceSocials.x) {
          const twitterData = await getTwitterData(microserviceSocials.x);
          allResults.microservice.x = {
            profileUrl: microserviceSocials.x,
            followings: twitterData?.following ?? null,
            followers: twitterData?.followers ?? null,
          };
        }
      } catch (error) {
        logger.error(`Error with microservice for ${url}: ${error}`);
      }

      // Merge all data into a comprehensive result
      const mergedSocials: LeadSocialsDetails = {
        linkedin: null,
        facebook: null,
        instagram: null,
        x: null,
      };

      // Get all methods
      const methods = ["website", "direct", "gemini", "microservice"];

      // Merge LinkedIn data
      let linkedinUrls = new Set<string>();
      let highestLinkedinFollowers: number | null = null;
      let bestEmployeeCount: string | null = null;

      for (const method of methods) {
        if (allResults[method].linkedin) {
          const data:any = allResults[method].linkedin;

          // Track all unique LinkedIn profile URLs
          if (data.profileUrl) {
            linkedinUrls.add(data.profileUrl);
          }

          // Find highest follower count
          if (
            data.followers !== null &&
            (highestLinkedinFollowers === null ||
              data.followers > highestLinkedinFollowers)
          ) {
            highestLinkedinFollowers = data.followers;
          }

          // Find best employee count (prefer ranges over numbers)
          if (data.employees) {
            const empCount = data.employees;
            if (
              !bestEmployeeCount ||
              (empCount.includes("-") && !bestEmployeeCount.includes("-")) ||
              (empCount.includes("K") && !bestEmployeeCount.includes("K"))
            ) {
              bestEmployeeCount = empCount;
            }
          }
        }
      }

      // Create merged LinkedIn data if we have any
      if (linkedinUrls.size > 0) {
        // Choose the best LinkedIn URL (prefer ones with "company" in them)
        let bestLinkedinUrl = [...linkedinUrls][0];
        for (const url of linkedinUrls) {
          if (url.includes("/company/")) {
            bestLinkedinUrl = url;
            break;
          }
        }

        mergedSocials.linkedin = {
          profileUrl: bestLinkedinUrl,
          followers: highestLinkedinFollowers,
          employees: bestEmployeeCount,
        };
      }

      // Merge Facebook data
      let facebookUrls = new Set<string>();
      let highestFacebookLikes: number | null = null;
      let highestFacebookFollowers: number | null = null;

      for (const method of methods) {
        if (allResults[method].facebook) {
          const data:any = allResults[method].facebook;

          // Track all unique Facebook profile URLs
          if (data.profileUrl) {
            facebookUrls.add(data.profileUrl);
          }

          // Find highest likes count
          if (
            data.likes !== null &&
            (highestFacebookLikes === null || data.likes > highestFacebookLikes)
          ) {
            highestFacebookLikes = data.likes;
          }

          // Find highest follower count
          if (
            data.followers !== null &&
            (highestFacebookFollowers === null ||
              data.followers > highestFacebookFollowers)
          ) {
            highestFacebookFollowers = data.followers;
          }
        }
      }

      // Create merged Facebook data if we have any
      if (facebookUrls.size > 0) {
        // Choose the best Facebook URL (prefer ones that directly match the domain)
        let bestFacebookUrl = [...facebookUrls][0];
        const domain = new URL(url).hostname.replace("www.", "").split(".")[0];
        for (const fbUrl of facebookUrls) {
          if (fbUrl.includes(`facebook.com/${domain}`)) {
            bestFacebookUrl = fbUrl;
            break;
          }
        }

        mergedSocials.facebook = {
          profileUrl: bestFacebookUrl,
          likes: highestFacebookLikes,
          followers: highestFacebookFollowers,
        };
      }

      // Merge Instagram data
      let instagramUrls = new Set<string>();
      let highestInstagramFollowers: number | null = null;
      let highestInstagramFollowings: number | null = null;
      let highestInstagramPosts: number | null = null;

      for (const method of methods) {
        if (allResults[method].instagram) {
          const data:any = allResults[method].instagram;

          // Track all unique Instagram profile URLs
          if (data.profileUrl) {
            instagramUrls.add(data.profileUrl);
          }

          // Find highest follower count
          if (
            data.followers !== null &&
            (highestInstagramFollowers === null ||
              data.followers > highestInstagramFollowers)
          ) {
            highestInstagramFollowers = data.followers;
          }

          // Find highest following count
          if (
            data.followings !== null &&
            (highestInstagramFollowings === null ||
              data.followings > highestInstagramFollowings)
          ) {
            highestInstagramFollowings = data.followings;
          }

          // Find highest post count
          if (
            data.posts !== null &&
            (highestInstagramPosts === null ||
              data.posts > highestInstagramPosts)
          ) {
            highestInstagramPosts = data.posts;
          }
        }
      }

      // Create merged Instagram data if we have any
      if (instagramUrls.size > 0) {
        // Choose the best Instagram URL
        let bestInstagramUrl = [...instagramUrls][0];
        const domain = new URL(url).hostname.replace("www.", "").split(".")[0];
        for (const igUrl of instagramUrls) {
          if (igUrl.includes(`instagram.com/${domain}`)) {
            bestInstagramUrl = igUrl;
            break;
          }
        }

        mergedSocials.instagram = {
          profileUrl: bestInstagramUrl,
          followers: highestInstagramFollowers,
          followings: highestInstagramFollowings,
          posts: highestInstagramPosts,
        };
      }

      // Merge Twitter/X data
      let twitterUrls = new Set<string>();
      let highestTwitterFollowers: number | null = null;
      let highestTwitterFollowings: number | null = null;

      for (const method of methods) {
        if (allResults[method].x) {
          const data:any = allResults[method].x;

          // Track all unique Twitter/X profile URLs
          if (data.profileUrl) {
            twitterUrls.add(data.profileUrl);
          }

          // Find highest follower count
          if (
            data.followers !== null &&
            (highestTwitterFollowers === null ||
              data.followers > highestTwitterFollowers)
          ) {
            highestTwitterFollowers = data.followers;
          }

          // Find highest following count
          if (
            data.followings !== null &&
            (highestTwitterFollowings === null ||
              data.followings > highestTwitterFollowings)
          ) {
            highestTwitterFollowings = data.followings;
          }
        }
      }

      // Create merged Twitter/X data if we have any
      if (twitterUrls.size > 0) {
        // Choose the best Twitter URL (prefer actual Twitter over twitter.com if available)
        let bestTwitterUrl = [...twitterUrls][0];
        for (const twUrl of twitterUrls) {
          if (twUrl.includes("twitter.com/")) {
            bestTwitterUrl = twUrl;
            break;
          }
        }

        mergedSocials.x = {
          profileUrl: bestTwitterUrl,
          followings: highestTwitterFollowings,
          followers: highestTwitterFollowers,
        };
      }

      // Include all sources and data in the detailed response
      results.push({
        url,
        sources: sources.join(","),
        socials: mergedSocials,
        detailedResults: allResults,
      });
    }

    // Return the results
    res.json(Array.isArray(urls) ? results : results[0]);
  }
);
export const getLeadSocials = asyncHandler(
  async (req: Request, res: Response) => {
    const { query, invalidate = false, social } = req.body;

    // Handle both single query and array of queries
    const queries = Array.isArray(query) ? query : [query];
    const results = [];

    for (const singleQuery of queries) {
      try {
        // Check if data exists in database and if cache should be used
        if (!invalidate) {
          const existingData = await getLatestSocialData(singleQuery);

          if (existingData) {
            // Check if data is within cache period
            const now = new Date();
            const cacheExpiryDate = new Date(existingData.updatedAt);
            cacheExpiryDate.setDate(
              cacheExpiryDate.getDate() + socialsCacheDays
            );

            if (now <= cacheExpiryDate) {
              // If specific social platform requested, check if that data exists
              if (social) {
                const platformKey =
                  social === "twitter.com" ? "x" : social.split(".")[0];
                const platformData =
                  existingData.socials[
                    platformKey as keyof typeof existingData.socials
                  ];

                if (platformData) {
                  logger.info(
                    `Returning cached ${social} data for query: ${singleQuery} (version ${existingData.version})`
                  );
                  const filteredSocials = { [platformKey]: platformData };
                  results.push({
                    query: singleQuery,
                    socials: filteredSocials,
                    cached: true,
                    platform: social,
                    version: existingData.version,
                    lastUpdated: existingData.updatedAt,
                  });
                  continue;
                } else {
                  logger.info(
                    `No cached ${social} data found for query: ${singleQuery}, scraping new data`
                  );
                }
              } else {
                // Return all cached data
                logger.info(
                  `Returning cached data for query: ${singleQuery} (version ${existingData.version})`
                );
                results.push({
                  query: singleQuery,
                  socials: existingData.socials,
                  cached: true,
                  version: existingData.version,
                  lastUpdated: existingData.updatedAt,
                });
                continue;
              }
            } else {
              logger.info(
                `Cache expired for query: ${singleQuery}, scraping new data`
              );
            }
          } else {
            logger.info(
              `No cached data found for query: ${singleQuery}, scraping new data`
            );
          }
        } else {
          logger.info(
            `Invalidate flag set for query: ${singleQuery}, forcing fresh scrape`
          );
        }

        // Scrape new data with optional social platform filter
        const freshData = await getLeadSocialDetails([singleQuery], social);
        const socialDetails = Array.isArray(freshData)
          ? freshData[0]
          : freshData;

        // Save or update in database with versioning
        let savedData;
        let versionNumber;

        if (invalidate) {
          // Create new version when invalidate is true
          versionNumber = await getNextVersion(singleQuery);

          if (social) {
            // Create new version with specific platform data
            const platformKey =
              social === "twitter.com" ? "x" : social.split(".")[0];

            // Get existing latest data to preserve other platforms
            const existingData = await getLatestSocialData(singleQuery);
            const mergedSocials = existingData
              ? { ...existingData.socials }
              : {
                  linkedin: null,
                  facebook: null,
                  instagram: null,
                  x: null,
                };

            // Update only the specified platform
            mergedSocials[platformKey as keyof typeof mergedSocials] =
              socialDetails.socials[
                platformKey as keyof typeof socialDetails.socials
              ];

            savedData = await Socials.create({
              query: singleQuery.toLowerCase(),
              version: versionNumber,
              socials: mergedSocials,
            });

            logger.info(
              `Created new version ${versionNumber} with ${social} data for query: ${singleQuery}`
            );

            results.push({
              query: singleQuery,
              socials: {
                [platformKey]:
                  socialDetails.socials[
                    platformKey as keyof typeof socialDetails.socials
                  ],
              },
              cached: false,
              invalidated: invalidate,
              platform: social,
              version: versionNumber,
              lastUpdated: savedData.createdAt,
            });
          } else {
            // Create new version with all platforms
            savedData = await Socials.create({
              query: singleQuery.toLowerCase(),
              version: versionNumber,
              socials: socialDetails.socials,
            });

            logger.info(
              `Created new version ${versionNumber} for query: ${singleQuery}`
            );

            results.push({
              query: singleQuery,
              socials: socialDetails.socials,
              cached: false,
              invalidated: invalidate,
              version: versionNumber,
              lastUpdated: savedData.createdAt,
            });
          }
        } else {
          // Update existing latest version or create new one
          const existingLatest = await getLatestSocialData(singleQuery);

          if (social) {
            // Partial update for specific platform
            const platformKey =
              social === "twitter.com" ? "x" : social.split(".")[0];

            if (existingLatest) {
              // Update existing latest version
              const updatePath = `socials.${platformKey}`;
              savedData = await Socials.findByIdAndUpdate(
                existingLatest._id,
                {
                  [updatePath]:
                    socialDetails.socials[
                      platformKey as keyof typeof socialDetails.socials
                    ],
                },
                { new: true }
              );

              if (!savedData) {
                throw new Error(
                  `Failed to update existing data for query: ${singleQuery}`
                );
              }
            } else {
              // Create new document if none exists
              const newSocials = {
                linkedin: null,
                facebook: null,
                instagram: null,
                x: null,
              };
              newSocials[platformKey as keyof typeof newSocials] =
                socialDetails.socials[
                  platformKey as keyof typeof socialDetails.socials
                ];

              savedData = await Socials.create({
                query: singleQuery.toLowerCase(),
                version: 1,
                socials: newSocials,
              });
            }

            logger.info(
              `Updated ${social} data for query: ${singleQuery} (version ${savedData.version})`
            );

            results.push({
              query: singleQuery,
              socials: {
                [platformKey]:
                  socialDetails.socials[
                    platformKey as keyof typeof socialDetails.socials
                  ],
              },
              cached: false,
              invalidated: invalidate,
              platform: social,
              version: savedData.version,
              lastUpdated: savedData.updatedAt,
            });
          } else {
            // Full update for all platforms
            if (existingLatest) {
              // Update existing latest version
              savedData = await Socials.findByIdAndUpdate(
                existingLatest._id,
                { socials: socialDetails.socials },
                { new: true }
              );

              if (!savedData) {
                throw new Error(
                  `Failed to update existing data for query: ${singleQuery}`
                );
              }
            } else {
              // Create new document if none exists
              savedData = await Socials.create({
                query: singleQuery.toLowerCase(),
                version: 1,
                socials: socialDetails.socials,
              });
            }

            logger.info(
              `Updated data for query: ${singleQuery} (version ${savedData.version})`
            );

            results.push({
              query: singleQuery,
              socials: socialDetails.socials,
              cached: false,
              invalidated: invalidate,
              version: savedData.version,
              lastUpdated: savedData.updatedAt,
            });
          }
        }
      } catch (error) {
        logger.error(`Error processing query ${singleQuery}:`, error);
        results.push({
          query: singleQuery,
          socials: {
            linkedin: null,
            facebook: null,
            instagram: null,
            x: null,
          },
          cached: false,
          invalidated: invalidate,
          platform: social || undefined,
          version: null,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    // Return single object if single query was provided, array otherwise
    res.json(Array.isArray(query) ? results : results[0]);
  }
);
