import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ordered model selection list for standard text tasks with fallback
const GEMINI_TEXT_MODELS = [
  "gemini-3.6-flash",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite"
];

// Helper to sanitize & parse JSON output from model response
function cleanAndParseJSON(text: string) {
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
  }
  return JSON.parse(cleaned);
}

// Helper to get or validate Gemini API client safely without throwing at setup
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim()?.replace(/^["']|["']$/g, '');
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "your_api_key_here") {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

// Helper to generate fallback itinerary when Gemini AI service is unavailable or unconfigured
function buildFallbackItinerary(body: any) {
  const {
    destination = "Explore Destination",
    departureLocation = "Home City",
    startDate = "Upcoming",
    numberOfTravellers = 1,
    durationDays = 3,
    budgetRange = "Mid-range",
    currencyPreference = "USD",
    interests = ["Sightseeing", "Local Food", "Culture"],
    constraints = "None",
    specialRequests = "None"
  } = body;

  const days = Math.min(Math.max(Number(durationDays) || 3, 1), 14);
  const currency = currencyPreference || "USD";

  let baseCostPerDay = 120;
  if (currency === "INR") baseCostPerDay = 3000;
  else if (currency === "EUR" || currency === "GBP") baseCostPerDay = 110;
  else if (currency === "JPY") baseCostPerDay = 15000;
  else if (currency === "AUD" || currency === "CAD" || currency === "SGD") baseCostPerDay = 160;

  if (String(budgetRange).toLowerCase().includes("budget")) baseCostPerDay *= 0.6;
  if (String(budgetRange).toLowerCase().includes("luxury")) baseCostPerDay *= 2.2;

  const totalEstimatedCost = Math.round(baseCostPerDay * days * (Number(numberOfTravellers) || 1));

  const dayThemes = [
    { theme: "Arrival, City Landmarks & Orientation", desc: `Kick off your trip in ${destination} with iconic orientation sights and local welcomes.` },
    { theme: "Cultural Heritage & Historical Wonders", desc: `Discover the deep history, architecture, and cultural landmarks of ${destination}.` },
    { theme: "Culinary Highlights & Local Food Journey", desc: `Savor authentic local delicacies, markets, and food scenes around ${destination}.` },
    { theme: "Nature, Scenic Viewpoints & Outdoor Exploration", desc: `Enjoy scenic landscapes, parks, and breathtaking viewpoints in ${destination}.` },
    { theme: "Artisan Markets, Local Crafts & Shopping", desc: `Explore vibrant local bazaars, boutique shops, and neighborhood gems in ${destination}.` },
    { theme: "Hidden Gems & Local Neighborhood Vibe", desc: `Uncover off-the-beaten-path spots and neighborhood secrets in ${destination}.` },
    { theme: "Relaxed Sightseeing & Farewell Evening", desc: `Unwind with a leisurely stroll, sunset views, and a memorable final dinner.` }
  ];

  const itinerary = [];
  for (let d = 1; d <= days; d++) {
    const themeObj = dayThemes[(d - 1) % dayThemes.length];
    const dayCost = Math.round(baseCostPerDay * (Number(numberOfTravellers) || 1));
    const morningCost = Math.round(dayCost * 0.3);
    const afternoonCost = Math.round(dayCost * 0.4);
    const eveningCost = Math.round(dayCost * 0.3);

    itinerary.push({
      dayNumber: d,
      theme: `Day ${d}: ${themeObj.theme}`,
      description: themeObj.desc,
      items: [
        {
          timeBlock: "Morning (09:00 - 12:30)",
          activityName: `${destination} Central Sightseeing & Iconic Landmarks`,
          locationName: `${destination} City Center`,
          estimatedCost: morningCost,
          estimatedDuration: "3.5 hours",
          description: `Begin Day ${d} exploring iconic monuments, architecture, and scenic walking routes in ${destination}.`,
          bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' top attractions')}`
        },
        {
          timeBlock: "Afternoon (13:00 - 16:30)",
          activityName: `Local Gastronomy & Cultural Museum Visit`,
          locationName: `Historic Quarter, ${destination}`,
          estimatedCost: afternoonCost,
          estimatedDuration: "3.5 hours",
          description: `Enjoy lunch featuring authentic local specialties, followed by a guided cultural or museum experience.`,
          bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' best food tour')}`
        },
        {
          timeBlock: "Evening (17:30 - 21:00)",
          activityName: `Sunset Viewpoint & Fine Dining Experience`,
          locationName: `${destination} Waterfront / Downtown`,
          estimatedCost: eveningCost,
          estimatedDuration: "3.5 hours",
          description: `Relax with golden hour views over ${destination} and savor a memorable dinner at a top-rated local venue.`,
          bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' top restaurants')}`
        }
      ]
    });
  }

  return {
    tripName: `${days}-Day ${destination} ${budgetRange || 'Travel'} Plan`,
    destination,
    departureLocation,
    startDate,
    numberOfTravellers: Number(numberOfTravellers) || 1,
    currencyPreference: currency,
    durationDays: days,
    budgetSummary: `${budgetRange || 'Mid-range'} travel allocation for ${numberOfTravellers || 1} traveler(s) in ${destination}.`,
    totalEstimatedCost,
    currency,
    packingList: [
      `Valid Passport & Official photo ID`,
      `Weather-appropriate clothing for ${destination}`,
      `Universal travel power adapter & power bank`,
      `Comfortable walking shoes for city tours`,
      `Personal toiletries & daily medications`,
      `Compact umbrella / lightweight rain jacket`,
      `Travel insurance policy card & emergency contacts`
    ],
    documentChecklist: [
      `Valid Passport (minimum 6 months validity remaining)`,
      `Visa or Electronic Travel Authorization for ${destination} (if required)`,
      `Flight / Train tickets & boarding passes`,
      `Hotel & Activity reservation vouchers`,
      `Travel Health & Accident Insurance policy`,
      `Credit/Debit cards with zero foreign transaction fees`
    ],
    emergencyContacts: [
      { title: "Police Emergency", number: "112 / 100", category: "Police", description: "Standard emergency dispatch line" },
      { title: "Ambulance & Medical", number: "102 / 108 / 112", category: "Ambulance", description: "Medical emergency dispatch" },
      { title: "Fire Department", number: "101 / 112", category: "Fire", description: "Fire & rescue team" },
      { title: "Tourist Helpline", number: "1800-11-1363", category: "Tourist Helpline", description: "Destination tourist assistance" },
      { title: "General Emergency", number: "112", category: "General", description: "Integrated emergency response" }
    ],
    itinerary,
    alternativeSuggestions: [
      {
        id: "alt-1",
        itemType: "Activity",
        activityName: `Guided Heritage Walking Tour`,
        locationName: `Old Quarter, ${destination}`,
        description: `Explore hidden courtyards, historical stories, and local architecture with an expert local guide.`,
        estimatedCost: Math.round(baseCostPerDay * 0.25)
      },
      {
        id: "alt-2",
        itemType: "Restaurant",
        activityName: `Authentic Local Tasting Menu`,
        locationName: `Central Square, ${destination}`,
        description: `Savor multi-course dishes pairing regional ingredients with local wines or teas.`,
        estimatedCost: Math.round(baseCostPerDay * 0.4)
      },
      {
        id: "alt-3",
        itemType: "Activity",
        activityName: `Sunset Boat Cruise & Scenic River/Bay Tour`,
        locationName: `Waterfront, ${destination}`,
        description: `Take in panoramic skyline and landscape views during golden hour.`,
        estimatedCost: Math.round(baseCostPerDay * 0.35)
      },
      {
        id: "alt-4",
        itemType: "Restaurant",
        activityName: `Rooftop Lounge & Artisan Small Plates`,
        locationName: `Downtown, ${destination}`,
        description: `Enjoy craft beverages and delicious regional tapas with panoramic city views.`,
        estimatedCost: Math.round(baseCostPerDay * 0.3)
      }
    ]
  };
}

// Helper to format raw error messages into clean user-facing descriptions
function formatErrorMessage(err: any): string {
  if (!err) return "An unexpected error occurred.";
  const raw = err.message || String(err);
  if (raw.includes("503") || raw.includes("UNAVAILABLE") || raw.includes("high demand")) {
    return "The Google AI model is experiencing temporary high demand. Please wait a few seconds and try again.";
  }
  if (raw.includes("401") || raw.includes("UNAUTHENTICATED") || raw.includes("ACCESS_TOKEN_TYPE_UNSUPPORTED") || raw.includes("authentication credentials") || raw.includes("GEMINI_API_KEY")) {
    return "Gemini API key is missing or invalid. Please configure or verify your GEMINI_API_KEY in the Settings > Secrets menu.";
  }
  return raw;
}

// Helper to call Gemini with retries and model fallbacks for high-demand / 503 / transient errors
async function generateContentWithRetry(params: any) {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY is missing or unconfigured.");
  }
  let lastErr: any = null;

  for (const modelName of GEMINI_TEXT_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`[Gemini API] Calling model=${modelName} (attempt ${attempt})...`);
        const response = await ai.models.generateContent({
          ...params,
          model: modelName,
        });

        if (response && response.text) {
          return response;
        }
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || err);
        console.warn(`[Gemini API] Failed model=${modelName} (attempt ${attempt}): ${msg}`);

        // If 401 / auth error, don't retry models as credentials won't change
        if (msg.includes("401") || msg.includes("UNAUTHENTICATED") || msg.includes("ACCESS_TOKEN_TYPE_UNSUPPORTED") || msg.includes("GEMINI_API_KEY")) {
          throw err;
        }

        const isTransient =
          msg.includes("503") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("high demand") ||
          msg.includes("429") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("500") ||
          msg.includes("OVERLOADED");

        if (isTransient && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          continue;
        }
        break;
      }
    }
  }

  throw lastErr || new Error("Gemini AI service is currently experiencing high demand. Please try again.");
}

// Helper to enforce strict 7-second timeout for serverless environment compatibility
async function generateContentWithTimeout(params: any, timeoutMs = 7000) {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Gemini API request timed out (7s limit).")), timeoutMs);
  });

  try {
    const result = await Promise.race([
      generateContentWithRetry(params),
      timeoutPromise
    ]);
    return result as any;
  } finally {
    clearTimeout(timer!);
  }
}

export const app = express();

app.use(express.json());

// Health endpoint
app.get("/api/health", (req, res) => {
  const ai = getGeminiClient();
  res.json({ status: "ok", hasApiKey: ai !== null });
});

// Generate itinerary API route
app.post("/api/generate-itinerary", async (req, res) => {
  const reqBody = req.body || {};
  const {
    destination,
    departureLocation,
    startDate,
    numberOfTravellers,
    durationDays,
    travelers,
    budgetRange,
    currencyPreference,
    interests,
    constraints,
    specialRequests
  } = reqBody;

  if (!destination || !durationDays) {
    return res.status(400).json({ error: "Destination and duration are required." });
  }

  const preferredCurrency = currencyPreference || 'USD';

  // Instant fallback if Gemini API key is missing or unconfigured
  const ai = getGeminiClient();
  if (!ai) {
    console.log("GEMINI_API_KEY not configured. Delivering instant structured fallback itinerary.");
    const fallbackData = buildFallbackItinerary(reqBody);
    return res.json(fallbackData);
  }

  const prompt = `Create a highly personalized, complete, day-by-day travel itinerary for a trip to "${destination}" for ${durationDays} days.
  
Travel parameters:
- Departing From: ${departureLocation || 'Not specified'}
- Start Date: ${startDate || 'Not specified'}
- Number of Travellers: ${numberOfTravellers || 1} (${travelers || 'Solo'})
- Preferred Currency: ${preferredCurrency}
- Budget level/range: ${budgetRange || 'mid-range'}
- Key Interests: ${Array.isArray(interests) ? interests.join(', ') : 'general sightseeing'}
- Special constraints (dietary, mobility, visas): ${constraints || 'None'}
- Special requests or notes: ${specialRequests || 'None'}

CRITICAL CURRENCY INSTRUCTION: All cost amounts (totalEstimatedCost and individual estimatedCost for every item/activity) MUST be calculated and provided strictly in ${preferredCurrency}. For instance, if ${preferredCurrency} is "INR", prices MUST be realistic INR figures (e.g., 500, 1500, 3500, 25000), NOT USD figures (e.g., 10, 20). The "currency" field MUST be strictly set to "${preferredCurrency}".

Please return a detailed plan with estimated costs strictly in ${preferredCurrency}. Include a packing list and required travel documents checklist tailored to the destination and traveler requirements. Include 3-5 high-quality alternative suggestions (activities/meals).
Also include 4-6 local destination emergency contacts for "${destination}" (Police, Ambulance, Tourist Helpline, Fire, General Emergency, Embassy/Consulate).`;

  try {
    const response = await generateContentWithTimeout({
      contents: prompt,
      config: {
        systemInstruction: "You are an expert, friendly travel agent and local guide. Your job is to create highly accurate, realistic, geographically optimized travel plans. Ensure estimated costs and time durations are highly realistic. Avoid generic advice, provide specific venue names and detailed descriptions. You must output strictly formatted valid JSON matching the specified schema.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tripName: { type: Type.STRING },
            destination: { type: Type.STRING },
            departureLocation: { type: Type.STRING },
            startDate: { type: Type.STRING },
            numberOfTravellers: { type: Type.INTEGER },
            currencyPreference: { type: Type.STRING },
            durationDays: { type: Type.INTEGER },
            budgetSummary: { type: Type.STRING },
            totalEstimatedCost: { type: Type.NUMBER },
            currency: { type: Type.STRING, description: `Currency code, e.g. ${preferredCurrency}` },
            packingList: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            documentChecklist: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            emergencyContacts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  number: { type: Type.STRING },
                  category: { type: Type.STRING, description: "Police, Ambulance, Fire, Tourist Helpline, General, or Embassy" },
                  description: { type: Type.STRING }
                },
                required: ["title", "number", "category"]
              }
            },
            itinerary: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  dayNumber: { type: Type.INTEGER },
                  theme: { type: Type.STRING },
                  description: { type: Type.STRING },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        timeBlock: { type: Type.STRING, description: "e.g. Morning, Afternoon, Evening" },
                        activityName: { type: Type.STRING },
                        locationName: { type: Type.STRING },
                        estimatedCost: { type: Type.NUMBER, description: `Estimated cost in ${preferredCurrency}` },
                        estimatedDuration: { type: Type.STRING, description: "e.g. 2 hours" },
                        description: { type: Type.STRING },
                        bookingLinkPlaceholder: { type: Type.STRING }
                      },
                      required: ["timeBlock", "activityName", "locationName", "estimatedCost", "description"]
                    }
                  }
                },
                required: ["dayNumber", "theme", "description", "items"]
              }
            },
            alternativeSuggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: "unique identifier, e.g. alt-1" },
                  itemType: { type: Type.STRING, description: "Activity or Restaurant" },
                  activityName: { type: Type.STRING },
                  locationName: { type: Type.STRING },
                  description: { type: Type.STRING },
                  estimatedCost: { type: Type.NUMBER }
                },
                required: ["id", "itemType", "activityName", "locationName", "description", "estimatedCost"]
              }
            }
          },
          required: ["tripName", "destination", "durationDays", "budgetSummary", "totalEstimatedCost", "currency", "packingList", "documentChecklist", "itinerary", "alternativeSuggestions"]
        }
      }
    }, 7000);

    const responseText = response?.text;
    if (!responseText) {
      throw new Error("No response text received from Gemini.");
    }

    const parsedJSON = cleanAndParseJSON(responseText);
    return res.json(parsedJSON);
  } catch (err: any) {
    console.warn("Gemini generation failed or timed out. Returning fallback structured itinerary:", err?.message || err);
    try {
      const fallbackData = buildFallbackItinerary(reqBody);
      return res.json(fallbackData);
    } catch (fallbackErr) {
      console.error("Fallback generation error:", fallbackErr);
      return res.status(500).json({ error: formatErrorMessage(err) });
    }
  }
});

// Custom route for in-trip support chat (chat assistant)
app.post("/api/chat-assistant", async (req, res) => {
  const reqBody = req.body || {};
  const { messages, currentItineraryContext } = reqBody;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Messages array is required." });
  }

  const dest = currentItineraryContext?.destination || "your destination";
  const lastUserMsg = messages[messages.length - 1]?.content || "";

  let defaultFallbackReply = `Here are some quick tips for your trip to ${dest}:\n\n` +
    `• **Transportation:** Local taxis and rideshares are easily accessible near major hubs in ${dest}.\n` +
    `• **Dining:** Try authentic local restaurants in the city center for fresh regional flavors.\n` +
    `• **Emergency:** Dial 112 / 100 for immediate assistance in ${dest}.\n` +
    `• **Currency & Payments:** Carry a mix of local currency cards and cash for small local vendors.`;

  if (lastUserMsg.toLowerCase().includes("language") || lastUserMsg.toLowerCase().includes("phrase") || lastUserMsg.toLowerCase().includes("speak") || lastUserMsg.toLowerCase().includes("basics")) {
    defaultFallbackReply = `Here are essential everyday phrases for ${dest}:\n\n` +
      `• Hello - Hello / Local Greeting\n` +
      `• Thank You - Thank You / Local Phrase\n` +
      `• How Much Is This? - How Much?\n` +
      `• Excuse Me - Excuse Me\n` +
      `• Where is...? - Where is...?\n` +
      `• Help / Emergency - Emergency Help\n` +
      `• Yes - Yes\n` +
      `• No - No`;
  }

  const ai = getGeminiClient();
  if (!ai) {
    return res.json({ message: defaultFallbackReply });
  }

  try {
    const contents = messages.map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    }));

    const systemPrompt = `You are a helpful, real-time local travel companion. The user is currently on their trip to ${dest}. 
Here is their current trip context: ${JSON.stringify(currentItineraryContext || {})}.
Answer questions about local transportation, restaurants, weather alternatives, translation, emergency contacts, or changes. 
Keep your answers brief, actionable, and friendly for a beginner traveler. 

CRITICAL INSTRUCTION FOR LOCAL LANGUAGE / BASICS:
If the user asks "Want to Know Local Language Basics ?" or asks for local language/phrases/basics for ${dest}:
Provide a clean, bulleted list of 6-10 essential everyday phrases in the primary local language of ${dest}.
Format EVERY item strictly as:
• [English Phrase] - [Local Translation]

Examples:
• Hello - Namaste / Kem Chho
• How Are You? - Kem Chho
• Thank You - Shukriya / Dhanyavad
• Goodbye - Alvida / Phir Milenge
• Yes - Haan
• No - Naa
• Excuse Me - Maaf Kijiye
• How Much Is This? - Kitne Ka Hai?

Keep it directly formatted, clean, and concise without long conversational paragraphs!`;

    const response = await generateContentWithTimeout({
      contents: contents,
      config: {
        systemInstruction: systemPrompt
      }
    }, 7000);

    return res.json({ message: response.text });
  } catch (err: any) {
    console.warn("Chat Assistant Gemini call failed or timed out, returning fallback:", err?.message || err);
    return res.json({ message: defaultFallbackReply });
  }
});

// Catch-all 404 handler specifically for /api routes so they never return HTML
app.all("/api/*", (req, res) => {
  res.status(404).json({ error: `API endpoint '${req.originalUrl}' not found.` });
});

// Global error handler for /api routes to guarantee JSON error output
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith("/api")) {
    console.error("API Route Error:", err);
    return res.status(err.status || 500).json({
      error: formatErrorMessage(err)
    });
  }
  next(err);
});

export default app;

async function startServer() {
  const PORT = process.env.PORT || 3000;

  // Serve static assets / handle Vite
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (!process.env.VERCEL) {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (!process.env.VERCEL) {
    app.listen(Number(PORT), "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }
}

if (!process.env.VERCEL) {
  startServer();
}
