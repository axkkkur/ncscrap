import { LeadSocialsDetails, MediaResult } from "../../types/socials.t";
import getFacebookData from "./facebookFetcher";
import getInstagramData from "./instagramFetcher";
import getLinkedinData from "./linkedinFetcher";
import getTwitterData from "./twitterFetcher";
import getSocialsFromWebsite from "./websiteSocialsFetcher";
import getSocialsFromGemini from "./geminiSocialsFetcher";
import getSocialsFromMicroservice from "./microserviceFetcher";
import { getSocialMediaResults } from "./socialsFetcher";
import { logger } from "../../config/logger";

// Helper function to convert employee count to string
export function employeeCountToString(
  count: number | string | null
): string | null {
  if (count === null) return null;
  return count.toString();
}

export async function getLeadSocialDetails(
  query: string | string[],
  socialFilter?: string
): Promise<any> {
  // Handle both single query and array of queries
  const queries = Array.isArray(query) ? query : [query];
  const results: Array<{ query: string; socials: LeadSocialsDetails }> = [];

  // Process all queries in parallel
  await Promise.all(
    queries.map(async (singleQuery) => {
      const socialMediaResults = await getSocialMediaResults(
        singleQuery,
        socialFilter
      );

      const leadSocials = {
        linkedin: socialMediaResults.linkedin,
        facebook: socialMediaResults.facebook,
        instagram: socialMediaResults.instagram,
        x: socialMediaResults.x,
      };

      const finalSocialDetails: LeadSocialsDetails = {
        linkedin: null,
        facebook: null,
        instagram: null,
        x: null,
      };

      // Process social platforms based on filter
      const platformTasks = [];

      // Determine which platforms to process
      const shouldProcessFacebook =
        !socialFilter || socialFilter === "facebook.com";
      const shouldProcessLinkedIn =
        !socialFilter || socialFilter === "linkedin.com";
      const shouldProcessInstagram =
        !socialFilter || socialFilter === "instagram.com";
      const shouldProcessTwitter =
        !socialFilter || socialFilter === "twitter.com";

      // Facebook
      if (shouldProcessFacebook && leadSocials.facebook) {
        platformTasks.push(
          (async () => {
            const facebookUrl = leadSocials.facebook;
            if (facebookUrl) {
              const facebookData = await getFacebookData(facebookUrl);
              finalSocialDetails.facebook = {
                profileUrl: facebookUrl,
                likes: facebookData?.likes ?? null,
                followers: facebookData?.followers ?? null,
              };
            }
          })()
        );
      }

      // LinkedIn
      if (shouldProcessLinkedIn && leadSocials.linkedin) {
        platformTasks.push(
          (async () => {
            const linkedinUrl = leadSocials.linkedin;
            if (linkedinUrl) {
              const linkedinData = await getLinkedinData(linkedinUrl);
              finalSocialDetails.linkedin = {
                profileUrl: linkedinUrl,
                followers: linkedinData.followers,
                employees: employeeCountToString(linkedinData.employees),
              };
            }
          })()
        );
      }

      // Instagram
      if (shouldProcessInstagram && leadSocials.instagram) {
        platformTasks.push(
          (async () => {
            const instagramUrl = leadSocials.instagram;
            if (instagramUrl) {
              const instagramData = await getInstagramData(instagramUrl);
              finalSocialDetails.instagram = {
                profileUrl: instagramUrl,
                followers: instagramData.followers,
                followings: instagramData.following,
                posts: instagramData.posts,
              };
            }
          })()
        );
      }

      // Twitter
      if (shouldProcessTwitter && leadSocials.x) {
        platformTasks.push(
          (async () => {
            const twitterUrl = leadSocials.x;
            if (twitterUrl) {
              const twitterData = await getTwitterData(twitterUrl);
              finalSocialDetails.x = {
                profileUrl: twitterUrl,
                followings: twitterData?.following ?? null,
                followers: twitterData?.followers ?? null,
              };
            }
          })()
        );
      }

      // Process selected platforms in parallel
      await Promise.all(platformTasks);

      results.push({
        query: singleQuery,
        socials: finalSocialDetails,
      });
    })
  );

  return Array.isArray(query) ? results : results[0].socials;
}

