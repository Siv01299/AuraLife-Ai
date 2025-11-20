import { GoogleGenAI, Type, Modality, LiveServerMessage } from "@google/genai";
import { FoodAnalysisResult } from "../types";

const API_KEY = process.env.API_KEY || '';

// Helper to get AI instance (avoids stale closures in some contexts if key changes, though here env is static)
const getAI = () => new GoogleGenAI({ apiKey: API_KEY });

/**
 * Quick Response (Flash Lite)
 */
export const getQuickResponse = async (prompt: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-lite-latest', // Alias for flash lite
    contents: prompt,
  });
  return response.text || "I couldn't generate a quick response.";
};

/**
 * Smart Response (Gemini 3 Pro)
 */
export const getSmartResponse = async (prompt: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
  });
  return response.text || "I couldn't generate a smart response.";
};

/**
 * Deep Thinking Response (Gemini 3 Pro + Thinking Budget)
 */
export const getThinkingResponse = async (prompt: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingBudget: 32768 } // Max budget
    }
  });
  return response.text || "I couldn't complete the complex reasoning task.";
};

/**
 * Grounded Search Response (Gemini 2.5 Flash + Google Search)
 */
export const getSearchResponse = async (prompt: string): Promise<{ text: string; urls: string[] }> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash', // Standard flash for search
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const text = response.text || "No results found.";
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  
  const urls: string[] = [];
  chunks.forEach((chunk: any) => {
    if (chunk.web?.uri) {
      urls.push(chunk.web.uri);
    }
  });

  return { text, urls };
};

/**
 * Image Analysis (Gemini 3 Pro)
 */
export const analyzeImage = async (base64Image: string, mimeType: string, prompt: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType,
            data: base64Image,
          },
        },
        { text: prompt },
      ],
    },
  });
  return response.text || "Could not analyze image.";
};

/**
 * Health: Symptom Checker (Gemini 3 Pro)
 */
export const analyzeSymptoms = async (symptoms: string): Promise<string> => {
  const ai = getAI();
  const prompt = `
    Act as a medical AI assistant. Analyze the following symptoms: "${symptoms}".
    Provide a list of possible conditions, recommended home treatments, and specific warning signs that require immediate doctor attention.
    Format the response in Markdown.
    IMPORTANT: You must start with a clear disclaimer that you are an AI and this is not professional medical advice.
  `;
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
  });
  return response.text || "Unable to analyze symptoms.";
};

/**
 * Health: Pain Mapper (Gemini 3 Pro)
 */
export const analyzePain = async (bodyParts: string, intensity: string): Promise<string> => {
  const ai = getAI();
  const prompt = `
    The user is reporting pain in the following areas: ${bodyParts}, with an overall intensity of ${intensity}/10.
    Analyze potential causes based on common anatomical issues for these regions.
    Discuss if these pains might be connected (e.g., referred pain or posture related).
    Suggest stretches, posture corrections, or immediate actions.
    IMPORTANT: Include a medical disclaimer.
  `;
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
  });
  return response.text || "Unable to analyze pain.";
};

/**
 * Health: Food Scanner (Gemini 3 Pro Vision + JSON Schema)
 */
export const analyzeFood = async (base64Image: string, mimeType: string): Promise<FoodAnalysisResult | null> => {
  const ai = getAI();
  
  const prompt = `
    Act as an expert clinical nutritionist. Analyze the provided food image.
    1. Identify the dish or food items accurately.
    2. Estimate the nutritional content for the visible portion (or a standard serving if ambiguous).
    3. Provide a Health Score (0-10) where 10 is a perfectly balanced, nutrient-dense whole food meal, and 0 is highly processed/unhealthy.
    4. List 3-4 distinct, evidence-based health benefits.
    5. List 3-4 potential disadvantages (e.g., high sodium, hidden sugars, allergens, processed nature).
    6. Write a helpful, actionable summary advising the user on how this fits into a healthy diet.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: {
      parts: [
        { inlineData: { mimeType: mimeType, data: base64Image } },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          foodName: { type: Type.STRING, description: "Specific name of the identified food" },
          healthScore: { type: Type.NUMBER, description: "Health score from 0 to 10" },
          nutrition: {
            type: Type.OBJECT,
            properties: {
              calories: { type: Type.STRING, description: "e.g., '450 kcal'" },
              protein: { type: Type.STRING, description: "e.g., '35g'" },
              carbs: { type: Type.STRING, description: "e.g., '50g'" },
              fats: { type: Type.STRING, description: "e.g., '15g'" }
            }
          },
          benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
          disadvantages: { type: Type.ARRAY, items: { type: Type.STRING } },
          summary: { type: Type.STRING, description: "Expert advice summary" }
        }
      }
    }
  });

  try {
    if (response.text) {
      return JSON.parse(response.text) as FoodAnalysisResult;
    }
    return null;
  } catch (e) {
    console.error("Failed to parse food JSON", e);
    return null;
  }
};

/**
 * Health: Skin Scanner (Gemini 3 Pro Vision)
 */
export const analyzeSkin = async (base64Image: string, mimeType: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: {
      parts: [
        { inlineData: { mimeType: mimeType, data: base64Image } },
        { text: "Analyze this skin image. Identify potential conditions (e.g., acne, eczema, rash). Provide a severity rating (Mild/Moderate/Severe). Suggest over-the-counter treatments and skincare routine adjustments. IMPORTANT: Start with a disclaimer that this is not a medical diagnosis." },
      ],
    },
  });
  return response.text || "Could not analyze skin condition.";
};


/**
 * Text to Speech (Gemini 2.5 Flash TTS)
 */
export const generateSpeech = async (text: string): Promise<Uint8Array | null> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) return null;

  const binaryString = atob(base64Audio);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

/**
 * Decodes Raw PCM data (16-bit, 24kHz default) into an AudioBuffer
 * Because the API returns raw PCM without headers, ctx.decodeAudioData won't work directly.
 */
export const pcmToAudioBuffer = (data: Uint8Array, ctx: AudioContext, sampleRate = 24000): AudioBuffer => {
  // Convert Uint8Array to Int16Array (PCM 16-bit)
  const dataInt16 = new Int16Array(data.buffer);
  const numChannels = 1;
  const frameCount = dataInt16.length;
  
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  const channelData = buffer.getChannelData(0);
  
  for (let i = 0; i < frameCount; i++) {
    // Normalize 16-bit integer (-32768 to 32767) to float (-1.0 to 1.0)
    channelData[i] = dataInt16[i] / 32768.0;
  }
  
  return buffer;
};

/**
 * Helper for Live API audio
 */
export const createBlob = (data: Float32Array): any => {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    
    // Manual btoa for ArrayBuffer
    let binary = '';
    const bytes = new Uint8Array(int16.buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);

    return {
      data: base64,
      mimeType: 'audio/pcm;rate=16000',
    };
};

export const connectLiveSession = async (
    config: any, 
    callbacks: {
        onopen: () => void,
        onmessage: (msg: LiveServerMessage) => void,
        onclose: (e: CloseEvent) => void,
        onerror: (e: ErrorEvent) => void
    }
) => {
    const ai = getAI();
    return ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks,
        config
    });
}