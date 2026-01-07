import axios from "axios";
import { logger } from "../../config/logger";
import { MediaResult } from "../../types/socials.t";

async function getSocialsFromGemini(companyName: string): Promise<MediaResult> {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set in environment variables");
    }

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        contents: [
          {
            parts: [
              {
                text: `Give only the social media links (LinkedIn, Facebook, Instagram, Twitter/X) of the company "${companyName}".
                       Format your response as a JSON object with keys: linkedin, facebook, instagram, x.
                       If you can't find a link, use null as the value.
                       Do not include any explanation, only return the JSON.`
              }
            ]
          }
        ]
      },
      {
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

    // Extract the text response from Gemini
    const textResponse = response.data.candidates[0]?.content?.parts[0]?.text;

    if (!textResponse) {
      throw new Error("Invalid response format from Gemini API");
    }

    // Try to parse the JSON response
    try {
      // Clean up the text in case Gemini included code blocks or extra text
      const jsonText = textResponse.replace(/```json|```/g, '').trim();
      const parsedResponse = JSON.parse(jsonText);

      // Validate the response format
      const result: MediaResult = {
        linkedin: parsedResponse.linkedin || null,
        facebook: parsedResponse.facebook || null,
        instagram: parsedResponse.instagram || null,
        x: parsedResponse.x || null
      };

      return result;
    } catch (parseError) {
      logger.error("Failed to parse Gemini response as JSON:", parseError);
      logger.info("Raw response:", textResponse);
      throw new Error("Failed to parse Gemini response");
    }
  } catch (error) {
    logger.error("Error fetching from Gemini API:", error);
    return {
      linkedin: null,
      facebook: null,
      instagram: null,
      x: null
    };
  }
}

export default getSocialsFromGemini;