export async function  getWebsiteSocialDetails(
  websiteUrl: string | string[]
): Promise<any> {
  // Handle both single URL and array of URLs
  const urls = Array.isArray(websiteUrl) ? websiteUrl : [websiteUrl];
  const results: Array<{ websiteUrl: string; socials: LeadSocialsDetails }> =
    [];

  // Process all URLs in parallel
  await Promise.all(
    urls.map(async (singleUrl) => {
      if (!singleUrl) {
        results.push({
          websiteUrl: singleUrl,
          socials: {
            linkedin: null,
            facebook: null,
            instagram: null,
            x: null,
          },
        });
        return;
      }

      const socialLinks = await getSocialsFromWebsite(singleUrl);

      const finalSocialDetails: LeadSocialsDetails = {
        linkedin: null,
        facebook: null,
        instagram: null,
        x: null,
      };

      // Process all social platforms in parallel
      await Promise.all([
        // Facebook
        (async () => {
          if (socialLinks.facebook) {
            const facebookData = await getFacebookData(socialLinks.facebook);
            finalSocialDetails.facebook = {
              profileUrl: socialLinks.facebook,
              likes: facebookData?.likes ?? null,
              followers: facebookData?.followers ?? null,
            };
          }
        })(),

        // LinkedIn
        (async () => {
          if (socialLinks.linkedin) {
            const linkedinData = await getLinkedinData(socialLinks.linkedin);
            finalSocialDetails.linkedin = {
              profileUrl: socialLinks.linkedin,
              followers: linkedinData.followers,
              employees: employeeCountToString(linkedinData.employees),
            };
          }
        })(),

        // Instagram
        (async () => {
          if (socialLinks.instagram) {
            const instagramData = await getInstagramData(socialLinks.instagram);
            finalSocialDetails.instagram = {
              profileUrl: socialLinks.instagram,
              followers: instagramData.followers,
              followings: instagramData.following,
              posts: instagramData.posts,
            };
          }
        })(),

        // Twitter
        (async () => {
          if (socialLinks.x) {
            const twitterData = await getTwitterData(socialLinks.x);
            finalSocialDetails.x = {
              profileUrl: socialLinks.x,
              followings: twitterData?.following ?? null,
              followers: twitterData?.followers ?? null,
            };
          }
        })(),
      ]);

      results.push({
        websiteUrl: singleUrl,
        socials: finalSocialDetails,
      });
    })
  );

  return Array.isArray(websiteUrl) ? results : results[0].socials;
}

export async function getGeminiSocialDetails(
  companyName: string | string[]
): Promise<any> {
  // Handle both single company name and array of company names
  const companies = Array.isArray(companyName) ? companyName : [companyName];
  const results: Array<{ companyName: string; socials: LeadSocialsDetails }> =
    [];

  // Process all companies in parallel
  await Promise.all(
    companies.map(async (singleCompany) => {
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
        return;
      }

      const socialLinks = await getSocialsFromGemini(singleCompany);

      const finalSocialDetails: LeadSocialsDetails = {
        linkedin: null,
        facebook: null,
        instagram: null,
        x: null,
      };

      // Process all social platforms in parallel
      await Promise.all([
        // Facebook
        (async () => {
          if (socialLinks.facebook) {
            const facebookData = await getFacebookData(socialLinks.facebook);
            finalSocialDetails.facebook = {
              profileUrl: socialLinks.facebook,
              likes: facebookData?.likes ?? null,
              followers: facebookData?.followers ?? null,
            };
          }
        })(),

        // LinkedIn
        (async () => {
          if (socialLinks.linkedin) {
            const linkedinData = await getLinkedinData(socialLinks.linkedin);
            finalSocialDetails.linkedin = {
              profileUrl: socialLinks.linkedin,
              followers: linkedinData.followers,
              employees: employeeCountToString(linkedinData.employees),
            };
          }
        })(),

        // Instagram
        (async () => {
          if (socialLinks.instagram) {
            const instagramData = await getInstagramData(socialLinks.instagram);
            finalSocialDetails.instagram = {
              profileUrl: socialLinks.instagram,
              followers: instagramData.followers,
              followings: instagramData.following,
              posts: instagramData.posts,
            };
          }
        })(),

        // Twitter
        (async () => {
          if (socialLinks.x) {
            const twitterData = await getTwitterData(socialLinks.x);
            finalSocialDetails.x = {
              profileUrl: socialLinks.x,
              followings: twitterData?.following ?? null,
              followers: twitterData?.followers ?? null,
            };
          }
        })(),
      ]);

      results.push({
        companyName: singleCompany,
        socials: finalSocialDetails,
      });
    })
  );

  return Array.isArray(companyName) ? results : results[0].socials;
}

