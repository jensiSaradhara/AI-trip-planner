import React, { useState, useEffect, useRef } from 'react';
import { Trip, DayPlan, ItineraryItem, AlternativeSuggestion, Expense } from '../types';
import { 
  Calendar, MapPin, DollarSign, Clock, CheckCircle2, ArrowLeft, RefreshCw, 
  Trash2, Plus, Edit2, Share2, Printer, MessageSquare, Compass, Check, X, Info,
  AlertTriangle, CreditCard, ChevronRight, Send, HelpCircle, Phone, ShieldAlert, Copy, Users, User
} from 'lucide-react';
import MapPlaceholder from './MapPlaceholder';

interface ItineraryDashboardProps {
  trip: Trip;
  onUpdateTrip: (updatedTrip: Trip) => void;
  onBackToBuilder: () => void;
}

const CATEGORY_ICONS: Record<string, string> = {
  Accommodation: '🏨',
  Food: '🍽️',
  Transportation: '🚇',
  Activity: '🎟️',
  Other: '💼'
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  AUD: 'A$',
  CAD: 'C$',
  SGD: 'S$',
  AED: 'AED '
};

export default function ItineraryDashboard({ trip, onUpdateTrip, onBackToBuilder }: ItineraryDashboardProps) {
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [activeRightTab, setActiveRightTab] = useState<'map' | 'budget' | 'checklists' | 'assistant'>('map');
  
  // Inline editing state
  const [editingItemIndex, setEditingItemIndex] = useState<{ dayIndex: number; itemIndex: number } | null>(null);
  const [editForm, setEditForm] = useState<Partial<ItineraryItem>>({});

  // Swap suggest state
  const [swappingItemIndex, setSwappingItemIndex] = useState<{ dayIndex: number; itemIndex: number } | null>(null);

  // New activity form state
  const [showAddForm, setShowAddForm] = useState<number | null>(null); // dayNumber or null
  const [newActivityForm, setNewActivityForm] = useState<Partial<ItineraryItem>>({
    timeBlock: 'Morning',
    activityName: '',
    locationName: '',
    estimatedCost: 0,
    estimatedDuration: '1.5 hours',
    description: ''
  });

  // Expense form state
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Food');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expensePaidBy, setExpensePaidBy] = useState('You');
  const [isSplit, setIsSplit] = useState(false);
  const [splitCount, setSplitCount] = useState(trip.numberOfTravellers || 2);

  // Checklist state management (local & synced to trip)
  const [newPackingItem, setNewPackingItem] = useState('');
  const [newDocItem, setNewDocItem] = useState('');

  // Emergency contact copy state
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);

  // Live Assistant State - default message requested: "Want to Know Local Language Basics ?"
  const [assistantMessages, setAssistantMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([
    { role: 'assistant', content: `Want to Know Local Language Basics ? I can teach you key phrases, greetings, numbers, and local etiquette for ${trip.destination}!` }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const currencySym = CURRENCY_SYMBOLS[trip.currency || trip.currencyPreference || 'INR'] || (trip.currency || '₹');

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [assistantMessages]);

  const activeDayPlan = trip.itinerary[activeDayIndex] || trip.itinerary[0];

  // Helper to sync changes to parent
  const syncTrip = (updated: Trip) => {
    onUpdateTrip(updated);
  };

  // Activity Inline Editing
  const handleStartEdit = (dayIndex: number, itemIndex: number, item: ItineraryItem) => {
    setEditingItemIndex({ dayIndex, itemIndex });
    setEditForm({ ...item });
  };

  const handleSaveEdit = (dayIndex: number, itemIndex: number) => {
    const updatedItinerary = [...trip.itinerary];
    updatedItinerary[dayIndex].items[itemIndex] = {
      ...updatedItinerary[dayIndex].items[itemIndex],
      ...editForm
    } as ItineraryItem;

    // Re-estimate total budget
    const totalEst = updatedItinerary.reduce((total, d) => {
      return total + d.items.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);
    }, 0);

    syncTrip({
      ...trip,
      itinerary: updatedItinerary,
      totalEstimatedCost: totalEst
    });
    setEditingItemIndex(null);
  };

  // Activity Swapping with AI Alternatives
  const handleOpenSwap = (dayIndex: number, itemIndex: number) => {
    setSwappingItemIndex({ dayIndex, itemIndex });
  };

  const handleExecuteSwap = (alternative: AlternativeSuggestion) => {
    if (!swappingItemIndex) return;
    const { dayIndex, itemIndex } = swappingItemIndex;

    const updatedItinerary = [...trip.itinerary];
    
    // Create new itinerary item from alternative
    const swappedItem: ItineraryItem = {
      timeBlock: updatedItinerary[dayIndex].items[itemIndex].timeBlock,
      activityName: alternative.activityName,
      locationName: alternative.locationName,
      estimatedCost: alternative.estimatedCost,
      estimatedDuration: '2 hours',
      description: alternative.description,
      bookingLinkPlaceholder: 'Booked via travel recommendations'
    };

    // Swap alternative item back to alternative pool to prevent loss
    const replacedItem = updatedItinerary[dayIndex].items[itemIndex];
    const updatedAlternatives = trip.alternativeSuggestions.map(alt => {
      if (alt.id === alternative.id) {
        return {
          id: alt.id,
          itemType: 'Activity',
          activityName: replacedItem.activityName,
          locationName: replacedItem.locationName,
          description: replacedItem.description,
          estimatedCost: replacedItem.estimatedCost
        };
      }
      return alt;
    });

    updatedItinerary[dayIndex].items[itemIndex] = swappedItem;

    // Recalculate total estimated cost
    const totalEst = updatedItinerary.reduce((total, d) => {
      return total + d.items.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);
    }, 0);

    syncTrip({
      ...trip,
      itinerary: updatedItinerary,
      alternativeSuggestions: updatedAlternatives,
      totalEstimatedCost: totalEst
    });

    setSwappingItemIndex(null);
  };

  // Delete Activity
  const handleDeleteItem = (dayIndex: number, itemIndex: number) => {
    const updatedItinerary = [...trip.itinerary];
    updatedItinerary[dayIndex].items.splice(itemIndex, 1);

    const totalEst = updatedItinerary.reduce((total, d) => {
      return total + d.items.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);
    }, 0);

    syncTrip({
      ...trip,
      itinerary: updatedItinerary,
      totalEstimatedCost: totalEst
    });
  };

  // Add Custom Activity
  const handleAddActivity = (dayIndex: number) => {
    if (!newActivityForm.activityName || !newActivityForm.locationName) return;

    const updatedItinerary = [...trip.itinerary];
    updatedItinerary[dayIndex].items.push({
      timeBlock: newActivityForm.timeBlock || 'Morning',
      activityName: newActivityForm.activityName,
      locationName: newActivityForm.locationName,
      estimatedCost: Number(newActivityForm.estimatedCost) || 0,
      estimatedDuration: newActivityForm.estimatedDuration || '2 hours',
      description: newActivityForm.description || '',
      bookingLinkPlaceholder: 'User Custom Activity'
    });

    const totalEst = updatedItinerary.reduce((total, d) => {
      return total + d.items.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);
    }, 0);

    syncTrip({
      ...trip,
      itinerary: updatedItinerary,
      totalEstimatedCost: totalEst
    });

    setShowAddForm(null);
    setNewActivityForm({
      timeBlock: 'Morning',
      activityName: '',
      locationName: '',
      estimatedCost: 0,
      estimatedDuration: '1.5 hours',
      description: ''
    });
  };

  // Add Actual Expense
  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseAmount || isNaN(Number(expenseAmount))) return;

    const newExpense: Expense = {
      id: `exp-${Date.now()}`,
      amount: Number(expenseAmount),
      category: expenseCategory,
      description: expenseDesc || 'General spend',
      date: new Date().toLocaleDateString(),
      paidBy: expensePaidBy.trim() || 'You',
      isSplit: isSplit,
      splitCount: isSplit ? Number(splitCount) || 2 : 1
    };

    syncTrip({
      ...trip,
      actualExpenses: [...trip.actualExpenses, newExpense]
    });

    setExpenseAmount('');
    setExpenseDesc('');
    setExpensePaidBy('You');
    setIsSplit(false);
  };

  const handleCopyNumber = (num: string) => {
    navigator.clipboard.writeText(num);
    setCopiedNumber(num);
    setTimeout(() => setCopiedNumber(null), 2000);
  };

  const handleDeleteExpense = (id: string) => {
    syncTrip({
      ...trip,
      actualExpenses: trip.actualExpenses.filter(e => e.id !== id)
    });
  };

  // Checklist Check/Uncheck toggle
  const handleTogglePacking = (item: string) => {
    const list = trip.packingList.includes(item)
      ? trip.packingList.filter(i => i !== item)
      : [...trip.packingList, item];
    
    // For visual representation, we can either strike-through locally or store finished packing list.
    // Let's toggle striking by tracking completed list inside trip object (reusing notes as temporary storage or editing packing items suffix)
    // Actually, let's keep the items but suffix them with "[Done]" or maintain a local set of checked items!
    // Storing checkmarks in local storage or a checked list is beautiful. Let's do a sub-field toggle.
    // To keep it simple and compliant with trip structure, let's prefix/suffix the string or maintain local states.
    // Better yet: we keep checked states in a local state synced to trip name to persist, or prefix with "✓ "
    const updatedList = trip.packingList.map(p => {
      if (p === item) {
        return p.startsWith('✓ ') ? p.replace('✓ ', '') : '✓ ' + p;
      }
      return p;
    });

    syncTrip({
      ...trip,
      packingList: updatedList
    });
  };

  const handleToggleDoc = (item: string) => {
    const updatedList = trip.documentChecklist.map(d => {
      if (d === item) {
        return d.startsWith('✓ ') ? d.replace('✓ ', '') : '✓ ' + d;
      }
      return d;
    });

    syncTrip({
      ...trip,
      documentChecklist: updatedList
    });
  };

  // Add Item to Checklists
  const handleAddPackingItem = () => {
    if (!newPackingItem.trim()) return;
    syncTrip({
      ...trip,
      packingList: [...trip.packingList, newPackingItem.trim()]
    });
    setNewPackingItem('');
  };

  const handleAddDocItem = () => {
    if (!newDocItem.trim()) return;
    syncTrip({
      ...trip,
      documentChecklist: [...trip.documentChecklist, newDocItem.trim()]
    });
    setNewDocItem('');
  };

  // AI Assistant Chat Submit
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userMsg = chatInput.trim();
    const updatedMsgs = [...assistantMessages, { role: 'user' as const, content: userMsg }];
    setAssistantMessages(updatedMsgs);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const res = await fetch('/api/chat-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMsgs,
          currentItineraryContext: {
            tripName: trip.tripName,
            destination: trip.destination,
            itinerary: trip.itinerary[activeDayIndex] || trip.itinerary[0]
          }
        })
      });

      const responseText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(responseText);
      } catch {
        data = { message: "I'm having a bit of trouble connecting to my travel server. Let me try again shortly!" };
      }

      if (res.ok && data.message) {
        setAssistantMessages([...updatedMsgs, { role: 'assistant', content: data.message }]);
      } else {
        setAssistantMessages([...updatedMsgs, { role: 'assistant', content: data.message || data.error || "I'm having a bit of trouble connecting to my travel server. Let me try again shortly!" }]);
      }
    } catch (err) {
      console.error(err);
      setAssistantMessages([...updatedMsgs, { role: 'assistant', content: "Oops, network issue. Please check your internet connectivity!" }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Print/PDF Handler
  const handlePrint = () => {
    window.print();
  };

  // Calculated stats for Budget
  const totalEstCost = trip.totalEstimatedCost;
  const totalActualSpend = trip.actualExpenses.reduce((sum, e) => sum + e.amount, 0);
  const budgetRatio = totalEstCost > 0 ? (totalActualSpend / totalEstCost) * 100 : 0;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-6">
      {/* Top Banner Navigation */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-5 border-b border-slate-100">
        <div>
          <button
            onClick={onBackToBuilder}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-amber-500 transition-colors uppercase tracking-wider mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Plan Another Trip</span>
          </button>
          <h2 className="text-2xl font-bold text-slate-900 leading-tight">
            {trip.tripName}
          </h2>
          <p className="text-xs font-medium text-slate-500 flex flex-wrap items-center gap-2 mt-1">
            <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-700 font-bold">{trip.destination}</span>
            {trip.departureLocation && (
              <>
                <span>•</span>
                <span>From: <strong className="text-slate-700">{trip.departureLocation}</strong></span>
              </>
            )}
            {trip.startDate && (
              <>
                <span>•</span>
                <span>Starts: <strong className="text-slate-700">{trip.startDate}</strong></span>
              </>
            )}
            <span>•</span>
            <span>{trip.durationDays} Days Plan ({trip.numberOfTravellers || 1} Travellers)</span>
            <span>•</span>
            <span className="text-amber-600 font-bold">Est: {currencySym}{trip.totalEstimatedCost?.toLocaleString() || 0} {trip.currency || trip.currencyPreference || 'INR'}</span>
          </p>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg hover:bg-slate-55 hover:border-slate-300 transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
            {[
              { id: 'map', label: 'Route Map', icon: <Compass className="w-3.5 h-3.5" /> },
              { id: 'budget', label: 'Expense Tracker', icon: <CreditCard className="w-3.5 h-3.5" /> },
              { id: 'checklists', label: 'Checklists', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
              { id: 'assistant', label: 'AI Travel Companion', icon: <MessageSquare className="w-3.5 h-3.5" /> }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveRightTab(tab.id as any)}
                className={`flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                  activeRightTab === tab.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.icon}
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Day Selector & Day Activities List */}
        <div className="lg:col-span-7 space-y-6">
          {/* Day selectors horizontal bar */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            {trip.itinerary.map((day, idx) => (
              <button
                key={day.dayNumber}
                onClick={() => {
                  setActiveDayIndex(idx);
                  // Ensure map is active if they switch days to visualize routes
                  if (activeRightTab !== 'assistant') {
                    setActiveRightTab('map');
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 border transition-all cursor-pointer ${
                  activeDayIndex === idx
                    ? 'bg-amber-500 border-amber-500 text-white shadow-md shadow-amber-500/25'
                    : 'bg-white border-slate-100 text-slate-600 hover:border-slate-300'
                }`}
              >
                Day {day.dayNumber}
              </button>
            ))}
          </div>

          {/* Current Day Metadata Box */}
          <div className="bg-amber-50/50 border border-amber-100 rounded-2xl p-5 relative overflow-hidden">
            <span className="text-[10px] font-black uppercase text-amber-700 tracking-widest block mb-1">
              Day {activeDayPlan.dayNumber} Theme
            </span>
            <h3 className="text-base font-bold text-slate-800 mb-1.5">
              {activeDayPlan.theme}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {activeDayPlan.description}
            </p>
          </div>

          {/* Activities List */}
          <div className="space-y-4">
            <div className="flex justify-between items-center px-1">
              <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <span>Planned Activities</span>
                <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {activeDayPlan.items.length} spots
                </span>
              </h4>
              <button
                onClick={() => setShowAddForm(activeDayPlan.dayNumber)}
                className="flex items-center gap-1 text-xs font-bold text-amber-600 hover:text-amber-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4.5 h-4.5" />
                <span>Add Spot</span>
              </button>
            </div>

            {/* Custom Activity Form */}
            {showAddForm === activeDayPlan.dayNumber && (
              <div className="bg-white border-2 border-dashed border-amber-300 rounded-xl p-4 space-y-3 animate-fadeIn">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <h5 className="text-xs font-bold text-slate-700 uppercase">New Custom Activity</h5>
                  <button onClick={() => setShowAddForm(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Activity Name</label>
                    <input
                      type="text"
                      value={newActivityForm.activityName}
                      onChange={(e) => setNewActivityForm({ ...newActivityForm, activityName: e.target.value })}
                      placeholder="e.g. Traditional Tea Ceremony"
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Location / Venue</label>
                    <input
                      type="text"
                      value={newActivityForm.locationName}
                      onChange={(e) => setNewActivityForm({ ...newActivityForm, locationName: e.target.value })}
                      placeholder="e.g. Gion district, Kyoto"
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Time Block</label>
                    <select
                      value={newActivityForm.timeBlock}
                      onChange={(e) => setNewActivityForm({ ...newActivityForm, timeBlock: e.target.value })}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                    >
                      <option value="Morning">Morning</option>
                      <option value="Afternoon">Afternoon</option>
                      <option value="Evening">Evening</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Cost ({currencySym})</label>
                      <input
                        type="number"
                        value={newActivityForm.estimatedCost}
                        onChange={(e) => setNewActivityForm({ ...newActivityForm, estimatedCost: Number(e.target.value) || 0 })}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Duration</label>
                      <input
                        type="text"
                        value={newActivityForm.estimatedDuration}
                        onChange={(e) => setNewActivityForm({ ...newActivityForm, estimatedDuration: e.target.value })}
                        placeholder="e.g. 2 hours"
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Tips & Description</label>
                    <textarea
                      value={newActivityForm.description}
                      onChange={(e) => setNewActivityForm({ ...newActivityForm, description: e.target.value })}
                      placeholder="What to wear, entry details, or local dining secrets..."
                      rows={2}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg text-slate-800"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => handleAddActivity(activeDayIndex)}
                    className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Insert Into Day Itinerary
                  </button>
                </div>
              </div>
            )}

            {/* List of active Day Itinerary Items */}
            <div className="space-y-4">
              {activeDayPlan.items.length === 0 ? (
                <div className="text-center py-10 bg-white border border-slate-100 rounded-2xl">
                  <p className="text-slate-400 text-xs font-medium">No planned items for this day yet.</p>
                  <button
                    onClick={() => setShowAddForm(activeDayPlan.dayNumber)}
                    className="text-amber-500 text-xs font-bold mt-2"
                  >
                    Add custom spot
                  </button>
                </div>
              ) : (
                activeDayPlan.items.map((item, itemIdx) => {
                  const isEditing = editingItemIndex?.dayIndex === activeDayIndex && editingItemIndex?.itemIndex === itemIdx;
                  return (
                    <div
                      key={itemIdx}
                      className="bg-white border border-slate-100 hover:border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row gap-4"
                    >
                      {/* Left: Time Block Badge & Number */}
                      <div className="md:w-32 shrink-0">
                        <span className="inline-block text-[10px] font-extrabold uppercase bg-slate-900 text-white px-2.5 py-1 rounded-full mb-2">
                          {item.timeBlock}
                        </span>
                        <div className="text-xs text-slate-400 font-mono flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{isEditing ? (
                            <input
                              type="text"
                              value={editForm.estimatedDuration}
                              onChange={(e) => setEditForm({ ...editForm, estimatedDuration: e.target.value })}
                              className="w-16 text-xs border rounded p-0.5"
                            />
                          ) : item.estimatedDuration}</span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono flex items-center gap-1.5 mt-1">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-600 font-bold">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editForm.estimatedCost}
                                onChange={(e) => setEditForm({ ...editForm, estimatedCost: Number(e.target.value) })}
                                className="w-16 text-xs border rounded p-0.5"
                              />
                            ) : `${currencySym}${item.estimatedCost?.toLocaleString() || 0}`}
                          </span>
                        </div>
                      </div>

                      {/* Center: Title & Description */}
                      <div className="flex-1 min-w-0">
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editForm.activityName}
                              onChange={(e) => setEditForm({ ...editForm, activityName: e.target.value })}
                              className="w-full text-sm font-bold border rounded p-1"
                            />
                            <input
                              type="text"
                              value={editForm.locationName}
                              onChange={(e) => setEditForm({ ...editForm, locationName: e.target.value })}
                              className="w-full text-xs text-slate-500 border rounded p-1"
                            />
                            <textarea
                              value={editForm.description}
                              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                              className="w-full text-xs text-slate-600 border rounded p-1"
                              rows={2}
                            />
                          </div>
                        ) : (
                          <>
                            <h4 className="font-bold text-slate-900 text-base">{item.activityName}</h4>
                            <p className="text-xs text-slate-400 font-medium flex items-center gap-1 mt-0.5 mb-2">
                              <MapPin className="w-3.5 h-3.5 text-rose-500" />
                              <span>{item.locationName}</span>
                            </p>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {item.description}
                            </p>
                          </>
                        )}
                      </div>

                      {/* Right: Quick Controls */}
                      <div className="flex md:flex-col justify-end items-center gap-1.5 border-t md:border-t-0 md:border-l border-slate-50 pt-3 md:pt-0 md:pl-4 shrink-0">
                        {isEditing ? (
                          <div className="flex md:flex-col gap-1 w-full">
                            <button
                              onClick={() => handleSaveEdit(activeDayIndex, itemIdx)}
                              className="flex items-center justify-center gap-1 px-2.5 py-1 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </button>
                            <button
                              onClick={() => setEditingItemIndex(null)}
                              className="flex items-center justify-center gap-1 px-2.5 py-1 bg-slate-200 hover:bg-slate-350 text-slate-700 text-xs font-bold rounded-lg cursor-pointer"
                            >
                              <span>Cancel</span>
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => handleStartEdit(activeDayIndex, itemIdx, item)}
                              className="p-1.5 hover:bg-slate-50 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                              title="Edit Activity"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenSwap(activeDayIndex, itemIdx)}
                              className="p-1.5 hover:bg-slate-50 rounded-lg text-slate-400 hover:text-amber-500 transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-bold"
                              title="Swap with AI Suggestion"
                            >
                              <RefreshCw className="w-4 h-4 text-amber-500" />
                              <span className="hidden md:inline">Swap</span>
                            </button>
                            <button
                              onClick={() => handleDeleteItem(activeDayIndex, itemIdx)}
                              className="p-1.5 hover:bg-slate-50 rounded-lg text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                              title="Delete Item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive Views Side Panel (Sticky on large viewports) */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-6">
          {/* Active Side Tab Content View */}
          {activeRightTab === 'map' && (
            <MapPlaceholder dayPlan={activeDayPlan} destination={trip.destination} />
          )}

          {activeRightTab === 'budget' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-lg p-5 space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-amber-500" />
                  <span>Real-Time Expense Tracker & Bill Splitter</span>
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Log actual spending, track who paid the bills, and split expenses among travellers seamlessly.
                </p>
              </div>

              {/* Progress and indicators */}
              <div className="bg-slate-50 rounded-xl p-4 space-y-3.5">
                <div className="flex justify-between items-center text-xs font-semibold">
                  <span className="text-slate-500">Spend Budget Status</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    budgetRatio > 100 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                  }`}>
                    {Math.round(budgetRatio)}% Spent
                  </span>
                </div>
                {/* Bar */}
                <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      budgetRatio > 100 ? 'bg-rose-500' : budgetRatio > 85 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(budgetRatio, 100)}%` }}
                  />
                </div>
                {/* Breakdown */}
                <div className="grid grid-cols-2 gap-4 pt-1.5 text-center">
                  <div className="border-r border-slate-200">
                    <span className="block text-[10px] uppercase font-black text-slate-400">Estimated Total</span>
                    <span className="text-base font-bold text-slate-700">{currencySym}{totalEstCost.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-black text-slate-400">Actual Spent</span>
                    <span className={`text-base font-bold ${totalActualSpend > totalEstCost ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {currencySym}{totalActualSpend.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Add Expense Form */}
              <form onSubmit={handleAddExpense} className="space-y-3 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider">Log Actual Spend</h4>
                
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dinner at Izakaya, Hotel bill"
                      value={expenseDesc}
                      onChange={(e) => setExpenseDesc(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                    />
                  </div>
                  <div>
                    <input
                      type="number"
                      required
                      min="1"
                      placeholder={`Cost (${currencySym})`}
                      value={expenseAmount}
                      onChange={(e) => setExpenseAmount(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none font-bold text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Category</label>
                    <select
                      value={expenseCategory}
                      onChange={(e) => setExpenseCategory(e.target.value)}
                      className="text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white font-semibold text-slate-700 w-full"
                    >
                      <option value="Food">🍽️ Food & Dining</option>
                      <option value="Accommodation">🏨 Accommodation</option>
                      <option value="Transportation">🚇 Transportation</option>
                      <option value="Activity">🎟️ Activity / Ticket</option>
                      <option value="Other">💼 Shopping / Other</option>
                    </select>
                  </div>

                  {/* Who paid the bills? */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 flex items-center gap-1">
                      <User className="w-3 h-3 text-amber-500" />
                      <span>Who Paid?</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. You, Emma, John"
                      value={expensePaidBy}
                      onChange={(e) => setExpensePaidBy(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                    />
                  </div>
                </div>

                {/* Split Bill Option */}
                <div className="p-3 bg-amber-50/60 border border-amber-200/60 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={isSplit}
                        onChange={(e) => setIsSplit(e.target.checked)}
                        className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
                      />
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-amber-600" />
                        Split Bill Option
                      </span>
                    </label>

                    {isSplit && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-[11px] font-semibold text-slate-500">Split between</span>
                        <input
                          type="number"
                          min="2"
                          max="50"
                          value={splitCount}
                          onChange={(e) => setSplitCount(Math.max(2, parseInt(e.target.value) || 2))}
                          className="w-12 text-xs font-bold px-2 py-1 border border-amber-300 bg-white rounded-md text-center"
                        />
                        <span className="text-[11px] font-semibold text-slate-500">people</span>
                      </div>
                    )}
                  </div>

                  {isSplit && Number(expenseAmount) > 0 && (
                    <div className="text-[11px] text-amber-900 font-semibold bg-amber-100/70 px-2.5 py-1.5 rounded-lg flex justify-between items-center">
                      <span>Per Person Share:</span>
                      <strong className="text-xs font-black text-amber-900">
                        {currencySym}{(Number(expenseAmount) / (Number(splitCount) || 1)).toFixed(2)} / person
                      </strong>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>Log Expense ({isSplit ? `Split ${splitCount} ways` : 'Full Expense'})</span>
                </button>
              </form>

              {/* Expenses History */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider">Expense History</h4>
                <div className="max-h-[200px] overflow-y-auto space-y-2 pr-1">
                  {trip.actualExpenses.length === 0 ? (
                    <p className="text-slate-400 text-xs py-4 text-center">No expenses logged yet. Add your first spending item above!</p>
                  ) : (
                    trip.actualExpenses.map((exp) => {
                      const isSplitExp = exp.isSplit;
                      const splitWays = exp.splitCount || 1;
                      const perPersonShare = isSplitExp ? (exp.amount / splitWays).toFixed(0) : null;

                      return (
                        <div key={exp.id} className="p-3 bg-slate-50 hover:bg-slate-55 rounded-xl border border-slate-100 space-y-1.5">
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-lg shrink-0">{CATEGORY_ICONS[exp.category] || '💼'}</span>
                              <div className="min-w-0">
                                <span className="font-bold text-slate-800 truncate block text-xs">{exp.description}</span>
                                <div className="flex items-center gap-2 text-[10px] text-slate-400 font-medium">
                                  <span>{exp.date}</span>
                                  <span>•</span>
                                  <span className="text-slate-600 font-semibold bg-slate-200/60 px-1.5 py-0.2 rounded">
                                    Paid by: {exp.paidBy || 'You'}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 ml-2">
                              <div className="text-right">
                                <span className="font-black text-slate-900 text-sm block">
                                  {currencySym}{exp.amount.toLocaleString()}
                                </span>
                                {isSplitExp && perPersonShare && (
                                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded block mt-0.5">
                                    {currencySym}{perPersonShare}/person ({splitWays}-way split)
                                  </span>
                                )}
                              </div>
                              <button
                                onClick={() => handleDeleteExpense(exp.id)}
                                className="text-slate-300 hover:text-rose-500 transition-colors p-1"
                                title="Delete expense"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {activeRightTab === 'checklists' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-lg p-5 space-y-6">
              {/* Packing list */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <span>🎒 Packing List Checklist</span>
                    <span className="bg-amber-50 text-amber-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {trip.packingList.filter(p => p.startsWith('✓ ')).length}/{trip.packingList.length} Done
                    </span>
                  </h3>
                </div>
                <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                  {trip.packingList.map((item, idx) => {
                    const isChecked = item.startsWith('✓ ');
                    const displayText = isChecked ? item.replace('✓ ', '') : item;
                    return (
                      <div
                        key={idx}
                        onClick={() => handleTogglePacking(item)}
                        className={`flex items-center gap-2 px-3 py-2 border rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-emerald-50/50 border-emerald-100 text-slate-400 line-through'
                            : 'bg-white border-slate-100 text-slate-700 hover:border-slate-200'
                        }`}
                      >
                        <div className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 ${
                          isChecked ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'
                        }`}>
                          {isChecked && <Check className="w-3 h-3 stroke-[3px]" />}
                        </div>
                        <span className="truncate">{displayText}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    placeholder="Add custom item..."
                    value={newPackingItem}
                    onChange={(e) => setNewPackingItem(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddPackingItem()}
                    className="flex-1 text-xs px-3 py-2 border border-slate-200 rounded-lg"
                  />
                  <button
                    onClick={handleAddPackingItem}
                    className="p-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Document list */}
              <div className="pt-4 border-t border-slate-100">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <span>📄 Travel Document Checklist</span>
                    <span className="bg-emerald-50 text-emerald-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {trip.documentChecklist.filter(d => d.startsWith('✓ ')).length}/{trip.documentChecklist.length} Verified
                    </span>
                  </h3>
                </div>
                <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                  {trip.documentChecklist.map((item, idx) => {
                    const isChecked = item.startsWith('✓ ');
                    const displayText = isChecked ? item.replace('✓ ', '') : item;
                    return (
                      <div
                        key={idx}
                        onClick={() => handleToggleDoc(item)}
                        className={`flex items-center gap-2 px-3 py-2 border rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-emerald-50/50 border-emerald-100 text-slate-400 line-through'
                            : 'bg-white border-slate-100 text-slate-700 hover:border-slate-200'
                        }`}
                      >
                        <div className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 ${
                          isChecked ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'
                        }`}>
                          {isChecked && <Check className="w-3 h-3 stroke-[3px]" />}
                        </div>
                        <span className="truncate">{displayText}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    placeholder="Add document detail..."
                    value={newDocItem}
                    onChange={(e) => setNewDocItem(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddDocItem()}
                    className="flex-1 text-xs px-3 py-2 border border-slate-200 rounded-lg"
                  />
                  <button
                    onClick={handleAddDocItem}
                    className="p-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeRightTab === 'assistant' && (
            <div className="space-y-4">
              {/* AI Travel Buddy Chatbox */}
              <div className="bg-slate-900 rounded-2xl shadow-xl flex flex-col h-[400px] text-white">
                {/* Header */}
                <div className="bg-slate-950 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                      AI Travel Companion
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded">
                    Trip Context Sync
                  </span>
                </div>

                {/* Messages viewport */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-none">
                  {assistantMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
                    >
                      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                        msg.role === 'user'
                          ? 'bg-amber-500 text-slate-950 font-semibold rounded-br-none'
                          : 'bg-slate-800 text-slate-100 rounded-bl-none'
                      }`}>
                        {msg.content}
                      </div>
                    </div>
                  ))}

                  {/* Quick Prompt Chip for Local Language */}
                  {assistantMessages.length <= 2 && (
                    <div className="pt-2 flex flex-wrap gap-1.5">
                      <button
                        onClick={() => {
                          setChatInput("Want to Know Local Language Basics ?");
                          const e = { preventDefault: () => {} } as React.FormEvent;
                          // Trigger sending
                          setTimeout(() => {
                            const customInput = "Want to Know Local Language Basics ?";
                            const updatedMsgs = [...assistantMessages, { role: 'user' as const, content: customInput }];
                            setAssistantMessages(updatedMsgs);
                            setIsChatLoading(true);
                            fetch('/api/chat-assistant', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                messages: updatedMsgs,
                                currentItineraryContext: {
                                  tripName: trip.tripName,
                                  destination: trip.destination,
                                  itinerary: trip.itinerary[activeDayIndex] || trip.itinerary[0]
                                }
                              })
                            })
                            .then(async res => {
                              const text = await res.text();
                              try {
                                return JSON.parse(text);
                              } catch {
                                return { message: "Here are some basic local phrases for " + trip.destination + ":\n• Hello - Hello\n• Thank You - Thank You\n• Help - Emergency Help" };
                              }
                            })
                            .then(data => {
                              if (data.message) {
                                setAssistantMessages([...updatedMsgs, { role: 'assistant', content: data.message }]);
                              }
                            })
                            .catch(() => {
                              setAssistantMessages([...updatedMsgs, { role: 'assistant', content: "Here are basic phrases for " + trip.destination + ":\n• Hello - Hello\n• Thank You - Thank You" }]);
                            })
                            .finally(() => setIsChatLoading(false));
                          }, 50);
                        }}
                        className="px-3 py-1.5 bg-amber-500/20 border border-amber-500/40 text-amber-300 rounded-full text-xs font-bold hover:bg-amber-500 hover:text-slate-950 transition-all cursor-pointer flex items-center gap-1"
                      >
                        <span>💬 Want to Know Local Language Basics ?</span>
                      </button>
                    </div>
                  )}

                  {isChatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-slate-800 text-slate-400 rounded-2xl rounded-bl-none px-3.5 py-2 text-xs flex items-center gap-1.5 font-semibold">
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" />
                          <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                          <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                        </div>
                        <span>Thinking...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat controller */}
                <form onSubmit={handleSendChatMessage} className="bg-slate-950 p-2.5 border-t border-slate-800 flex gap-2">
                  <input
                    type="text"
                    placeholder="Ask about local language, weather, packing..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-800 focus:border-amber-500 text-white text-xs px-3 py-2 rounded-lg focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isChatLoading}
                    className="p-2 bg-amber-500 text-slate-950 rounded-lg hover:bg-amber-400 transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>

              {/* Emergency Contacts of Destination Place below AI Travel Companion */}
              <div className="bg-white rounded-2xl border border-rose-100 shadow-md p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-rose-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-rose-500 text-white flex items-center justify-center font-bold">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900">
                        Emergency Contacts — {trip.destination}
                      </h3>
                      <p className="text-[10px] text-slate-500">
                        Local hotlines & safety numbers for peace of mind
                      </p>
                    </div>
                  </div>
                  <span className="text-[9px] font-extrabold uppercase text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                    24/7 Active
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {((trip.emergencyContacts && trip.emergencyContacts.length > 0)
                    ? trip.emergencyContacts
                    : [
                        { title: `${trip.destination} Police Hotline`, number: '112 / 100', category: 'Police', description: 'Immediate law enforcement response' },
                        { title: `Medical Ambulance`, number: '102 / 108 / 112', category: 'Ambulance', description: '24/7 Paramedic & hospital dispatch' },
                        { title: `Tourist Safety Helpline`, number: '+1-800-TOURISM', category: 'Tourist Helpline', description: 'Multilingual visitor safety & guidance' },
                        { title: `Fire & Rescue Service`, number: '101 / 112', category: 'Fire', description: 'Fire station & rescue response' }
                      ]
                  ).map((contact, i) => (
                    <div key={i} className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl hover:bg-rose-50/40 hover:border-rose-200 transition-all space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-800 truncate">{contact.title}</span>
                        <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 shrink-0">
                          {contact.category}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-1 text-rose-600 font-black text-xs">
                          <Phone className="w-3 h-3" />
                          <span>{contact.number}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <a
                            href={`tel:${contact.number.split('/')[0].trim()}`}
                            className="px-2 py-0.5 bg-rose-600 text-white text-[10px] font-bold rounded hover:bg-rose-700 transition-colors flex items-center gap-0.5"
                          >
                            <Phone className="w-2.5 h-2.5" />
                            <span>Call</span>
                          </a>
                          <button
                            onClick={() => handleCopyNumber(contact.number)}
                            className="p-1 text-slate-400 hover:text-slate-700 bg-white border border-slate-200 rounded"
                            title="Copy number"
                          >
                            {copiedNumber === contact.number ? <Check className="w-2.5 h-2.5 text-emerald-600" /> : <Copy className="w-2.5 h-2.5" />}
                          </button>
                        </div>
                      </div>
                      {contact.description && (
                        <p className="text-[9px] text-slate-400 truncate leading-tight">{contact.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Swap suggestion pool modal/list if clicking Swap */}
          {swappingItemIndex !== null && (
            <div className="bg-white rounded-2xl border border-amber-300 shadow-xl p-5 space-y-4 animate-slideUp">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <RefreshCw className="w-4.5 h-4.5 text-amber-500" />
                  <span>AI Alternate Suggestion Swap Pool</span>
                </h4>
                <button onClick={() => setSwappingItemIndex(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                You are swapping the item <span className="font-extrabold text-slate-800">
                  "{trip.itinerary[swappingItemIndex.dayIndex].items[swappingItemIndex.itemIndex].activityName}"
                </span>. Select one of the high-quality, geographically optimized alternatives to replace it immediately:
              </p>
              <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                {trip.alternativeSuggestions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No alternatives loaded for this destination.</p>
                ) : (
                  trip.alternativeSuggestions.map((alt) => (
                    <div
                      key={alt.id}
                      className="border border-slate-100 hover:border-amber-200 bg-slate-50/50 hover:bg-amber-50/20 p-3.5 rounded-xl transition-all space-y-2"
                    >
                      <div className="flex justify-between items-start">
                        <div className="min-w-0">
                          <span className="text-[9px] font-extrabold uppercase text-amber-600 tracking-wider">
                            {alt.itemType}
                          </span>
                          <h5 className="text-xs font-bold text-slate-800 truncate">{alt.activityName}</h5>
                          <p className="text-[10px] text-slate-400 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-rose-500" />
                            <span>{alt.locationName}</span>
                          </p>
                        </div>
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded shrink-0">
                          {currencySym}{alt.estimatedCost?.toLocaleString() || 0}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{alt.description}</p>
                      <div className="flex justify-end pt-1">
                        <button
                          onClick={() => handleExecuteSwap(alt)}
                          className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          Swap into Itinerary
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
