import React, { useState } from 'react';
import { MapPin, Calendar, Users, DollarSign, Compass, ArrowRight, Sparkles, Check, Heart, Shield, Info } from 'lucide-react';
import { TripParam } from '../types';

interface TripBuilderProps {
  onGenerate: (params: TripParam) => void;
  isLoading: boolean;
}

const POPULAR_PRESETS = [
  {
    destination: 'Tokyo & Kyoto, Japan',
    durationDays: 6,
    travelers: 'Couple',
    budgetRange: 'mid-range',
    interests: ['Food', 'Culture', 'Temples'],
    constraints: 'None',
    specialRequests: 'One day trip out of Tokyo to Mt. Fuji area',
    image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=400&q=80',
    tag: 'Cultural Wonders'
  },
  {
    destination: 'Amalfi Coast, Italy',
    durationDays: 7,
    travelers: 'Couple',
    budgetRange: 'luxury',
    interests: ['Scenic Romance', 'Food', 'Art'],
    constraints: 'Halal/Vegetarian options preferred',
    specialRequests: 'Include boat tour recommendations and scenic viewpoint spots',
    image: 'https://images.unsplash.com/photo-1533900298318-6b8da08a523e?auto=format&fit=crop&w=400&q=80',
    tag: 'Coastal Luxury'
  },
  {
    destination: 'Bali, Indonesia',
    durationDays: 5,
    travelers: 'Solo',
    budgetRange: 'budget',
    interests: ['Wellness', 'Adventure', 'Nature'],
    constraints: 'No heavy climbing',
    specialRequests: 'Affordable hostels, water temple visits, and scenic rice terraces',
    image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=400&q=80',
    tag: 'Tropical Serenity'
  },
  {
    destination: 'Interlaken, Switzerland',
    durationDays: 5,
    travelers: 'Family with Kids',
    budgetRange: 'mid-range',
    interests: ['Nature', 'Adventure', 'Scenic Romance'],
    constraints: 'Stroller accessible paths',
    specialRequests: 'Cable cars, gentle mountain hikes, and chocolate workshop',
    image: 'https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=400&q=80',
    tag: 'Alpine Adventure'
  }
];

const INTEREST_OPTIONS = [
  'Food & Dining',
  'Temples & Shrines',
  'Nature & Hiking',
  'Adventure & Sport',
  'Art & Museums',
  'Nightlife & Bars',
  'Shopping',
  'Wellness & Spa',
  'Beaches & Relaxation'
];

