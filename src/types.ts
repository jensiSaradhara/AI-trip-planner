export interface ItineraryItem {
  timeBlock: string;
  activityName: string;
  locationName: string;
  estimatedCost: number;
  estimatedDuration: string;
  description: string;
  bookingLinkPlaceholder?: string;
}

export interface DayPlan {
  dayNumber: number;
  theme: string;
  description: string;
  items: ItineraryItem[];
}

export interface AlternativeSuggestion {
  id: string;
  itemType: string;
  activityName: string;
  locationName: string;
  description: string;
  estimatedCost: number;
}

export interface Expense {
  id: string;
  amount: number;
  category: string;
  description: string;
  date: string;
  paidBy?: string;
  isSplit?: boolean;
  splitCount?: number;
}

export interface EmergencyContact {
  title: string;
  number: string;
  category: 'Police' | 'Ambulance' | 'Fire' | 'Tourist Helpline' | 'General' | 'Embassy';
  description?: string;
}

export interface Trip {
  id: string;
  tripName: string;
  destination: string;
  departureLocation?: string;
  startDate?: string;
  numberOfTravellers?: number;
  currencyPreference?: string;
  durationDays: number;
  budgetSummary: string;
  totalEstimatedCost: number;
  currency: string;
  packingList: string[];
  documentChecklist: string[];
  itinerary: DayPlan[];
  alternativeSuggestions: AlternativeSuggestion[];
  actualExpenses: Expense[];
  notes: string[];
  createdAt: string;
  emergencyContacts?: EmergencyContact[];
}

export interface TripParam {
  destination: string;
  departureLocation: string;
  startDate: string;
  numberOfTravellers: number;
  durationDays: number;
  travelers: string;
  budgetRange: string;
  currencyPreference: string;
  interests: string[];
  constraints: string;
  specialRequests: string;
}

export interface PreferenceProfile {
  name: string;
  travelStyle: string; // luxury, budget, backpacking, mid-range
  interests: string[]; // food, nature, history, nightlife, adventure, shopping, art, family
  dietaryRestrictions: string;
  mobilityNeeds: string;
}
