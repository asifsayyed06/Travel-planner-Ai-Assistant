/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const app = express();
const PORT = 3000;

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

app.use(express.json({ limit: '10mb' }));

// Ensure persistent trips data folder exists
const TRIPS_FILE_PATH = path.join(process.cwd(), 'data', 'trips.json');
function ensureTripsFile() {
  const dir = path.dirname(TRIPS_FILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(TRIPS_FILE_PATH)) {
    fs.writeFileSync(TRIPS_FILE_PATH, JSON.stringify([]));
  }
}

// -------------------------------------------------------------
// Database Endpoints (Local JSON database for durable storage)
// -------------------------------------------------------------

app.get('/api/trips', (req, res) => {
  try {
    ensureTripsFile();
    const data = fs.readFileSync(TRIPS_FILE_PATH, 'utf-8');
    res.json(JSON.parse(data));
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to retrieve trips: ' + error.message });
  }
});

app.post('/api/trips', (req, res) => {
  try {
    ensureTripsFile();
    const trips = JSON.parse(fs.readFileSync(TRIPS_FILE_PATH, 'utf-8'));
    const newTrip = req.body;
    
    if (!newTrip.id) {
      return res.status(400).json({ error: 'Trip must have an ID' });
    }

    const index = trips.findIndex((t: any) => t.id === newTrip.id);
    if (index >= 0) {
      trips[index] = newTrip;
    } else {
      trips.push(newTrip);
    }

    fs.writeFileSync(TRIPS_FILE_PATH, JSON.stringify(trips, null, 2));
    res.json({ success: true, trip: newTrip });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to save trip: ' + error.message });
  }
});

app.delete('/api/trips/:id', (req, res) => {
  try {
    ensureTripsFile();
    const trips = JSON.parse(fs.readFileSync(TRIPS_FILE_PATH, 'utf-8'));
    const { id } = req.params;
    const filtered = trips.filter((t: any) => t.id !== id);
    fs.writeFileSync(TRIPS_FILE_PATH, JSON.stringify(filtered, null, 2));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to delete trip: ' + error.message });
  }
});

// -------------------------------------------------------------
// AI Generation Endpoints (Using Gemini API)
// -------------------------------------------------------------

// 1. General Interactive Chat Endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, systemInstruction } = req.body;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured in the Secrets settings.');
    }

    // Convert messages history to Gemini Chat contents
    const contents = messages.map((m: any) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: contents,
      config: {
        systemInstruction: systemInstruction || "You are an expert travel planning assistant. Help the user clarify their needs warmly.",
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error('Chat AI Error:', error);
    res.status(500).json({ error: error.message || 'Error communicating with Gemini' });
  }
});

