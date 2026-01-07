import puppeteer, { Browser, Page } from "puppeteer";
import { logger } from "../../config/logger";

export interface LinkedInProfile {
  personalInfo: {
    name: string;
    headline: string;
    location: string;
    profileUrl: string;
    isVerified: boolean;
    connectionDegree: string;
    followers: string;
    connections: string;
    about: string;
    contactInfo?: {
      email?: string;
      phone?: string;
      website?: string;
      twitter?: string;
    };
  };
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: string[];
  certifications: CertificationItem[];
  languages: string[];
  recommendations: RecommendationItem[];
  projects: ProjectItem[];
}

export interface ExperienceItem {
  company: string;
  companyLogo?: string;
  companyUrl?: string;
  positions: {
    title: string;
    employmentType?: string;
    duration: string;
    location?: string;
    description?: string;
  }[];
  totalDuration?: string;
}

export interface EducationItem {
  institution: string;
  institutionLogo?: string;
  institutionUrl?: string;
  degree: string;
  fieldOfStudy?: string;
  duration: string;
  grade?: string;
  description?: string;
  skills?: string[];
}

export interface CertificationItem {
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate?: string;
  credentialId?: string;
  credentialUrl?: string;
}

export interface RecommendationItem {
  recommender: string;
  recommenderTitle: string;
  relationship: string;
  content: string;
}

export interface ProjectItem {
  name: string;
  description: string;
  duration?: string;
  associatedWith?: string;
  url?: string;
}

export class LinkedInProfileScraper {
  private browser: Browser | null = null;
  private page: Page | null = null;

  constructor() {}

  private async initializeBrowser(): Promise<void> {
    this.browser = await puppeteer.launch({
      headless: false, // Set to true for production
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--no-first-run",
        "--no-zygote",
        "--disable-gpu",
        "--disable-extensions",
        "--disable-background-timer-throttling",
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
        "--disable-features=TranslateUI",
        "--disable-ipc-flooding-protection",
        "--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      ],
      defaultViewport: {
        width: 1366,
        height: 768,
      },
    });

    this.page = await this.browser.newPage();

    // Set additional headers to mimic real browser
    await this.page.setExtraHTTPHeaders({
      "Accept-Language": "en-US,en;q=0.9",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    });

    // Block unnecessary resources for faster loading
    await this.page.setRequestInterception(true);
    this.page.on("request", (request) => {
      const resourceType = request.resourceType();
      if (["image", "stylesheet", "font", "media"].includes(resourceType)) {
        request.abort();
      } else {
        request.continue();
      }
    });
  }