export async function getMicroserviceSocialDetails(
  companyName: string | string[]
): Promise<any> {
  // Handle both single company name and array of company names
  const companies = Array.isArray(companyName) ? companyName : [companyName];
  const results: Array<{ companyName: string; socials: LeadSocialsDetails }> =
    [];

  try {
    logger.info(
      `Sending request to microservice with company names: ${JSON.stringify(
        companies
      )}`
    );

    // Process each company individually
    for (const singleCompany of companies) {
      // Use timeout Promise.race to avoid hanging
      const timeoutPromise = new Promise<MediaResult>((_, reject) =>
        setTimeout(() => reject(new Error("Microservice fetch timeout")), 30000)
      );

      let socialLinksResult: MediaResult;
      try {
        // Race against timeout
        socialLinksResult = await Promise.race([
          getSocialsFromMicroservice(singleCompany),
          timeoutPromise,
        ]);
      } catch (timeoutError) {
        logger.error(
          `Microservice fetch timed out for ${singleCompany}: ${timeoutError}`
        );
        // Add empty result for this company
        results.push({
          companyName: singleCompany,
          socials: {
            linkedin: null,
            facebook: null,
            instagram: null,
            x: null,
          },
        });
        continue; // Skip to next company
      }

      const finalSocialDetails: LeadSocialsDetails = {
        linkedin: null,
        facebook: null,
        instagram: null,
        x: null,
      };

      // Process social platforms sequentially to avoid timeouts
      // Process Facebook
      if (socialLinksResult.facebook) {
        try {
          const facebookData = await getFacebookData(
            socialLinksResult.facebook
          );
          finalSocialDetails.facebook = {
            profileUrl: socialLinksResult.facebook,
            likes: facebookData?.likes ?? null,
            followers: facebookData?.followers ?? null,
          };
        } catch (err) {
          logger.error(`Error processing Facebook data: ${err}`);
        }
      }

      // Process LinkedIn
      if (socialLinksResult.linkedin) {
        try {
          const linkedinData = await getLinkedinData(
            socialLinksResult.linkedin
          );
          finalSocialDetails.linkedin = {
            profileUrl: socialLinksResult.linkedin,
            followers: linkedinData.followers,
            employees: employeeCountToString(linkedinData.employees),
          };
        } catch (err) {
          logger.error(`Error processing LinkedIn data: ${err}`);
        }
      }

      // Process Instagram
      if (socialLinksResult.instagram) {
        try {
          const instagramData = await getInstagramData(
            socialLinksResult.instagram
          );
          finalSocialDetails.instagram = {
            profileUrl: socialLinksResult.instagram,
            followers: instagramData.followers,
            followings: instagramData.following,
            posts: instagramData.posts,
          };
        } catch (err) {
          logger.error(`Error processing Instagram data: ${err}`);
        }
      }

      // Process Twitter
      if (socialLinksResult.x) {
        try {
          const twitterData = await getTwitterData(socialLinksResult.x);
          finalSocialDetails.x = {
            profileUrl: socialLinksResult.x,
            followings: twitterData?.following ?? null,
            followers: twitterData?.followers ?? null,
          };
        } catch (err) {
          logger.error(`Error processing Twitter data: ${err}`);
        }
      }

      results.push({
        companyName: singleCompany,
        socials: finalSocialDetails,
      });
    }

    return Array.isArray(companyName) ? results : results[0].socials;
  } catch (error) {
    logger.error(`Error in microservice call: ${error}`);
    // Add empty results for all companies that failed
    for (const singleCompany of companies) {
      if (!results.some((r) => r.companyName === singleCompany)) {
        results.push({
          companyName: singleCompany,
          socials: {
            linkedin: null,
            facebook: null,
            instagram: null,
            x: null,
          },
        });
      }
    }
  }

  return Array.isArray(companyName) ? results : results[0].socials;
}

