import express from "express";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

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
  const numTravelers = Number(numberOfTravellers) || 1;

  let baseCostPerDay = 120;
  if (currency === "INR") baseCostPerDay = 3500;
  else if (currency === "EUR" || currency === "GBP") baseCostPerDay = 110;
  else if (currency === "JPY") baseCostPerDay = 16000;
  else if (currency === "AUD" || currency === "CAD" || currency === "SGD") baseCostPerDay = 160;

  if (String(budgetRange).toLowerCase().includes("budget")) baseCostPerDay *= 0.6;
  if (String(budgetRange).toLowerCase().includes("luxury")) baseCostPerDay *= 2.2;

  const totalEstimatedCost = Math.round(baseCostPerDay * days * numTravelers);

  // Pool of varied time schedules across days
  const schedulePool = [
    { mTime: "Morning (09:00 - 12:00)", mDur: "3.0 hours", aTime: "Afternoon (13:00 - 16:30)", aDur: "3.5 hours", eTime: "Evening (18:00 - 21:00)", eDur: "3.0 hours" },
    { mTime: "Morning (08:30 - 11:30)", mDur: "3.0 hours", aTime: "Afternoon (12:30 - 16:00)", aDur: "3.5 hours", eTime: "Evening (17:30 - 21:30)", eDur: "4.0 hours" },
    { mTime: "Morning (09:30 - 12:30)", mDur: "3.0 hours", aTime: "Afternoon (13:30 - 17:00)", aDur: "3.5 hours", eTime: "Evening (18:30 - 21:00)", eDur: "2.5 hours" },
    { mTime: "Morning (08:00 - 12:00)", mDur: "4.0 hours", aTime: "Afternoon (13:00 - 16:30)", aDur: "3.5 hours", eTime: "Evening (18:00 - 21:30)", eDur: "3.5 hours" },
    { mTime: "Morning (10:00 - 12:30)", mDur: "2.5 hours", aTime: "Afternoon (13:30 - 16:00)", aDur: "2.5 hours", eTime: "Evening (17:00 - 20:30)", eDur: "3.5 hours" },
    { mTime: "Morning (08:30 - 12:00)", mDur: "3.5 hours", aTime: "Afternoon (13:00 - 16:30)", aDur: "3.5 hours", eTime: "Evening (18:00 - 21:00)", eDur: "3.0 hours" },
    { mTime: "Morning (09:00 - 11:30)", mDur: "2.5 hours", aTime: "Afternoon (12:30 - 15:30)", aDur: "3.0 hours", eTime: "Evening (17:30 - 22:00)", eDur: "4.5 hours" }
  ];

  // Pool of varied cost allocation ratios across days
  const costDistributionPool = [
    { m: 0.22, a: 0.38, e: 0.40 },
    { m: 0.18, a: 0.42, e: 0.40 },
    { m: 0.35, a: 0.30, e: 0.35 },
    { m: 0.40, a: 0.25, e: 0.35 },
    { m: 0.15, a: 0.45, e: 0.40 },
    { m: 0.25, a: 0.35, e: 0.40 },
    { m: 0.20, a: 0.30, e: 0.50 }
  ];

  // Pre-configured rich destination activity database
  const destLower = String(destination).toLowerCase();

  type DayActivityPack = {
    theme: string;
    description: string;
    morning: { name: string; loc: string; desc: string; duration?: string; costRatio?: number };
    afternoon: { name: string; loc: string; desc: string; duration?: string; costRatio?: number };
    evening: { name: string; loc: string; desc: string; duration?: string; costRatio?: number };
  };

  const destinationPacks: Record<string, DayActivityPack[]> = {
    japan: [
      {
        theme: "Day 1: Asakusa Traditions & Skytree Views",
        description: "Explore Tokyo's oldest temple, vibrant shopping streets, and panoramic views.",
        morning: { name: "Senso-ji Temple & Nakamise Street", loc: "Asakusa, Tokyo", desc: "Walk through Thunder Gate (Kaminarimon) and sample traditional rice crackers along Nakamise Dori.", duration: "2.5 hours", costRatio: 0.15 },
        afternoon: { name: "Akihabara Electric Town & Anime Hub", loc: "Akihabara, Tokyo", desc: "Discover multi-story electronics stores, retro gaming cafes, and manga specialty shops.", duration: "3.5 hours", costRatio: 0.35 },
        evening: { name: "Tokyo Skytree Sunset & Solamachi Dinner", loc: "Oshiage, Tokyo", desc: "Take in 360-degree views of Tokyo from 450m above, followed by ramen and izakaya dining.", duration: "3 hours", costRatio: 0.5 }
      },
      {
        theme: "Day 2: Imperial Shrine, Harajuku & Shibuya Scramble",
        description: "Immerse in tranquil forest shrines, youth fashion trends, and Tokyo's world-famous scramble.",
        morning: { name: "Meiji Jingu Shrine & Cedar Forest Walk", loc: "Harajuku, Tokyo", desc: "Stroll through peaceful cedar forest paths to Tokyo's grandest Shinto shrine.", duration: "3 hours", costRatio: 0.12 },
        afternoon: { name: "Takeshita Street & Omotesando Architecture", loc: "Harajuku, Tokyo", desc: "Try colorful crepes, explore quirky boutiques, and walk Omotesando's tree-lined avenues.", duration: "3.5 hours", costRatio: 0.38 },
        evening: { name: "Shibuya Crossing & Rooftop Sky Lounge", loc: "Shibuya, Tokyo", desc: "Experience the world's busiest pedestrian crossing and dine at Shibuya Sky lounge.", duration: "3.5 hours", costRatio: 0.50 }
      },
      {
        theme: "Day 3: Tsukiji Seafood & Digital Art Wonderland",
        description: "Sample fresh sushi, experience futuristic art, and relax along Tokyo Bay.",
        morning: { name: "Tsukiji Outer Seafood Market Gourmet Crawl", loc: "Tsukiji, Tokyo", desc: "Savor fresh tamagoyaki, wagyu skewers, and fresh sashimi at vibrant market stalls.", duration: "3 hours", costRatio: 0.32 },
        afternoon: { name: "teamLab Planets Immersive Digital Art Museum", loc: "Toyosu, Tokyo", desc: "Wade through water and walk among endless floating crystal light installations.", duration: "3 hours", costRatio: 0.38 },
        evening: { name: "Odaiba Waterfront Promenade & Rainbow Bridge", loc: "Odaiba, Tokyo", desc: "Enjoy Tokyo Bay evening breeze, Statue of Liberty replica, and waterfront dining.", duration: "3 hours", costRatio: 0.30 }
      },
      {
        theme: "Day 4: Historic Shinjuku Gardens & Memory Lane",
        description: "Contrast serene Japanese gardens with neon night life and traditional yakitori alleys.",
        morning: { name: "Shinjuku Gyoen National Garden & Tea House", loc: "Shinjuku, Tokyo", desc: "Walk across traditional Japanese landscapes, French formal gardens, and greenhouses.", duration: "2.5 hours", costRatio: 0.18 },
        afternoon: { name: "Metropolitan Government Building Observatory", loc: "West Shinjuku, Tokyo", desc: "Ascend 202 meters for panoramic Tokyo views (and Mount Fuji on clear days).", duration: "2 hours", costRatio: 0.22 },
        evening: { name: "Omoide Yokocho (Memory Lane) Yakitori Feast", loc: "Shinjuku, Tokyo", desc: "Dine at intimate counter stalls serving flame-grilled skewers and local craft beverages.", duration: "4 hours", costRatio: 0.60 }
      },
      {
        theme: "Day 5: Kyoto Fushimi Inari & Geisha Quarter",
        description: "Travel to historic Kyoto for thousand red torii gates and preserved wooden teahouses.",
        morning: { name: "Fushimi Inari Taisha Thousand Torii Gates", loc: "Fushimi, Kyoto", desc: "Hike through iconic vermilion torii gate tunnels scaling Mount Inari.", duration: "3.5 hours", costRatio: 0.15 },
        afternoon: { name: "Gion Historic District & Hanami-koji Lane", loc: "Gion, Kyoto", desc: "Stroll preserved wooden machiya townhouses and spot traditional geiko and maiko.", duration: "3 hours", costRatio: 0.35 },
        evening: { name: "Pontocho Alley Riverfront Kaiseki Dinner", loc: "Pontocho, Kyoto", desc: "Enjoy multi-course seasonal Kyoto dining overlooking the Kamogawa River.", duration: "3.5 hours", costRatio: 0.50 }
      },
      {
        theme: "Day 6: Arashiyama Bamboo Grove & Golden Pavilion",
        description: "Marvel at towering bamboo forests, mountain monkeys, and shimmering zen temples.",
        morning: { name: "Arashiyama Bamboo Grove & Tenryu-ji Temple", loc: "Arashiyama, Kyoto", desc: "Walk through serene green bamboo paths and UNESCO world heritage zen gardens.", duration: "3 hours", costRatio: 0.20 },
        afternoon: { name: "Iwatayama Monkey Park & Togetsukyo Bridge", loc: "Arashiyama, Kyoto", desc: "Short mountain climb to interact with wild macaque monkeys with views over Kyoto.", duration: "2.5 hours", costRatio: 0.25 },
        evening: { name: "Kinkaku-ji (Golden Pavilion) Sunset View", loc: "Kita Ward, Kyoto", desc: "Admire the top two floors covered in pure gold leaf reflecting across Kyoko-chi pond.", duration: "3 hours", costRatio: 0.55 }
      },
      {
        theme: "Day 7: Osaka Castle & Dotonbori Street Food Paradise",
        description: "Discover Japan's kitchen with towering samurai strongholds and neon night markets.",
        morning: { name: "Osaka Castle Park & Museum Keep", loc: "Chuo Ward, Osaka", desc: "Explore grand stone walls, cherry blossom orchards, and historical samurai armors.", duration: "3 hours", costRatio: 0.25 },
        afternoon: { name: "Shinsekai Retro Quarter & Tsutenkaku Tower", loc: "Naniwa Ward, Osaka", desc: "Sample golden crispy kushikatsu (skewered fried delicacies) in Osaka's retro district.", duration: "3 hours", costRatio: 0.30 },
        evening: { name: "Dotonbori Street Food Crawl & Glico Man Sign", loc: "Dotonbori, Osaka", desc: "Taste hot takoyaki octopus balls and okonomiyaki pancakes along the illuminated canal.", duration: "3.5 hours", costRatio: 0.45 }
      }
    ],
    paris: [
      {
        theme: "Day 1: Eiffel Tower & Seine River Welcome",
        description: "Experience Paris's most famous landmark and iconic waterfront vistas.",
        morning: { name: "Eiffel Tower Summit & Champ de Mars", loc: "7th Arrondissement, Paris", desc: "Take the elevator to the top of Paris for breathtaking 360-degree city views.", duration: "3 hours", costRatio: 0.35 },
        afternoon: { name: "Seine River Sightseeing Cruise", loc: "Port de la Bourdonnais, Paris", desc: "Glide past Notre-Dame, Musée d'Orsay, and historic stone bridges.", duration: "2 hours", costRatio: 0.25 },
        evening: { name: "Trocadéro Sunset & Parisian Bistro Dinner", loc: "16th Arrondissement, Paris", desc: "Watch the Eiffel Tower light show while dining on classic French onion soup and steak frites.", duration: "3.5 hours", costRatio: 0.40 }
      },
      {
        theme: "Day 2: Louvre Masterpieces & Montmartre Artists",
        description: "Discover world-famous art treasures and bohemian hilltops with sweeping city views.",
        morning: { name: "Louvre Museum Guided Highlights Tour", loc: "1st Arrondissement, Paris", desc: "See the Mona Lisa, Venus de Milo, and Winged Victory of Samothrace.", duration: "3.5 hours", costRatio: 0.38 },
        afternoon: { name: "Tuileries Garden & Place Vendôme", loc: "1st Arrondissement, Paris", desc: "Stroll former royal gardens, fountain basins, and luxury boutique squares.", duration: "2.5 hours", costRatio: 0.17 },
        evening: { name: "Montmartre Hill & Sacré-Cœur Sunset", loc: "18th Arrondissement, Paris", desc: "Explore cobblestone artist squares (Place du Tertre) and panoramic Sacré-Cœur vistas.", duration: "3 hours", costRatio: 0.45 }
      },
      {
        theme: "Day 3: Impressionist Art & Historic Latin Quarter",
        description: "Celebrate Monet and Van Gogh before exploring historic student quarters and vintage cafes.",
        morning: { name: "Musée d'Orsay Impressionist Gallery", loc: "7th Arrondissement, Paris", desc: "Marvel at masterworks by Monet, Renoir, Degas, and Van Gogh inside a grand railway station.", duration: "3 hours", costRatio: 0.30 },
        afternoon: { name: "Saint-Germain-des-Prés Historic Cafes", loc: "6th Arrondissement, Paris", desc: "Savor café au lait at Café de Flore and walk through Luxembourg Gardens.", duration: "2.5 hours", costRatio: 0.25 },
        evening: { name: "Latin Quarter & Sorbonne Neighborhood Walk", loc: "5th Arrondissement, Paris", desc: "Discover medieval alleyways, Panthéon monuments, and cozy wine bars.", duration: "3.5 hours", costRatio: 0.45 }
      }
    ],
    london: [
      {
        theme: "Day 1: Royal Westminster & London Eye",
        description: "Discover Britain's political heart, historic abbey, and panoramic big wheel views.",
        morning: { name: "Big Ben & Houses of Parliament", loc: "Westminster, London", desc: "Marvel at Elizabeth Tower, Parliament Square statues, and Parliament Architecture.", duration: "2.5 hours", costRatio: 0.18 },
        afternoon: { name: "Westminster Abbey Guided Tour", loc: "Westminster, London", desc: "Walk through royal coronation sites, Poet's Corner, and historic royal tombs.", duration: "2.5 hours", costRatio: 0.32 },
        evening: { name: "London Eye Flight & Southbank River Dining", loc: "South Bank, London", desc: "Board a glass pod for 360-degree London views followed by riverfront dining.", duration: "3.5 hours", costRatio: 0.50 }
      },
      {
        theme: "Day 2: Tower of London & Borough Market",
        description: "Uncover a 1,000-year-old fortress, shiny crown jewels, and London's top food market.",
        morning: { name: "Tower of London & Crown Jewels", loc: "Tower Hill, London", desc: "Meet the Yeoman Warders (Beefeaters), see ravens, and marvel at the Crown Jewels.", duration: "3.5 hours", costRatio: 0.38 },
        afternoon: { name: "Tower Bridge Skywalk & Glass Floor", loc: "Tower Bridge, London", desc: "Walk high above the Thames and look down through glass floor walkways.", duration: "2 hours", costRatio: 0.22 },
        evening: { name: "Borough Market Culinary Tasting", loc: "Southwark, London", desc: "Sample artisanal cheeses, hot salt beef bagels, mushroom risotto, and craft cider.", duration: "3 hours", costRatio: 0.40 }
      }
    ]
  };

  // Check matching destination pack key
  let matchedPackKey = Object.keys(destinationPacks).find(k => destLower.includes(k));

  const dayThemesGeneric = [
    { theme: "Arrival, Central Landmarks & City Orientation", desc: "Get acquainted with the central district, iconic architecture, and vibrant town squares." },
    { theme: "Cultural Heritage, Historic Forts & Museums", desc: "Uncover ancient heritage, sacred temples/cathedrals, and historical museum exhibits." },
    { theme: "Culinary Gastronomy & Local Food Markets", desc: "Savor authentic regional street foods, culinary tours, and artisan food bazaars." },
    { theme: "Nature Reserves, Scenic Heights & Viewpoints", desc: "Take in breathtaking natural vistas, lush parks, and panoramic mountain or coastal lookouts." },
    { theme: "Artisan Crafts, Local Bazaars & Shopping", desc: "Explore boutique quarters, craft workshops, and vibrant shopping promenades." },
    { theme: "Hidden Gems & Local Neighborhood Vibe", desc: "Escape tourist crowds to discover charming local alleys, secret gardens, and authentic cafes." },
    { theme: "Waterfront Promenade & Farewell Sunset Dinner", desc: "Relax with a scenic river or ocean stroll, sunset viewpoint, and a memorable final banquet." },
    { theme: "Arts & Performing Culture Exploration", desc: "Dive into local art galleries, theater performances, and live music venues." },
    { theme: "Architectural Wonders & Royal Palaces", desc: "Marvel at majestic palaces, historic arches, and celebrated engineering landmarks." },
    { theme: "Coastal Beaches / Lakefront Leisure Day", desc: "Unwind along pristine shorelines, lake promenades, and beachside lounges." },
    { theme: "Historic Old Quarter Walking Tour", desc: "Wander stone cobblestone streets, heritage courtyards, and ancient city gates." },
    { theme: "Sculpture Gardens & Botanical Wonders", desc: "Stroll manicured botanical gardens, glasshouses, and outdoor art installations." },
    { theme: "Panoramas, Skydecks & Rooftop Lounges", desc: "Ascend high-rise skydecks for sunset drinks and glowing city skylines." },
    { theme: "Local Traditions & Craftsmanship Workshop", desc: "Learn traditional artisan techniques, tea/wine tastings, and souvenir shopping." }
  ];

  const itinerary = [];
  for (let d = 1; d <= days; d++) {
    const dayCost = Math.round(baseCostPerDay * numTravelers);
    const schedule = schedulePool[(d - 1) % schedulePool.length];
    const defaultCostRatios = costDistributionPool[(d - 1) % costDistributionPool.length];

    // Day-based variance factor (+/- 12%) so costs differ dynamic for every day
    const dayVariance = 0.88 + (((d * 19 + 7) % 25) / 100);

    let dayData: {
      theme: string;
      description: string;
      items: Array<{
        timeBlock: string;
        activityName: string;
        locationName: string;
        estimatedCost: number;
        estimatedDuration: string;
        description: string;
        bookingLinkPlaceholder: string;
      }>;
    };

    if (matchedPackKey && destinationPacks[matchedPackKey][d - 1]) {
      const pack = destinationPacks[matchedPackKey][d - 1];

      const mRatio = pack.morning.costRatio || defaultCostRatios.m;
      const aRatio = pack.afternoon.costRatio || defaultCostRatios.a;
      const eRatio = pack.evening.costRatio || defaultCostRatios.e;

      const mCost = Math.max(100, Math.round((dayCost * mRatio * dayVariance) / 100) * 100);
      const aCost = Math.max(100, Math.round((dayCost * aRatio * dayVariance) / 100) * 100);
      const eCost = Math.max(100, Math.round((dayCost * eRatio * dayVariance) / 100) * 100);

      dayData = {
        theme: pack.theme,
        description: pack.description,
        items: [
          {
            timeBlock: schedule.mTime,
            activityName: pack.morning.name,
            locationName: pack.morning.loc,
            estimatedCost: mCost,
            estimatedDuration: pack.morning.duration || schedule.mDur,
            description: pack.morning.desc,
            bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' ' + pack.morning.name)}`
          },
          {
            timeBlock: schedule.aTime,
            activityName: pack.afternoon.name,
            locationName: pack.afternoon.loc,
            estimatedCost: aCost,
            estimatedDuration: pack.afternoon.duration || schedule.aDur,
            description: pack.afternoon.desc,
            bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' ' + pack.afternoon.name)}`
          },
          {
            timeBlock: schedule.eTime,
            activityName: pack.evening.name,
            locationName: pack.evening.loc,
            estimatedCost: eCost,
            estimatedDuration: pack.evening.duration || schedule.eDur,
            description: pack.evening.desc,
            bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' ' + pack.evening.name)}`
          }
        ]
      };
    } else {
      // Dynamic distinct day generator for any destination
      const themeObj = dayThemesGeneric[(d - 1) % dayThemesGeneric.length];

      const mCost = Math.max(100, Math.round((dayCost * defaultCostRatios.m * dayVariance) / 100) * 100);
      const aCost = Math.max(100, Math.round((dayCost * defaultCostRatios.a * dayVariance) / 100) * 100);
      const eCost = Math.max(100, Math.round((dayCost * defaultCostRatios.e * dayVariance) / 100) * 100);

      const morningActivities = [
        { name: `${destination} Central Heritage & Landmark Walk`, loc: `${destination} City Center`, desc: `Start Day ${d} exploring iconic monuments, architecture, and historical squares in ${destination}.` },
        { name: `${destination} Grand Cathedral & Sacred Old Quarter`, loc: `Old Quarter, ${destination}`, desc: `Discover centuries of spiritual history, stained glass, and historic stonework in ${destination}.` },
        { name: `${destination} Morning Bazaar & Local Breakfast Tasting`, loc: `Central Market, ${destination}`, desc: `Savor freshly baked breakfast delicacies, seasonal fruits, and aromatic local teas.` },
        { name: `${destination} Botanical Gardens & Lake Park Stroll`, loc: `Green Belt, ${destination}`, desc: `Enjoy morning quietude amidst rare flora, fountain ponds, and shaded walking paths.` },
        { name: `${destination} Royal Palace & Citadel Grounds Tour`, loc: `Upper Citadel, ${destination}`, desc: `Explore towering stone ramparts, courtyard gardens, and historic guard posts.` },
        { name: `${destination} Scenic Riverfront & Coastal Boardwalk Stroll`, loc: `Waterfront Promenade, ${destination}`, desc: `Breathe in fresh coastal or river air with sunrise vistas over ${destination}.` },
        { name: `${destination} Hilltop Observatory & Cable Car Ride`, loc: `Panorama Peak, ${destination}`, desc: `Ride up for panoramic morning views across the rooftops of ${destination}.` }
      ];

      const afternoonActivities = [
        { name: `${destination} National Museum & Art Gallery Tour`, loc: `Cultural District, ${destination}`, desc: `Immerse in national art collections, historical artifacts, and interactive exhibits.` },
        { name: `${destination} Artisan Quarter & Crafts Shopping Walk`, loc: `Craft District, ${destination}`, desc: `Browse handmade leather goods, ceramics, textiles, and authentic souvenirs.` },
        { name: `${destination} Regional Food Safari & Beverage Tasting`, loc: `Gastronomy Quarter, ${destination}`, desc: `Taste authentic local lunch specialties paired with regional craft beverages.` },
        { name: `${destination} Historic Canal & Harbor Boat Cruise`, loc: `Central Harbor, ${destination}`, desc: `Relax on a guided boat tour taking in waterfront architecture and stone bridges.` },
        { name: `${destination} Modern Design Hub & Digital Art Gallery`, loc: `Design Hub, ${destination}`, desc: `Discover modern art installations, photography exhibits, and creative pop-ups.` },
        { name: `${destination} Secret Courtyards & Antique Alleys Walk`, loc: `Historic West End, ${destination}`, desc: `Uncover hidden cafes, antique shops, and picturesque quiet alleyways.` },
        { name: `${destination} Hands-On Local Culinary Cooking Masterclass`, loc: `Culinary Studio, ${destination}`, desc: `Learn to prepare traditional dishes hands-on with an expert local chef.` }
      ];

      const eveningActivities = [
        { name: `${destination} Sunset Skydeck Viewpoint & Fine Dining`, loc: `Skyline Lookout, ${destination}`, desc: `Watch the golden hour over ${destination} before enjoying a multi-course local dinner.` },
        { name: `${destination} Vibrant Lantern Night Market & Street Food`, loc: `Night Plaza, ${destination}`, desc: `Experience bustling evening food stalls, glowing lanterns, and lively night culture.` },
        { name: `${destination} Pier Promenade Walk & Waterfront Dining`, loc: `Marina Harbor, ${destination}`, desc: `Dine with evening sea breezes and illuminated boat reflections along the water.` },
        { name: `${destination} Cultural Folk Music & Dance Performance`, loc: `National Theatre, ${destination}`, desc: `Enjoy a captive evening performance showcasing local folklore, music, and dance.` },
        { name: `${destination} Rooftop Lounge Cocktails & Cityscape View`, loc: `Downtown, ${destination}`, desc: `Savor craft cocktails and tapas while taking in the illuminated cityscape.` },
        { name: `${destination} Gas-Lit Old Town Stroll & Heritage Tavern`, loc: `Heritage Square, ${destination}`, desc: `Wander gas-lit cobblestone streets and enjoy local hospitality in an authentic tavern.` },
        { name: `${destination} Farewell Feast & Live Acoustic Evening`, loc: `Grand Plaza, ${destination}`, desc: `Celebrate the final night of your trip with regional wines, live music, and dessert.` }
      ];

      const morningAct = morningActivities[(d - 1) % morningActivities.length];
      const afternoonAct = afternoonActivities[(d - 1) % afternoonActivities.length];
      const eveningAct = eveningActivities[(d - 1) % eveningActivities.length];

      dayData = {
        theme: `Day ${d}: ${themeObj.theme}`,
        description: themeObj.desc,
        items: [
          {
            timeBlock: schedule.mTime,
            activityName: morningAct.name,
            locationName: morningAct.loc,
            estimatedCost: mCost,
            estimatedDuration: schedule.mDur,
            description: morningAct.desc,
            bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' ' + morningAct.name)}`
          },
          {
            timeBlock: schedule.aTime,
            activityName: afternoonAct.name,
            locationName: afternoonAct.loc,
            estimatedCost: aCost,
            estimatedDuration: schedule.aDur,
            description: afternoonAct.desc,
            bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' ' + afternoonAct.name)}`
          },
          {
            timeBlock: schedule.eTime,
            activityName: eveningAct.name,
            locationName: eveningAct.loc,
            estimatedCost: eCost,
            estimatedDuration: schedule.eDur,
            description: eveningAct.desc,
            bookingLinkPlaceholder: `https://www.google.com/search?q=${encodeURIComponent(destination + ' ' + eveningAct.name)}`
          }
        ]
      };
    }

    itinerary.push({
      dayNumber: d,
      theme: dayData.theme,
      description: dayData.description,
      items: dayData.items
    });
  }

  return {
    tripName: `${days}-Day ${destination} ${budgetRange || 'Travel'} Plan`,
    destination,
    departureLocation,
    startDate,
    numberOfTravellers: numTravelers,
    currencyPreference: currency,
    durationDays: days,
    budgetSummary: `${budgetRange || 'Mid-range'} travel allocation for ${numTravelers} traveler(s) in ${destination}.`,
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
        activityName: `Guided Heritage Walking Tour in ${destination}`,
        locationName: `Old Quarter, ${destination}`,
        description: `Explore hidden courtyards, historical stories, and local architecture with an expert local guide.`,
        estimatedCost: Math.round(baseCostPerDay * 0.25)
      },
      {
        id: "alt-2",
        itemType: "Restaurant",
        activityName: `Authentic Local Tasting Menu in ${destination}`,
        locationName: `Central Square, ${destination}`,
        description: `Savor multi-course dishes pairing regional ingredients with local wines or teas.`,
        estimatedCost: Math.round(baseCostPerDay * 0.4)
      },
      {
        id: "alt-3",
        itemType: "Activity",
        activityName: `Sunset Boat Cruise & Scenic Waterfront Tour`,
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
  if (raw.includes("401") || raw.includes("API_KEY") || raw.includes("INVALID_ARGUMENT") || raw.includes("API key")) {
    return "Invalid or unconfigured Gemini API key. Please verify your GEMINI_API_KEY environment variable.";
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
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          ...params
        });
        return response;
      } catch (err: any) {
        lastErr = err;
        const msg = (err?.message || String(err)).toUpperCase();
        const isTransient =
          msg.includes("503") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("HIGH DEMAND") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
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

// Helper to enforce strict 15-second timeout for serverless environment compatibility
async function generateContentWithTimeout(params: any, timeoutMs = 15000) {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Gemini API request timed out (15s limit).")), timeoutMs);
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
- Number of Travelers: ${numberOfTravellers || 1} traveler(s)
- Traveler Group Type: ${travelers || 'Not specified'}
- Budget Level: ${budgetRange || 'Mid-range'}
- Preferred Currency: ${preferredCurrency}
- Interests & Vibe: ${Array.isArray(interests) ? interests.join(', ') : (interests || 'General sightseeing')}
- Accessibility / Constraints: ${constraints || 'None'}
- Special Requests: ${specialRequests || 'None'}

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
    }, 15000);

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

Example:
• Hello - Namaste
• Thank You - Dhanyavaad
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
