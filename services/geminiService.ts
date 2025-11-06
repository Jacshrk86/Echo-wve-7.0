import { GoogleGenAI, Modality } from "@google/genai";

const MAX_RETRIES = 3;

// Helper to wait for a specified amount of time.
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function generateSpeech(
  text: string, 
  voiceName: string, 
  language: string
): Promise<string> {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voiceName },
            },
            languageCode: language,
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (base64Audio) {
        return base64Audio;
      } else {
        // This could be a safety filtering case. It's not retriable.
        throw new Error("No audio data received from API. The model may have deemed the input unsafe.");
      }
    } catch (error) {
      console.error(`Error generating speech (attempt ${attempt}/${MAX_RETRIES}):`, error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      const lowerCaseErrorMessage = errorMessage.toLowerCase();

      // Handle non-retriable errors first
      if (lowerCaseErrorMessage.includes('voice name') && lowerCaseErrorMessage.includes('not supported')) {
          throw new Error("Invalid voice name selected. Please refresh and choose another voice.");
      }
      if (errorMessage.includes('400') || lowerCaseErrorMessage.includes('invalid')) {
          throw new Error("Invalid request. Please check your input text (and SSML markup) and try again.");
      }
       if (lowerCaseErrorMessage.includes("no audio data received")) { // from our own throw
          throw error;
       }

      // If this is the last attempt, re-throw a user-friendly error.
      if (attempt === MAX_RETRIES) {
        throw new Error("Failed to generate speech after multiple retries due to a server error. Please wait a moment and try again.");
      }

      // Handle retriable errors (e.g., rate limiting, quota)
      if (lowerCaseErrorMessage.includes('429') || lowerCaseErrorMessage.includes('resource_exhausted') || lowerCaseErrorMessage.includes('quota')) {
        let delayMs = 5000 * Math.pow(2, attempt - 1); // Default exponential backoff

        try {
          // Attempt to parse the specific retry delay from the JSON error message
          const jsonStartIndex = errorMessage.indexOf('{');
          if (jsonStartIndex > -1) {
              const errorJsonString = errorMessage.substring(jsonStartIndex);
              const errorJson = JSON.parse(errorJsonString);
              const retryInfo = errorJson?.error?.details?.find(
                (d: any) => d['@type'] === 'type.googleapis.com/google.rpc.RetryInfo'
              );
    
              if (retryInfo?.retryDelay) {
                const delayStr: string = retryInfo.retryDelay; // e.g., "38s"
                const seconds = parseInt(delayStr.replace('s', ''), 10);
                if (!isNaN(seconds)) {
                  delayMs = seconds * 1000 + 500; // Use API-suggested delay + buffer
                }
              }
          }
        } catch (e) {
          console.warn("Could not parse specific retry delay from error. Using default backoff.", e);
        }
        
        console.log(`Rate limit exceeded or quota issue. Retrying in ${delayMs / 1000} seconds...`);
        await sleep(delayMs);

      } else {
        // For other potential server errors (5xx), do a simple exponential backoff.
        const delayMs = 1000 * Math.pow(2, attempt - 1);
        console.log(`An unknown server error occurred. Retrying in ${delayMs / 1000} seconds...`);
        await sleep(delayMs);
      }
    }
  }
  
  // This line should not be reachable if the loop logic is correct.
  throw new Error("Failed to generate speech. Please check your input and API configuration.");
}