export async function getComprehensiveSocialDetails(
  urls: string | string[]
): Promise<any> {
  // Handle both single URL and array of URLs
  const urlsList = Array.isArray(urls) ? urls : [urls];

  type SocialPlatformData = {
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

  type DetailedResult = {
    [key: string]: SocialPlatformData;
  };

  type ComprehensiveResult = {
    url: string;
    sources: string;
    socials: LeadSocialsDetails;
    detailedResults: DetailedResult;
  };

  const results: ComprehensiveResult[] = [];

  // Process all URLs in parallel
  await Promise.all(
    urlsList.map(async (url) => {
      logger.info(`Processing comprehensive socials for URL: ${url}`);

      // Store results from all methods
      const allResults: DetailedResult = {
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

      const sources: string[] = [];

      // Run all methods in parallel
      const methodPromises = [
        // Method 1: Website scraping
        (async () => {
          try {
            logger.info(`Trying website method for ${url}`);
            sources.push("website");
            const websiteSocials = await getSocialsFromWebsite(url);

            // Process all social platforms in parallel
            await Promise.all([
              // Process Facebook
              (async () => {
                if (websiteSocials.facebook) {
                  const facebookData = await getFacebookData(
                    websiteSocials.facebook
                  );
                  allResults.website.facebook = {
                    profileUrl: websiteSocials.facebook,
                    likes: facebookData?.likes ?? null,
                    followers: facebookData?.followers ?? null,
                  };
                }
              })(),

              // Process LinkedIn
              (async () => {
                if (websiteSocials.linkedin) {
                  const linkedinData = await getLinkedinData(
                    websiteSocials.linkedin
                  );
                  allResults.website.linkedin = {
                    profileUrl: websiteSocials.linkedin,
                    followers: linkedinData.followers,
                    employees: employeeCountToString(linkedinData.employees),
                  };
                }
              })(),

              // Process Instagram
              (async () => {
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
              })(),

              // Process Twitter/X
              (async () => {
                if (websiteSocials.x) {
                  const twitterData = await getTwitterData(websiteSocials.x);
                  allResults.website.x = {
                    profileUrl: websiteSocials.x,
                    followings: twitterData?.following ?? null,
                    followers: twitterData?.followers ?? null,
                  };
                }
              })(),
            ]);
          } catch (error) {
            logger.error(`Error with website method for ${url}: ${error}`);
          }
        })(),

        // Method 2: Direct social search
        (async () => {
          try {
            logger.info(`Trying direct social search for ${url}`);
            sources.push("direct");
            const socialMediaResults = await getSocialMediaResults(url);

            // Process all social platforms in parallel
            await Promise.all([
              // Process Facebook
              (async () => {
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
              })(),

              // Process LinkedIn
              (async () => {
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
              })(),

              // Process Instagram
              (async () => {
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
              })(),

              // Process Twitter/X
              (async () => {
                if (socialMediaResults.x) {
                  const twitterData = await getTwitterData(
                    socialMediaResults.x
                  );
                  allResults.direct.x = {
                    profileUrl: socialMediaResults.x,
                    followings: twitterData?.following ?? null,
                    followers: twitterData?.followers ?? null,
                  };
                }
              })(),
            ]);
          } catch (error) {
            logger.error(
              `Error with direct social search for ${url}: ${error}`
            );
          }
        })(),

        // Method 3: Gemini
        (async () => {
          try {
            logger.info(`Trying AI/Gemini for ${url}`);
            sources.push("gemini");
            // Extract domain for company name
            const domain = new URL(url).hostname
              .replace("www.", "")
              .split(".")[0];
            const companyName =
              domain.charAt(0).toUpperCase() + domain.slice(1);

            const geminiSocials = await getSocialsFromGemini(companyName);

            // Process all social platforms in parallel
            await Promise.all([
              // Process Facebook
              (async () => {
                if (geminiSocials.facebook) {
                  const facebookData = await getFacebookData(
                    geminiSocials.facebook
                  );
                  allResults.gemini.facebook = {
                    profileUrl: geminiSocials.facebook,
                    likes: facebookData?.likes ?? null,
                    followers: facebookData?.followers ?? null,
                  };
                }
              })(),

              // Process LinkedIn
              (async () => {
                if (geminiSocials.linkedin) {
                  const linkedinData = await getLinkedinData(
                    geminiSocials.linkedin
                  );
                  allResults.gemini.linkedin = {
                    profileUrl: geminiSocials.linkedin,
                    followers: linkedinData.followers,
                    employees: employeeCountToString(linkedinData.employees),
                  };
                }
              })(),

              // Process Instagram
              (async () => {
                if (geminiSocials.instagram) {
                  const instagramData = await getInstagramData(
                    geminiSocials.instagram
                  );
                  allResults.gemini.instagram = {
                    profileUrl: geminiSocials.instagram,
                    followers: instagramData.followers,
                    followings: instagramData.following,
                    posts: instagramData.posts,
                  };
                }
              })(),

              // Process Twitter/X
              (async () => {
                if (geminiSocials.x) {
                  const twitterData = await getTwitterData(geminiSocials.x);
                  allResults.gemini.x = {
                    profileUrl: geminiSocials.x,
                    followings: twitterData?.following ?? null,
                    followers: twitterData?.followers ?? null,
                  };
                }
              })(),
            ]);
          } catch (error) {
            logger.error(`Error with Gemini AI for ${url}: ${error}`);
          }
        })(),

        // Method 4: Microservice
        (async () => {
          try {
            logger.info(`Trying microservice for ${url}`);
            sources.push("microservice");

            // Create a timeout promise
            const timeoutPromise = new Promise<MediaResult>((_, reject) =>
              setTimeout(
                () => reject(new Error("Microservice fetch timeout")),
                30000
              )
            );

            // Race the actual microservice fetch against the timeout
            const microserviceResult = await Promise.race([
              getSocialsFromMicroservice(url),
              timeoutPromise,
            ]).catch((error) => {
              logger.error(`Microservice fetch timed out or failed: ${error}`);
              return null; // Return null result on timeout
            });

            if (!microserviceResult) {
              logger.warn(`No results returned from microservice for ${url}`);
              return; // Skip further processing
            }

            // Handle result (select first result if it's an array)
            let singleResult: MediaResult | null = null;

            if (Array.isArray(microserviceResult)) {
              // If it's an array, take the first item if available
              if (microserviceResult.length > 0) {
                singleResult = microserviceResult[0];
              }
            } else {
              // If it's a single result
              singleResult = microserviceResult;
            }

            if (singleResult) {
              // Process social platforms sequentially instead of in parallel to avoid timeouts
              // Process Facebook
              if (singleResult.facebook) {
                try {
                  const facebookData = await getFacebookData(
                    singleResult.facebook
                  );
                  allResults.microservice.facebook = {
                    profileUrl: singleResult.facebook,
                    likes: facebookData?.likes ?? null,
                    followers: facebookData?.followers ?? null,
                  };
                } catch (err) {
                  logger.error(
                    `Error processing microservice Facebook data: ${err}`
                  );
                }
              }

              // Process LinkedIn
              if (singleResult.linkedin) {
                try {
                  const linkedinData = await getLinkedinData(
                    singleResult.linkedin
                  );
                  allResults.microservice.linkedin = {
                    profileUrl: singleResult.linkedin,
                    followers: linkedinData.followers,
                    employees: employeeCountToString(linkedinData.employees),
                  };
                } catch (err) {
                  logger.error(
                    `Error processing microservice LinkedIn data: ${err}`
                  );
                }
              }

              // Process Instagram
              if (singleResult.instagram) {
                try {
                  const instagramData = await getInstagramData(
                    singleResult.instagram
                  );
                  allResults.microservice.instagram = {
                    profileUrl: singleResult.instagram,
                    followers: instagramData.followers,
                    followings: instagramData.following,
                    posts: instagramData.posts,
                  };
                } catch (err) {
                  logger.error(
                    `Error processing microservice Instagram data: ${err}`
                  );
                }
              }

              // Process Twitter/X
              if (singleResult.x) {
                try {
                  const twitterData = await getTwitterData(singleResult.x);
                  allResults.microservice.x = {
                    profileUrl: singleResult.x,
                    followings: twitterData?.following ?? null,
                    followers: twitterData?.followers ?? null,
                  };
                } catch (err) {
                  logger.error(
                    `Error processing microservice Twitter data: ${err}`
                  );
                }
              }
            }
          } catch (error) {
            logger.error(`Error with microservice for ${url}: ${error}`);
          }
        })(),
      ];

      // Wait for all methods to complete before proceeding
      await Promise.all(methodPromises);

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
        // Choose the best Twitter URL (prefer actual Twitter over X.com if available)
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
    })
  );

  // Return the results
  return Array.isArray(urls) ? results : results[0];
}
