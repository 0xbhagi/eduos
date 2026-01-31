
import { GoogleGenAI, Modality, Type } from "@google/genai";

const handleApiError = (err: any) => {
  console.error("Gemini API Error:", err);
  if (err.message?.includes("429") || err.status === 429) {
    throw new Error("QUOTA_EXHAUSTED");
  }
  throw err;
};

export const generateRoadmap = async (profile: any) => {
  // Fix: Initializing GoogleGenAI with process.env.API_KEY per named parameter requirement.
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
  const prompt = `Based on this user profile, generate a comprehensive learning roadmap:
  ${JSON.stringify(profile)}
  Return a JSON array of steps with id, title, description, duration, and type ('short', 'mid', 'long').
  Make it creative and tailored to their specific career goal.`;

  try {
    // Fix: Using gemini-3-pro-preview for complex reasoning task (roadmap generation).
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              duration: { type: Type.STRING },
              type: { type: Type.STRING },
            },
            required: ['id', 'title', 'description', 'duration', 'type']
          }
        }
      }
    });

    return JSON.parse(response.text || '[]');
  } catch (err) {
    return handleApiError(err);
  }
};

export const generateQuiz = async (topic: string, level: string) => {
  // Fix: Initializing GoogleGenAI with process.env.API_KEY per named parameter requirement.
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
  const prompt = `Generate a 5-question multiple choice quiz about "${topic}" for "${level}" level students. 
  Each question should have 4 options and 1 correct answer. Return as JSON array.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.STRING },
              explanation: { type: Type.STRING }
            },
            required: ['question', 'options', 'correctAnswer', 'explanation']
          }
        }
      }
    });

    return JSON.parse(response.text || '[]');
  } catch (err) {
    return handleApiError(err);
  }
};

export const getResourcesForStep = async (step: string, educationLevel: string) => {
  // Fix: Initializing GoogleGenAI with process.env.API_KEY per named parameter requirement.
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
  const prompt = `Find educational resources for the topic: "${step}" for level: "${educationLevel}". 
  Include NCERT links if applicable. Return JSON array of objects with id, title, type (textbook, video, notes, quiz), url, description, source.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              title: { type: Type.STRING },
              type: { type: Type.STRING },
              url: { type: Type.STRING },
              description: { type: Type.STRING },
              source: { type: Type.STRING },
            },
            required: ['id', 'title', 'type', 'url', 'description']
          }
        }
      }
    });

    return JSON.parse(response.text || '[]');
  } catch (err) {
    return handleApiError(err);
  }
};

// --- Audio Encoding & Decoding ---
export function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}
