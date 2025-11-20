
export enum Page {
  HOME = 'HOME',
  ABOUT = 'ABOUT',
  SERVICES = 'SERVICES',
  BLOG = 'BLOG',
  CONTACT = 'CONTACT',
  ADMIN = 'ADMIN',
  LIVE_COACH = 'LIVE_COACH',
  AI_ASSISTANT = 'AI_ASSISTANT',
  BLOG_POST = 'BLOG_POST',
  AUTH = 'AUTH',
}

export enum ServiceTool {
  NONE = 'NONE',
  SYMPTOM_CHECKER = 'SYMPTOM_CHECKER',
  PAIN_MAPPER = 'PAIN_MAPPER',
  FOOD_SCANNER = 'FOOD_SCANNER',
  SKIN_SCANNER = 'SKIN_SCANNER',
}

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  avatar?: string;
  joinedDate: string;
}

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  imageUrl: string;
  category: string;
  date: string;
}

export interface ServiceItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  toolId: ServiceTool;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  isThinking?: boolean;
  groundingUrls?: string[];
}

export enum ChatMode {
  FAST = 'FAST', // gemini-2.5-flash-lite
  SMART = 'SMART', // gemini-3-pro-preview
  DEEP_THINK = 'DEEP_THINK', // gemini-3-pro-preview + thinking
  RESEARCH = 'RESEARCH', // gemini-2.5-flash + googleSearch
}

export interface AppContent {
  heroHeadline: string;
  heroTagline: string;
}

// --- Food Scanner Types ---

export interface FoodNutrition {
  calories: string;
  protein: string;
  carbs: string;
  fats: string;
}

export interface FoodAnalysisResult {
  foodName: string;
  healthScore: number; // 0-10
  nutrition: FoodNutrition;
  benefits: string[];
  disadvantages: string[];
  summary: string;
}

export interface FoodHistoryItem {
  id: string;
  date: number;
  imageUrl: string; // Base64 data url for preview
  result: FoodAnalysisResult;
}