// 2. Destination suggestions with structured JSON output schema
app.post('/api/generate-destinations', async (req, res) => {
  try {
    const { preferences } = req.body;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured in the Secrets settings.');
    }

    const prompt = `Based on these travel preferences, suggest 3-5 amazing specific destinations that fit perfectly.
Preferences:
- Timeline/Duration: ${preferences.timeline}
- Preferred Dates/Season: ${preferences.dates}
- Budget Category: ${preferences.budgetRange}
- Travel Companions: ${preferences.companions}
- Travel Style: ${preferences.style.join(', ')}
- Specific Interests: ${preferences.interests.join(', ')}
- Mobility Restrictions: ${preferences.mobility}
- Climate Preference: ${preferences.climatePreference}
${preferences.currentLocation ? `- Estimated Starting Location: ${preferences.currentLocation}` : ''}

Be specific and practical. Provide high-quality content matching the requested JSON schema.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        systemInstruction: "You are an expert travel consultant. Generate destination options matching user preferences precisely in valid JSON format.",
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: "Generate a unique random short string id" },
              name: { type: Type.STRING, description: "Destination name, e.g., 'Kyoto, Japan' or 'Costa Rica'" },
              whyFits: { type: Type.STRING, description: "Why it fits their style, companions, and interests beautifully" },
              bestTime: { type: Type.STRING, description: "Best season or months to visit" },
              visa: { type: Type.STRING, description: "Approximate visa requirements for global travelers" },
              costRange: { type: Type.STRING, description: "Rough budget estimation (e.g., '$1,500 - $2,500')" },
              weather: { type: Type.STRING, description: "Expected weather (e.g. 'Mild, 18-22°C, mostly sunny')" },
              whyLikeVsAlternative: { type: Type.STRING, description: "Why choose this over other alternative places" }
            },
            required: ["id", "name", "whyFits", "bestTime", "visa", "costRange", "weather", "whyLikeVsAlternative"]
          }
        }
      }
    });

    if (!response.text) {
      throw new Error("No response received from Gemini.");
    }

    const suggestions = JSON.parse(response.text.trim());
    res.json(suggestions);
  } catch (error: any) {
    console.error('Destination Gen Error:', error);
    res.status(500).json({ error: error.message || 'Error generating destinations' });
  }
});

// 3. Complete Detailed Itinerary, Budget, Checklist, and Local Guide Generator
app.post('/api/generate-itinerary', async (req, res) => {
  try {
    const { destination, preferences } = req.body;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured in the Secrets settings.');
    }

    const durationDaysMatch = preferences.timeline.match(/\d+/);
    const durationDays = durationDaysMatch ? parseInt(durationDaysMatch[0]) : 5; // default to 5 days if unspecified

    const prompt = `Generate a fully functional, highly detailed travel planning package for ${destination}.
Duration: ${durationDays} days.
Preferences:
- Timeline/Duration: ${preferences.timeline}
- Season/Dates: ${preferences.dates}
- Budget Range: ${preferences.budgetRange}
- Companions: ${preferences.companions}
- Travel Style: ${preferences.style.join(', ')}
- Interests: ${preferences.interests.join(', ')}
- Mobility constraints: ${preferences.mobility}
- Climate: ${preferences.climatePreference}

Create an extraordinary day-wise plan, full budget breakdown, customized packing checklist, and local advice according to our rules. Each day MUST have a morning, afternoon, and evening slot with specific real attractions, transit times, entry fees, and meal suggestions. All monetary values should correspond to the chosen '${preferences.budgetRange}' budget tier.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        systemInstruction: `You are an elite travel concierge. Generate a complete travel bundle containing a day-by-day schedule, detailed cost calculations, weather packing checklist, local guides, and alternative activities. Ensure all costs are numeric numbers (no strings like '$15', use 15).`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            itinerary: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  dayNumber: { type: Type.INTEGER },
                  title: { type: Type.STRING, description: "Theme of the day, e.g. 'Arrival & Scenic Exploration'" },
                  activities: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        timeSlot: { type: Type.STRING, description: "Morning, Afternoon, or Evening" },
                        timeRange: { type: Type.STRING, description: "e.g., '9:00 AM - 11:30 AM'" },
                        activityName: { type: Type.STRING, description: "Detailed activity title" },
                        locationName: { type: Type.STRING, description: "Real landmark or attraction name" },
                        duration: { type: Type.STRING, description: "e.g., '2.5 hours'" },
                        entryFee: { type: Type.STRING, description: "e.g. '$15' or 'Free'" },
                        howToGetThere: { type: Type.STRING, description: "Detailed local transport instructions" },
                        whatToExpect: { type: Type.STRING, description: "Fascinating description and tips for the visit" },
                        cost: { type: Type.NUMBER, description: "Raw estimated entry/activity cost in USD as a number" }
                      },
                      required: ["timeSlot", "timeRange", "activityName", "locationName", "duration", "entryFee", "howToGetThere", "whatToExpect", "cost"]
                    }
                  },
                  meals: {
                    type: Type.OBJECT,
                    properties: {
                      breakfast: { type: Type.STRING, description: "Breakfast spot and suggested dish" },
                      lunch: { type: Type.STRING, description: "Lunch restaurant / local specialty" },
                      dinner: { type: Type.STRING, description: "Dinner dining venue / recommendation" }
                    },
                    required: ["breakfast", "lunch", "dinner"]
                  },
                  travelTimeBetween: { type: Type.STRING, description: "Approximate daily transit hours/minutes" },
                  restPeriods: { type: Type.STRING, description: "Scheduled recovery slot description" },
                  bufferExplanation: { type: Type.STRING, description: "Explanation of buffer built in to maintain safety and ease" }
                },
                required: ["dayNumber", "title", "activities", "meals", "travelTimeBetween", "restPeriods", "bufferExplanation"]
              }
            },
            budget: {
              type: Type.OBJECT,
              properties: {
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: { type: Type.STRING, description: "Accommodation, Food, Activities, Transportation, Shopping, or Insurance" },
                      costPerUnit: { type: Type.NUMBER, description: "Daily cost as number in USD" },
                      quantity: { type: Type.NUMBER, description: "Days or units multiplier" },
                      total: { type: Type.NUMBER, description: "Total cost category calculation in USD" },
                      details: { type: Type.STRING, description: "Specific inclusions" }
                    },
                    required: ["category", "costPerUnit", "quantity", "total", "details"]
                  }
                },
                subtotal: { type: Type.NUMBER },
                contingency: { type: Type.NUMBER, description: "10% of subtotal" },
                totalEstimated: { type: Type.NUMBER },
                averagePerDay: { type: Type.NUMBER },
                moneySavingTips: { type: Type.ARRAY, items: { type: Type.STRING }, description: "3 highly practical destination savings tips" },
                splurgeRecommendations: { type: Type.ARRAY, items: { type: Type.STRING }, description: "2 splurge upgrade tips" },
                currencyInfo: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING, description: "Local currency code, e.g. EUR" },
                    symbol: { type: Type.STRING, description: "Local currency symbol, e.g. €" },
                    exchangeRate: { type: Type.STRING, description: "E.g. 1 USD = 0.92 EUR" }
                  },
                  required: ["code", "symbol", "exchangeRate"]
                }
              },
              required: ["items", "subtotal", "contingency", "totalEstimated", "averagePerDay", "moneySavingTips", "splurgeRecommendations", "currencyInfo"]
            },
            packingList: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: { type: Type.STRING, description: "Documents, Clothing, Toiletries, Electronics, or Miscellaneous" },
                  notes: { type: Type.STRING, description: "Climate-specific or situational suggestion" },
                  priority: { type: Type.STRING, description: "high, medium, or low based on importance of item" }
                },
                required: ["name", "category", "priority"]
              }
            },
            localGuide: {
              type: Type.OBJECT,
              properties: {
                localTips: { type: Type.ARRAY, items: { type: Type.STRING } },
                culturalAdvice: { type: Type.ARRAY, items: { type: Type.STRING } },
                emergencyContacts: {
                  type: Type.OBJECT,
                  properties: {
                    police: { type: Type.STRING },
                    medical: { type: Type.STRING },
                    touristHotline: { type: Type.STRING },
                    notes: { type: Type.STRING }
                  },
                  required: ["police", "medical", "touristHotline"]
                },
                transportGuide: { type: Type.STRING },
                bestPhotoSpots: { type: Type.ARRAY, items: { type: Type.STRING } },
                diningRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
                shoppingAreas: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["localTips", "culturalAdvice", "emergencyContacts", "transportGuide", "bestPhotoSpots", "diningRecommendations", "shoppingAreas"]
            },
            alternativeActivities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  weatherTrigger: { type: Type.STRING, description: "Rainy, Extreme Heat, Cold, or General Backup" },
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  cost: { type: Type.STRING },
                  location: { type: Type.STRING }
                },
                required: ["weatherTrigger", "name", "description", "cost", "location"]
              }
            }
          },
          required: ["itinerary", "budget", "packingList", "localGuide", "alternativeActivities"]
        }
      }
    });

    if (!response.text) {
      throw new Error("No response received from Gemini.");
    }

    const travelPackage = JSON.parse(response.text.trim());
    res.json(travelPackage);
  } catch (error: any) {
    console.error('Itinerary Gen Error:', error);
    res.status(500).json({ error: error.message || 'Error generating itinerary' });
  }
});

// -------------------------------------------------------------
// Vite and Static File Middleware for Custom Server
// -------------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Travel Planner Server running on http://localhost:${PORT}`);
  });
}

startServer();
