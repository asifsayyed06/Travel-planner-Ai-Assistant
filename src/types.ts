/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface TravelPreferences {
  timeline: string; // e.g. "5 days"
  dates: string; // e.g. "September" or precise dates
  budgetRange: 'budget' | 'mid-range' | 'luxury';
  companions: string; // solo, couple, family, group
  style: string[]; // adventure, culture, relaxation, etc.
  interests: string[]; // specific activities or places
  mobility: string; // physical limitations or accessibility needs
  climatePreference: string; // Hot, cold, moderate, rainy, dry
  currentLocation?: string; // for flight cost context
}

export interface DestinationSuggestion {
  id: string;
  name: string;
  whyFits: string;
  bestTime: string;
  visa: string;
  costRange: string;
  weather: string;
  whyLikeVsAlternative: string;
}

export interface ActivityDetail {
  timeSlot: 'Morning' | 'Afternoon' | 'Evening';
  timeRange: string; // e.g. "8:00 - 10:00 AM"
  activityName: string;
  locationName: string;
  duration: string; // e.g. "2 hours"
  entryFee: string; // e.g. "$15" or "Free"
  howToGetThere: string;
  whatToExpect: string;
  cost: number; // raw value for math
}

export interface DayItinerary {
  dayNumber: number;
  title: string;
  activities: ActivityDetail[];
  meals: {
    breakfast: string;
    lunch: string;
    dinner: string;
  };
  travelTimeBetween: string;
  restPeriods: string;
  bufferExplanation: string;
}

export interface BudgetItem {
  category: 'Accommodation' | 'Food' | 'Activities' | 'Transportation' | 'Shopping' | 'Insurance' | 'Other';
  costPerUnit: number;
  quantity: number;
  total: number;
  details: string;
}

export interface BudgetBreakdown {
  items: BudgetItem[];
  subtotal: number;
  contingency: number; // 10%
  totalEstimated: number;
  averagePerDay: number;
  moneySavingTips: string[];
  splurgeRecommendations: string[];
  currencyInfo: {
    code: string;
    symbol: string;
    exchangeRate?: string;
  };
}

export interface PackingItem {
  id: string;
  name: string;
  category: 'Documents' | 'Clothing' | 'Toiletries' | 'Electronics' | 'Miscellaneous';
  packed: boolean;
  notes?: string;
  priority?: 'high' | 'medium' | 'low';
}

export interface LocalGuide {
  localTips: string[];
  culturalAdvice: string[];
  emergencyContacts: {
    police: string;
    medical: string;
    touristHotline: string;
    notes?: string;
  };
  transportGuide: string;
  bestPhotoSpots: string[];
  diningRecommendations: string[];
  shoppingAreas: string[];
}

export interface AlternativeActivity {
  id: string;
  weatherTrigger: 'Rainy' | 'Extreme Heat' | 'Cold' | 'General Backup';
  name: string;
  description: string;
  cost: string;
  location: string;
}

export interface TrackedExpense {
  id: string;
  category: 'Accommodation' | 'Food' | 'Activities' | 'Transportation' | 'Shopping' | 'Other';
  amount: number;
  description: string;
  date: string;
}

export interface Trip {
  id: string;
  destination: string;
  createdAt: string;
  preferences: TravelPreferences;
  suggestions: DestinationSuggestion[];
  selectedSuggestionId?: string;
  itinerary?: DayItinerary[];
  budget?: BudgetBreakdown;
  packingList?: PackingItem[];
  localGuide?: LocalGuide;
  alternativeActivities?: AlternativeActivity[];
  trackedExpenses: TrackedExpense[];
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  // Metadata for rendering customized UI attachments in the chat flow
  suggestedDestinations?: DestinationSuggestion[];
  interactiveStep?: 'preferences' | 'destination-select' | 'none';
}
