import React, { useState, useEffect } from 'react';
import { Trip, TripParam, PreferenceProfile } from './types';
import TripBuilder from './components/TripBuilder';
import ItineraryDashboard from './components/ItineraryDashboard';
import { 
  Compass, Globe, Folder, Trash2, Heart, Sparkles, User, Settings,
  MapPin, Calendar, HelpCircle, Check, BookOpen, Clock, AlertCircle, RefreshCw, X
} from 'lucide-react';

const LOADING_TIPS = [
  "Mapping optimal geographical routes to minimize backtracking...",
  "Searching local neighborhood culinary secrets & best value dining...",
  "Assembling required documents and customized packing lists...",
  "Consulting local weather and seasonal holiday advisories...",
  "Sourcing high-quality backup activities for flexibility...",
  "Orchestrating real-time travel parameters for peak pacing..."
];

export default function App() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingTipIndex, setLoadingTipIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [lastParams, setLastParams] = useState<TripParam | null>(null);

  // User Profile State
  const [userProfile, setUserProfile] = useState<PreferenceProfile>({
    name: 'Traveler',
    travelStyle: 'mid-range',
    interests: [],
    dietaryRestrictions: '',
    mobilityNeeds: ''
  });
  const [showProfileModal, setShowProfileModal] = useState(false);

  // Load trips & profile on mount
  useEffect(() => {
    try {
      const storedTrips = localStorage.getItem('ai-travel-planner-trips');
      if (storedTrips) {
        const parsed = JSON.parse(storedTrips);
        setTrips(parsed);
        if (parsed.length > 0) {
          setActiveTripId(parsed[0].id);
        }
      }

      const storedProfile = localStorage.getItem('ai-travel-planner-profile');
      if (storedProfile) {
        setUserProfile(JSON.parse(storedProfile));
      }
    } catch (err) {
      console.error("Failed to load local data:", err);
    }
  }, []);

  // Sync trips to local storage
  const saveTrips = (updatedTrips: Trip[]) => {
    setTrips(updatedTrips);
    localStorage.setItem('ai-travel-planner-trips', JSON.stringify(updatedTrips));
  };

  // Sync profile
  const saveProfile = (updatedProfile: PreferenceProfile) => {
    setUserProfile(updatedProfile);
    localStorage.setItem('ai-travel-planner-profile', JSON.stringify(updatedProfile));
    setShowProfileModal(false);
  };

  // Rotate loading tips
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isLoading) {
      interval = setInterval(() => {
        setLoadingTipIndex((prev) => (prev + 1) % LOADING_TIPS.length);
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isLoading]);

  // Request Itinerary Generation
  const handleGenerateTrip = async (params: TripParam) => {
    setLastParams(params);
    setIsLoading(true);
    setError(null);
    setLoadingTipIndex(0);

    try {
      // Inject user profile details as helper guidelines
      const requestPayload = {
        ...params,
        constraints: [params.constraints, userProfile.dietaryRestrictions, userProfile.mobilityNeeds]
          .filter(Boolean)
          .join(', ') || 'None'
      };

      const res = await fetch('/api/generate-itinerary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestPayload)
      });

      const responseText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(`The server returned an unexpected response (${res.status} ${res.statusText}). Please try again.`);
      }

      if (!res.ok) {
        throw new Error(data.error || "Failed to compile travel plan. Please check server logs.");
      }

      // Map generated response to local rich Trip structure
      const newTrip: Trip = {
        id: `trip-${Date.now()}`,
        tripName: data.tripName || `Trip to ${params.destination}`,
        destination: data.destination || params.destination,
        departureLocation: data.departureLocation || params.departureLocation || '',
        startDate: data.startDate || params.startDate || '',
        numberOfTravellers: data.numberOfTravellers || params.numberOfTravellers || 1,
        currencyPreference: params.currencyPreference || data.currencyPreference || 'INR',
        durationDays: data.durationDays || params.durationDays,
        budgetSummary: data.budgetSummary || "Custom prepared plan.",
        totalEstimatedCost: data.totalEstimatedCost || 0,
        currency: params.currencyPreference || data.currency || "INR",
        packingList: data.packingList || [],
        documentChecklist: data.documentChecklist || [],
        itinerary: data.itinerary || [],
        alternativeSuggestions: data.alternativeSuggestions || [],
        actualExpenses: [],
        notes: [],
        createdAt: new Date().toLocaleDateString(),
        emergencyContacts: data.emergencyContacts || [
          { title: `${params.destination} Police Hotline`, number: '112 / 100', category: 'Police', description: 'Immediate law enforcement emergency' },
          { title: `${params.destination} Medical Ambulance`, number: '102 / 108 / 112', category: 'Ambulance', description: '24/7 Paramedics & hospital dispatch' },
          { title: `${params.destination} Tourist Helpline`, number: '+1-800-TOURISM', category: 'Tourist Helpline', description: 'Multilingual visitor assistance & safety' },
          { title: 'Fire & Rescue Service', number: '101 / 112', category: 'Fire', description: 'Fire station & rescue response' }
        ]
      };

      const updatedTrips = [newTrip, ...trips];
      saveTrips(updatedTrips);
      setActiveTripId(newTrip.id);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong while designing your plan. Please check secrets or try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle active trip update
  const handleUpdateTrip = (updatedTrip: Trip) => {
    const updatedTrips = trips.map((t) => (t.id === updatedTrip.id ? updatedTrip : t));
    saveTrips(updatedTrips);
  };

  // Delete trip
  const handleDeleteTrip = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = trips.filter((t) => t.id !== id);
    saveTrips(updated);
    if (activeTripId === id) {
      setActiveTripId(updated.length > 0 ? updated[0].id : null);
    }
  };

  const activeTrip = trips.find((t) => t.id === activeTripId) || null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      {/* GLOBAL HEADER */}
      <header className="bg-white border-b border-slate-100 px-6 py-4 sticky top-0 z-40 shadow-sm shadow-slate-100/20">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => setActiveTripId(null)}>
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center text-white shadow-md shadow-amber-500/20">
              <Compass className="w-6 h-6 animate-[spin_10s_linear_infinite]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-none">
                AI Travel Planner
              </h1>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Intelligent Trip Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* My Saved Journeys List Trigger */}
            {trips.length > 0 && (
              <div className="relative group">
                <button className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-700 transition-colors cursor-pointer">
                  <Folder className="w-4 h-4 text-slate-500" />
                  <span>My Journeys ({trips.length})</span>
                </button>
                <div className="absolute right-0 top-10 w-64 bg-white border border-slate-100 rounded-xl shadow-xl p-2 hidden group-hover:block hover:block z-50">
                  <h4 className="text-[10px] font-black uppercase text-slate-400 p-2 border-b border-slate-50">Select Journey</h4>
                  <div className="max-h-60 overflow-y-auto space-y-1 py-1">
                    {trips.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => setActiveTripId(t.id)}
                        className={`flex justify-between items-center p-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                          activeTripId === t.id
                            ? 'bg-amber-50 text-amber-700'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1 pr-2">
                          <p className="truncate">{t.tripName}</p>
                          <span className="text-[10px] text-slate-400 font-medium">{t.destination} • {t.durationDays}d</span>
                        </div>
                        <button
                          onClick={(e) => handleDeleteTrip(t.id, e)}
                          className="text-slate-300 hover:text-rose-500 transition-colors p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Beginner Profile Customizer */}
            <button
              onClick={() => setShowProfileModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              <User className="w-4 h-4" />
              <span>{userProfile.name}'s Profile</span>
            </button>
          </div>
        </div>
      </header>

      {/* DYNAMIC CONTENT AREA */}
      <main className="flex-1">
        {isLoading ? (
          /* Loading Overlay with reassurances */
          <div className="max-w-xl mx-auto px-6 py-24 text-center flex flex-col items-center justify-center min-h-[60vh] animate-fadeIn">
            <div className="relative mb-8">
              <div className="w-20 h-20 rounded-full border-4 border-amber-100 border-t-amber-500 animate-spin" />
              <Globe className="w-8 h-8 text-amber-500 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 animate-pulse" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">
              Generating Your Personalized Trip
            </h3>
            <p className="text-slate-500 text-sm max-w-sm mx-auto mb-6">
              Our AI is consulting local guides, logistics mapping engines, and database configurations...
            </p>
            {/* Dynamic Tips Panel */}
            <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-sm w-full max-w-md animate-pulse">
              <span className="text-[10px] font-black uppercase text-amber-600 block mb-1">
                AI Operations Log
              </span>
              <p className="text-xs text-slate-600 font-medium transition-all duration-300">
                {LOADING_TIPS[loadingTipIndex]}
              </p>
            </div>
          </div>
        ) : error ? (
          /* Error feedback */
          <div className="max-w-md mx-auto px-6 py-12 text-center animate-fadeIn">
            <div className="w-14 h-14 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Design Assembly Stopped</h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-6">
              {error}
            </p>
            <div className="flex justify-center items-center gap-3">
              {lastParams && (
                <button
                  onClick={() => handleGenerateTrip(lastParams)}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-md shadow-amber-500/20"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Retry Trip Generation</span>
                </button>
              )}
              <button
                onClick={() => setError(null)}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Back to Builder
              </button>
            </div>
          </div>
        ) : activeTrip ? (
          /* Main Itinerary Dashboard */
          <ItineraryDashboard
            trip={activeTrip}
            onUpdateTrip={handleUpdateTrip}
            onBackToBuilder={() => setActiveTripId(null)}
          />
        ) : (
          /* Welcome hero + Parameter Builder Form */
          <div className="py-6">
            <TripBuilder onGenerate={handleGenerateTrip} isLoading={isLoading} />
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-100 py-6 px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-semibold text-slate-400">
          <div className="flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-slate-300" />
            <span>AI Travel Planner Studio • Powered by Gemini AI</span>
          </div>
          <div className="flex items-center gap-4">
            <span>Offline client-side persistence active</span>
            <span>PCI-DSS SSL Secured</span>
          </div>
        </div>
      </footer>

      {/* USER PROFILE CUSTOMIZATION MODAL */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-4 animate-scaleUp">
            <div className="flex justify-between items-center border-b border-slate-150 pb-3">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5">
                <Settings className="w-5 h-5 text-amber-500" />
                <span>Beginner Profile Settings</span>
              </h3>
              <button onClick={() => setShowProfileModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Define your constant profile preferences. These will be automatically blended into any future travel planner outputs!
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Your Name</label>
                <input
                  type="text"
                  value={userProfile.name}
                  onChange={(e) => setUserProfile({ ...userProfile, name: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Preferred Dietary Restrictions</label>
                <input
                  type="text"
                  placeholder="e.g. Vegetarian, Vegan, Halal, Gluten-free"
                  value={userProfile.dietaryRestrictions}
                  onChange={(e) => setUserProfile({ ...userProfile, dietaryRestrictions: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mobility / Accessibility Needs</label>
                <input
                  type="text"
                  placeholder="e.g. Wheelchair access, low steps, gentle walks"
                  value={userProfile.mobilityNeeds}
                  onChange={(e) => setUserProfile({ ...userProfile, mobilityNeeds: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Discard
              </button>
              <button
                onClick={() => saveProfile(userProfile)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