  private async waitForPageLoad(): Promise<void> {
    await this.page!.waitForNetworkIdle();
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  private async extractPersonalInfo(): Promise<
    LinkedInProfile["personalInfo"]
  > {
    logger.info("Extracting personal information...");

    const personalInfo = await this.page!.evaluate(() => {
      const name =
        document.querySelector("h1.inline.t-24")?.textContent?.trim() ||
        document.querySelector("h1")?.textContent?.trim() ||
        "";

      const headline =
        document
          .querySelector(".text-body-medium.break-words")
          ?.textContent?.trim() || "";

      const location =
        document
          .querySelector(".text-body-small.inline.t-black--light.break-words")
          ?.textContent?.trim() || "";

      const isVerified = !!document.querySelector(
        ".pv-text-details__verified-badge-icon"
      );

      const connectionDegree =
        document
          .querySelector(".distance-badge .dist-value")
          ?.textContent?.trim() || "";

      // Extract followers and connections
      const followersElement = document.querySelector(
        ".pGtiJLcNxkQQJDWeJQFuEcAJpzUvXfAM li:first-child .t-bold"
      );
      const followers = followersElement?.textContent?.trim() || "";

      const connectionsElement = document.querySelector(
        ".pGtiJLcNxkQQJDWeJQFuEcAJpzUvXfAM li:last-child .t-bold"
      );
      const connections = connectionsElement?.textContent?.trim() || "";

      // Extract about section
      const aboutElement = document.querySelector(
        '.IFVfvjlOlslIEgxYrDKgeoTkAHoczOTSMUJyk .jHtggGtDiCNWfSSLSYVJVsMCUAques span[aria-hidden="true"]'
      );
      const about = aboutElement?.textContent?.trim() || "";

      return {
        name,
        headline,
        location,
        profileUrl: window.location.href,
        isVerified,
        connectionDegree,
        followers,
        connections,
        about,
      };
    });

    return personalInfo;
  }

  private async extractExperience(): Promise<ExperienceItem[]> {
    logger.info("Extracting experience information...");

    const experience = await this.page!.evaluate(() => {
      const experienceSection = document
        .querySelector("#experience")
        ?.closest("section");
      if (!experienceSection) return [];

      const experienceItems: ExperienceItem[] = [];
      const experienceElements = experienceSection.querySelectorAll(
        "ul.aHuuwNRbfGoVAmDFcRhnedUILzQDfxBuGzhPRk > li.artdeco-list__item"
      );

      experienceElements.forEach((item) => {
        try {
          // Extract company info
          const companyNameElement = item.querySelector(
            '.display-flex.align-items-center.mr1.hoverable-link-text.t-bold span[aria-hidden="true"]'
          );
          const company = companyNameElement?.textContent?.trim() || "";

          const companyLogoElement = item.querySelector(
            "img"
          ) as HTMLImageElement;
          const companyLogo = companyLogoElement?.src || "";

          const companyLinkElement = item.querySelector(
            'a[data-field="experience_company_logo"]'
          ) as HTMLAnchorElement;
          const companyUrl = companyLinkElement?.href || "";

          const totalDurationElement = item.querySelector(
            ".t-14.t-normal:not(.t-black--light)"
          );
          const totalDuration = totalDurationElement?.textContent?.trim() || "";

          // Extract positions within the company
          const positions: ExperienceItem["positions"] = [];

          // Check if it's a single position or multiple positions
          const subPositions = item.querySelectorAll(
            ".pvs-entity__sub-components ul li"
          );

          if (subPositions.length > 0) {
            // Multiple positions at the same company
            subPositions.forEach((positionItem) => {
              const titleElement = positionItem.querySelector(
                '.display-flex.align-items-center.mr1.hoverable-link-text.t-bold span[aria-hidden="true"]'
              );
              const title = titleElement?.textContent?.trim() || "";

              const employmentTypeElement = positionItem.querySelector(
                ".t-14.t-normal:not(.t-black--light)"
              );
              const employmentType =
                employmentTypeElement?.textContent?.trim() || "";

              const durationElement = positionItem.querySelector(
                ".t-14.t-normal.t-black--light .pvs-entity__caption-wrapper"
              );
              const duration = durationElement?.textContent?.trim() || "";

              const locationElement = positionItem.querySelector(
                ".t-14.t-normal.t-black--light:not(:has(.pvs-entity__caption-wrapper))"
              );
              const location = locationElement?.textContent?.trim() || "";

              const descriptionElement = positionItem.querySelector(
                '.IFVfvjlOlslIEgxYrDKgeoTkAHoczOTSMUJyk span[aria-hidden="true"]'
              );
              const description = descriptionElement?.textContent?.trim() || "";

              positions.push({
                title,
                employmentType,
                duration,
                location,
                description,
              });
            });
          } else {
            // Single position
            const titleElement = item.querySelector(
              '.display-flex.align-items-center.mr1.hoverable-link-text.t-bold span[aria-hidden="true"]'
            );
            const title = titleElement?.textContent?.trim() || "";

            const durationElements = item.querySelectorAll(
              ".t-14.t-normal.t-black--light .pvs-entity__caption-wrapper"
            );
            const duration = durationElements[0]?.textContent?.trim() || "";

            const locationElements = item.querySelectorAll(
              ".t-14.t-normal.t-black--light:not(:has(.pvs-entity__caption-wrapper))"
            );
            const location = locationElements[0]?.textContent?.trim() || "";

            const descriptionElement = item.querySelector(
              '.IFVfvjlOlslIEgxYrDKgeoTkAHoczOTSMUJyk span[aria-hidden="true"]'
            );
            const description = descriptionElement?.textContent?.trim() || "";

            positions.push({
              title,
              duration,
              location,
              description,
            });
          }

          if (company && positions.length > 0) {
            experienceItems.push({
              company,
              companyLogo,
              companyUrl,
              totalDuration,
              positions,
            });
          }
        } catch (error) {
          console.error("Error extracting experience item:", error);
        }
      });

      return experienceItems;
    });

    return experience;
  }

  private async extractEducation(): Promise<EducationItem[]> {
    logger.info("Extracting education information...");

    const education = await this.page!.evaluate(() => {
      const educationSection = document
        .querySelector("#education")
        ?.closest("section");
      if (!educationSection) return [];

      const educationItems: EducationItem[] = [];
      const educationElements = educationSection.querySelectorAll(
        "ul.aHuuwNRbfGoVAmDFcRhnedUILzQDfxBuGzhPRk > li.artdeco-list__item"
      );

      educationElements.forEach((item) => {
        try {
          const institutionElement = item.querySelector(
            '.display-flex.align-items-center.mr1.hoverable-link-text.t-bold span[aria-hidden="true"]'
          );
          const institution = institutionElement?.textContent?.trim() || "";

          const institutionLogoElement = item.querySelector(
            "img"
          ) as HTMLImageElement;
          const institutionLogo = institutionLogoElement?.src || "";

          const institutionLinkElement = item.querySelector(
            "a"
          ) as HTMLAnchorElement;
          const institutionUrl = institutionLinkElement?.href || "";

          const degreeElement = item.querySelector(
            ".t-14.t-normal:not(.t-black--light)"
          );
          const degree = degreeElement?.textContent?.trim() || "";

          const durationElement = item.querySelector(
            ".t-14.t-normal.t-black--light .pvs-entity__caption-wrapper"
          );
          const duration = durationElement?.textContent?.trim() || "";

          const gradeElement = item.querySelector(
            '.mv1 .IFVfvjlOlslIEgxYrDKgeoTkAHoczOTSMUJyk span[aria-hidden="true"]'
          );
          const grade = gradeElement?.textContent?.trim() || "";

          const descriptionElement = item.querySelector(
            '.pvs-list__item--with-top-padding .IFVfvjlOlslIEgxYrDKgeoTkAHoczOTSMUJyk span[aria-hidden="true"]'
          );
          const description = descriptionElement?.textContent?.trim() || "";

          // Extract skills associated with education
          const skillsElements = item.querySelectorAll(".ivm-entity-pile");
          const skills: string[] = [];
          skillsElements.forEach((skillElement) => {
            const skillText = skillElement.textContent?.trim();
            if (skillText) skills.push(skillText);
          });

          if (institution) {
            educationItems.push({
              institution,
              institutionLogo,
              institutionUrl,
              degree,
              duration,
              grade,
              description,
              skills,
            });
          }
        } catch (error) {
          console.error("Error extracting education item:", error);
        }
      });

      return educationItems;
    });

    return education;
  }

  private async extractSkills(): Promise<string[]> {
    logger.info("Extracting skills information...");

    // Try to navigate to skills section or extract from current page
    const skills = await this.page!.evaluate(() => {
      const skillsElements = document.querySelectorAll(
        '[data-field*="skill"], .skill, .pvs-skill'
      );
      const skills: string[] = [];

      skillsElements.forEach((element) => {
        const skillText = element.textContent?.trim();
        if (skillText && !skills.includes(skillText)) {
          skills.push(skillText);
        }
      });

      return skills;
    });

    return skills;
  }

  private async extractContactInfo(): Promise<
    LinkedInProfile["personalInfo"]["contactInfo"]
  > {
    logger.info("Extracting contact information...");

    try {
      // Look for contact info link
      const contactInfoLink = await this.page!.$('a[href*="contact-info"]');
      if (contactInfoLink) {
        await contactInfoLink.click();
        await this.waitForPageLoad();

        const contactInfo = await this.page!.evaluate(() => {
          const email = document
            .querySelector('[href^="mailto:"]')
            ?.textContent?.trim();
          const phone = document
            .querySelector('[href^="tel:"]')
            ?.textContent?.trim();
          const website = document
            .querySelector('a[href*="http"]:not([href*="linkedin.com"])')
            ?.textContent?.trim();
          const twitter = document
            .querySelector('a[href*="twitter.com"], a[href*="x.com"]')
            ?.textContent?.trim();

          return { email, phone, website, twitter };
        });

        // Navigate back
        await this.page!.goBack();
        await this.waitForPageLoad();

        return contactInfo;
      }
    } catch (error) {
      logger.warn("Could not extract contact info:", error);
    }

    return {};
  }

  public async scrapeProfile(profileUrl: string): Promise<LinkedInProfile> {
    try {
      logger.info(`Starting LinkedIn profile scraping for: ${profileUrl}`);

      await this.initializeBrowser();

      // Navigate to the profile
      await this.page!.goto(profileUrl, { waitUntil: "networkidle0" });
      await this.waitForPageLoad();

      // Extract all profile data
      const personalInfo = await this.extractPersonalInfo();
      const contactInfo = await this.extractContactInfo();
      const experience = await this.extractExperience();
      const education = await this.extractEducation();
      const skills = await this.extractSkills();

      const profile: LinkedInProfile = {
        personalInfo: {
          ...personalInfo,
          contactInfo,
        },
        experience,
        education,
        skills,
        certifications: [], // Can be implemented if needed
        languages: [], // Can be implemented if needed
        recommendations: [], // Can be implemented if needed
        projects: [], // Can be implemented if needed
      };

      logger.info("LinkedIn profile scraping completed successfully");
      return profile;
    } catch (error) {
      logger.error("Error scraping LinkedIn profile:", error);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  private async cleanup(): Promise<void> {
    try {
      if (this.page) {
        await this.page.close();
        this.page = null;
      }
      if (this.browser) {
        await this.browser.close();
        this.browser = null;
      }
    } catch (error) {
      logger.error("Error during cleanup:", error);
    }
  }
}

// Usage example
export async function scrapeLinkedInProfile(
  profileUrl: string
): Promise<LinkedInProfile> {
  const scraper = new LinkedInProfileScraper();
  return await scraper.scrapeProfile(profileUrl);
}

// Example usage:
/*
import { scrapeLinkedInProfile } from './linkedinProfile';


*/
scrapeLinkedInProfile("https://www.linkedin.com/in/dahaneric/").then((data) => {
  console.log(JSON.stringify(data));
});