export default function TripBuilder({ onGenerate, isLoading }: TripBuilderProps) {
  const [destination, setDestination] = useState('');
  const [departureLocation, setDepartureLocation] = useState('');
  const [startDate, setStartDate] = useState(() => {
    const today = new Date();
    today.setDate(today.getDate() + 14);
    return today.toISOString().split('T')[0];
  });
  const [numberOfTravellers, setNumberOfTravellers] = useState(2);
  const [durationDays, setDurationDays] = useState(5);
  const [travelers, setTravelers] = useState('Couple');
  const [budgetRange, setBudgetRange] = useState('mid-range');
  const [currencyPreference, setCurrencyPreference] = useState('INR');
  const [interests, setInterests] = useState<string[]>([]);
  const [constraints, setConstraints] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  
  const [step, setStep] = useState(1);

  const toggleInterest = (interest: string) => {
    if (interests.includes(interest)) {
      setInterests(interests.filter(i => i !== interest));
    } else {
      setInterests([...interests, interest]);
    }
  };

  const handlePresetSelect = (preset: typeof POPULAR_PRESETS[0]) => {
    setDestination(preset.destination);
    setDurationDays(preset.durationDays);
    setTravelers(preset.travelers);
    setBudgetRange(preset.budgetRange);
    setInterests(preset.interests);
    setConstraints(preset.constraints);
    setSpecialRequests(preset.specialRequests);
    
    // Auto submit or go to final verification step
    setStep(3);
  };

  const handleNextStep = () => {
    if (step === 1 && !destination.trim()) {
      return; // Required field
    }
    setStep(step + 1);
  };

  const handlePrevStep = () => {
    setStep(step - 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) return;
    onGenerate({
      destination,
      departureLocation,
      startDate,
      numberOfTravellers: Number(numberOfTravellers) || 1,
      durationDays,
      travelers,
      budgetRange,
      currencyPreference,
      interests,
      constraints: constraints || 'None',
      specialRequests: specialRequests || 'None'
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-full text-xs font-semibold mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Generative AI Travel Consultant</span>
        </div>
        <h1 className="text-4xl font-bold text-slate-900 tracking-tight mb-2">
          Design Your Next Journey
        </h1>
        <p className="text-slate-600 max-w-xl mx-auto">
          Skip hours of research. Enter your preferences and let our AI compile a personalized, bookable day-by-day travel plan in seconds.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Form Panel */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-xl shadow-slate-100/50 p-6 md:p-8">
          <div className="flex items-center justify-between mb-6 border-b border-slate-50 pb-4">
            <span className="text-sm font-semibold text-slate-500 uppercase tracking-wider">
              Step {step} of 3
            </span>
            <div className="flex gap-1">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 w-8 rounded-full transition-colors duration-300 ${
                    s <= step ? 'bg-amber-500' : 'bg-slate-100'
                  }`}
                />
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {step === 1 && (
              <div className="space-y-5 animate-fadeIn">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Destination */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      Where would you like to go? *
                    </label>
                    <div className="relative">
                      <MapPin className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400" />
                      <input
                        type="text"
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        placeholder="e.g. Kyoto, Japan; Paris, France; Goa, India"
                        required
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-medium"
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5">
                      Tip: Enter a city, country, or region. AI handles local logistics.
                    </p>
                  </div>

                  {/* Departure Location */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      Departure Location / City
                    </label>
                    <div className="relative">
                      <Compass className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400" />
                      <input
                        type="text"
                        value={departureLocation}
                        onChange={(e) => setDepartureLocation(e.target.value)}
                        placeholder="e.g. New York, Mumbai, London"
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-medium text-sm"
                      />
                    </div>
                  </div>

                  {/* Starting Date */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      Starting Date
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400" />
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-medium text-sm"
                      />
                    </div>
                  </div>

                  {/* Duration Days */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      Duration (Days)
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400" />
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={durationDays}
                        onChange={(e) => setDurationDays(parseInt(e.target.value) || 1)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-medium"
                      />
                    </div>
                  </div>

                  {/* Number of Travellers */}
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      Number of Travellers
                    </label>
                    <div className="relative">
                      <Users className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400" />
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={numberOfTravellers}
                        onChange={(e) => setNumberOfTravellers(parseInt(e.target.value) || 1)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-medium"
                      />
                    </div>
                  </div>

                  {/* Traveler Type */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      Travel Group Type
                    </label>
                    <div className="relative">
                      <Users className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400" />
                      <select
                        value={travelers}
                        onChange={(e) => setTravelers(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-medium appearance-none"
                      >
                        <option value="Solo">Solo Traveler</option>
                        <option value="Couple">Couple</option>
                        <option value="Family with Kids">Family with Kids</option>
                        <option value="Group of Friends">Group of Friends</option>
                        <option value="Business Traveler">Business / Solo</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-50 flex justify-end">
                  <button
                    type="button"
                    onClick={handleNextStep}
                    disabled={!destination.trim()}
                    className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white font-semibold rounded-xl hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Next Preferences</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5 animate-fadeIn">
                {/* Currency Preference */}
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Currency Preference
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR)' },
                      { code: 'USD', symbol: '$', label: 'US Dollar (USD)' },
                      { code: 'EUR', symbol: '€', label: 'Euro (EUR)' },
                      { code: 'GBP', symbol: '£', label: 'British Pound (GBP)' },
                      { code: 'JPY', symbol: '¥', label: 'Japanese Yen (JPY)' },
                      { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (AUD)' },
                      { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar (CAD)' },
                      { code: 'AED', symbol: 'AED', label: 'UAE Dirham (AED)' },
                    ].map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setCurrencyPreference(c.code)}
                        className={`p-2.5 text-left border rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
                          currencyPreference === c.code
                            ? 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-500/20'
                            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-amber-500 text-white font-extrabold flex items-center justify-center text-xs shrink-0 shadow-xs">
                          {c.symbol}
                        </span>
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 text-xs block truncate">{c.code}</span>
                          <span className="text-[9px] text-slate-400 block truncate">{c.label}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    What is your approximate budget?
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { key: 'budget', label: 'Budget', desc: 'Hostels & Local Food', icon: '💰' },
                      { key: 'mid-range', label: 'Mid-Range', desc: 'Boutique & Cafes', icon: '💰💰' },
                      { key: 'luxury', label: 'Luxury', desc: 'Fine Hotels & Dining', icon: '💰💰💰' }
                    ].map((b) => (
                      <button
                        key={b.key}
                        type="button"
                        onClick={() => setBudgetRange(b.key)}
                        className={`p-3 text-left border rounded-xl transition-all cursor-pointer ${
                          budgetRange === b.key
                            ? 'border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/10'
                            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xl mb-1">{b.icon}</div>
                        <div className="font-semibold text-slate-800 text-sm">{b.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{b.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Select your key interests (multiple)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {INTEREST_OPTIONS.map((interest) => {
                      const isSelected = interests.includes(interest);
                      return (
                        <button
                          key={interest}
                          type="button"
                          onClick={() => toggleInterest(interest)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500 border-amber-500 text-white shadow-md shadow-amber-500/20'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {interest}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-50 flex justify-between">
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="px-5 py-3 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white font-semibold rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span>Final Options</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5 animate-fadeIn">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Special constraints (Dietary/Mobility/Accessibility)
                  </label>
                  <textarea
                    value={constraints}
                    onChange={(e) => setConstraints(e.target.value)}
                    placeholder="e.g. Vegetarian diet, wheelchair-accessible paths, elderly companion friendly"
                    rows={2}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-medium text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Is there anything else you want to include?
                  </label>
                  <textarea
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="e.g. Include a boat trip, visiting traditional tea ceremony, skip crowded tourist hotspots"
                    rows={3}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all font-medium text-sm"
                  />
                </div>

                {/* Summary Box */}
                <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Trip Summary Plan</h4>
                  <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs font-medium">
                    <div className="text-slate-500">Destination: <span className="text-slate-800 font-semibold">{destination}</span></div>
                    <div className="text-slate-500">Departing From: <span className="text-slate-800 font-semibold">{departureLocation || 'Not specified'}</span></div>
                    <div className="text-slate-500">Start Date: <span className="text-slate-800 font-semibold">{startDate || 'Not specified'}</span></div>
                    <div className="text-slate-500">Duration: <span className="text-slate-800 font-semibold">{durationDays} Days</span></div>
                    <div className="text-slate-500">Travellers: <span className="text-slate-800 font-semibold">{numberOfTravellers} ({travelers})</span></div>
                    <div className="text-slate-500">Currency: <span className="text-slate-800 font-semibold">{currencyPreference}</span></div>
                    <div className="text-slate-500">Budget: <span className="text-slate-800 font-semibold uppercase">{budgetRange}</span></div>
                    <div className="text-slate-500 col-span-2">Interests: <span className="text-slate-800 font-semibold">{interests.length > 0 ? interests.join(', ') : 'Sightseeing'}</span></div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-50 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="px-5 py-3 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex items-center gap-2 px-8 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold rounded-xl shadow-lg shadow-amber-500/25 transition-all duration-300 transform active:scale-95 disabled:opacity-50 disabled:cursor-wait"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Crafting Your Plan...</span>
                      </>
                    ) : (
                      <>
                        <Compass className="w-5 h-5 animate-pulse" />
                        <span>Generate Custom Plan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Sidebar / Presets Panel */}
        <div className="space-y-6">
          <div className="bg-slate-900 text-white rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl" />
            <h3 className="text-lg font-bold mb-2 flex items-center gap-1.5 text-amber-400">
              <Sparkles className="w-4 h-4" />
              <span>Perfect for Beginners</span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              Not sure where to start? Click any pre-packaged trip below to load immediate recommendations. Excellent starting points for first-time visits!
            </p>
            <div className="flex gap-2 items-center text-[10px] text-slate-400 border-t border-slate-800 pt-3">
              <Shield className="w-4.5 h-4.5 text-emerald-400" />
              <span>Full compliance & expert mapping</span>
            </div>
          </div>

          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider pl-1">
            Or Choose Inspiration
          </h3>

          <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
            {POPULAR_PRESETS.map((preset, index) => (
              <div
                key={index}
                onClick={() => handlePresetSelect(preset)}
                className="group relative flex gap-3 p-2 bg-white hover:bg-slate-50/50 border border-slate-100 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
              >
                <img
                  src={preset.image}
                  alt={preset.destination}
                  className="w-16 h-16 object-cover rounded-lg"
                />
                <div className="flex-1 min-w-0">
                  <span className="inline-block text-[9px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded mb-1">
                    {preset.tag}
                  </span>
                  <h4 className="text-sm font-bold text-slate-800 truncate group-hover:text-amber-600 transition-colors">
                    {preset.destination}
                  </h4>
                  <p className="text-[10px] text-slate-400">
                    {preset.durationDays} Days • {preset.travelers} • {preset.budgetRange}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
