/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Compass, MapPin, Calendar, Wallet, Users, Info, Plus, Trash2, 
  CheckSquare, Square, Check, RefreshCw, ChevronLeft, ArrowRight, AlertTriangle, CloudRain, Shield, Camera, Utensils, ShoppingBag, Landmark, Activity,
  CloudSun, Thermometer, Wind, Droplets, Sun
} from 'lucide-react';
import { Trip, DayItinerary, BudgetBreakdown, PackingItem, LocalGuide, AlternativeActivity, TrackedExpense } from './types';
import ChatInterface from './components/ChatInterface';

// Visual theme constants corresponding directly to the requested Editorial Aesthetic
const BRAND_BG = "bg-[#F9F7F2]";
const BRAND_TEXT = "text-[#1A1A1A]";
const ACCENT_COLOR = "#D46A4B"; // terracotta accent color from the instructions

export default function App() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'itinerary' | 'budget' | 'packing' | 'guide' | 'weather'>('itinerary');
  const [isLoading, setIsLoading] = useState(true);

  // Expense tracker state
  const [newExpenseDesc, setNewExpenseDesc] = useState('');
  const [newExpenseAmount, setNewExpenseAmount] = useState('');
  const [newExpenseCategory, setNewExpenseCategory] = useState<'Accommodation' | 'Food' | 'Activities' | 'Transportation' | 'Shopping' | 'Other'>('Food');

  // Custom packing item state
  const [newPackingName, setNewPackingName] = useState('');
  const [newPackingCategory, setNewPackingCategory] = useState<'Documents' | 'Clothing' | 'Toiletries' | 'Electronics' | 'Miscellaneous'>('Clothing');
  const [newPackingPriority, setNewPackingPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [packingSortBy, setPackingSortBy] = useState<'default' | 'alphabetical' | 'priority-desc' | 'priority-asc'>('default');

  // Weather state
  const [weatherData, setWeatherData] = useState<{
    current: {
      temp: number;
      weatherCode: number;
      windSpeed: number;
      precipitation: number;
    } | null;
    forecast: Array<{
      date: string;
      tempMax: number;
      tempMin: number;
      weatherCode: number;
      precipitationProb: number;
      windSpeedMax: number;
    }>;
  } | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [useFahrenheit, setUseFahrenheit] = useState(false);

  // Fetch all trips from database on load
  const loadTrips = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/trips');
      if (response.ok) {
        const data = await response.json();
        setTrips(data);
        if (data.length > 0 && !selectedTripId) {
          setSelectedTripId(data[data.length - 1].id);
        }
      }
    } catch (error) {
      console.error('Failed to load trips:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTrips();
  }, []);

  const activeTrip = trips.find(t => t.id === selectedTripId);

  // Helper to format temperature
  const formatTemp = (celsius: number) => {
    if (useFahrenheit) {
      return `${Math.round((celsius * 9) / 5 + 32)}°F`;
    }
    return `${Math.round(celsius)}°C`;
  };

  // Helper to map WMO weather codes to beautiful text descriptions, icons, and text colors
  const getWeatherCondition = (code: number) => {
    switch (code) {
      case 0:
        return { text: 'Clear Sky', icon: '☀️', color: 'text-amber-500' };
      case 1:
      case 2:
      case 3:
        return { text: 'Partly Cloudy', icon: '🌤️', color: 'text-blue-400' };
      case 45:
      case 48:
        return { text: 'Foggy', icon: '🌫️', color: 'text-slate-400' };
      case 51:
      case 53:
      case 55:
      case 56:
      case 57:
        return { text: 'Drizzle', icon: '🌧️', color: 'text-sky-400' };
      case 61:
      case 63:
      case 65:
      case 66:
      case 67:
        return { text: 'Rainy', icon: '🌧️', color: 'text-blue-500' };
      case 71:
      case 73:
      case 75:
      case 77:
        return { text: 'Snowy', icon: '❄️', color: 'text-sky-200' };
      case 80:
      case 81:
      case 82:
        return { text: 'Showers', icon: '🌦️', color: 'text-indigo-400' };
      case 85:
      case 86:
        return { text: 'Snow Showers', icon: '❄️', color: 'text-sky-300' };
      case 95:
      case 96:
      case 99:
        return { text: 'Thunderstorm', icon: '⛈️', color: 'text-purple-600' };
      default:
        return { text: 'Unknown', icon: '🌤️', color: 'text-slate-500' };
    }
  };

  // Fetch real-time weather details for the destination from Open-Meteo
  useEffect(() => {
    let active = true;
    const fetchWeather = async () => {
      if (!activeTrip?.destination) return;
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            activeTrip.destination
          )}&count=1&language=en&format=json`
        );
        if (!geoRes.ok) throw new Error('Geocoding request failed');
        const geoData = await geoRes.json();
        
        if (!geoData.results || geoData.results.length === 0) {
          throw new Error(`Could not find coordinates for ${activeTrip.destination}`);
        }
        
        const { latitude, longitude } = geoData.results[0];

        const weatherRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&current_weather=true&timezone=auto`
        );
        if (!weatherRes.ok) throw new Error('Weather forecast request failed');
        const weatherJson = await weatherRes.json();

        if (active) {
          const daily = weatherJson.daily;
          const current = weatherJson.current_weather;
          
          const forecastList = daily.time.map((dateStr: string, index: number) => ({
            date: dateStr,
            tempMax: daily.temperature_2m_max[index],
            tempMin: daily.temperature_2m_min[index],
            weatherCode: daily.weather_code[index],
            precipitationProb: daily.precipitation_probability_max[index] ?? 0,
            windSpeedMax: daily.wind_speed_10m_max[index] ?? 0,
          }));

          setWeatherData({
            current: current ? {
              temp: current.temperature,
              weatherCode: current.weathercode,
              windSpeed: current.windspeed,
              precipitation: daily.precipitation_probability_max[0] ?? 0,
            } : null,
            forecast: forecastList,
          });
        }
      } catch (err: any) {
        if (active) {
          console.error('Weather error:', err);
          setWeatherData(null);
          setWeatherError(err.message || 'Failed to fetch weather forecast');
        }
      } finally {
        if (active) {
          setWeatherLoading(false);
        }
      }
    };

    fetchWeather();
    return () => {
      active = false;
    };
  }, [activeTrip?.destination]);

  // Handle trip selection or adding new
  const handleTripCreated = (newTrip: Trip) => {
    setTrips(prev => {
      const exists = prev.some(t => t.id === newTrip.id);
      if (exists) {
        return prev.map(t => t.id === newTrip.id ? newTrip : t);
      }
      return [...prev, newTrip];
    });
    setSelectedTripId(newTrip.id);
    setActiveTab('itinerary');
  };

  // Delete trip with persistent feedback
  const handleDeleteTrip = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to archive or delete this itinerary?')) return;
    try {
      const response = await fetch(`/api/trips/${id}`, { method: 'DELETE' });
      if (response.ok) {
        setTrips(prev => prev.filter(t => t.id !== id));
        if (selectedTripId === id) {
          setSelectedTripId(null);
        }
      }
    } catch (error) {
      console.error('Failed to delete trip:', error);
    }
  };

  // Toggle checklist item
  const handleTogglePacking = async (itemId: string) => {
    if (!activeTrip || !activeTrip.packingList) return;
    
    const updatedList = activeTrip.packingList.map(item => 
      item.id === itemId ? { ...item, packed: !item.packed } : item
    );

    const updatedTrip = {
      ...activeTrip,
      packingList: updatedList
    };

    // Optimistically update UI
    setTrips(prev => prev.map(t => t.id === activeTrip.id ? updatedTrip : t));

    // Save to server
    try {
      await fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedTrip)
      });
    } catch (error) {
      console.error('Failed to save packing list change:', error);
    }
  };

  // Add custom packing item
  const handleAddPackingItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !newPackingName.trim()) return;

    const newItem: PackingItem = {
      id: `custom-${Date.now()}`,
      name: newPackingName.trim(),
      category: newPackingCategory,
      packed: false,
      priority: newPackingPriority,
      notes: 'Custom item added by traveler'
    };

    const updatedTrip = {
      ...activeTrip,
      packingList: [...(activeTrip.packingList || []), newItem]
    };

    setTrips(prev => prev.map(t => t.id === activeTrip.id ? updatedTrip : t));
    setNewPackingName('');

    try {
      await fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedTrip)
      });
    } catch (error) {
      console.error('Failed to add custom packing item:', error);
    }
  };

  // Add tracked expense in real-time
  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !newExpenseDesc.trim() || !newExpenseAmount) return;

    const parsedAmount = parseFloat(newExpenseAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return;

    const newExpense: TrackedExpense = {
      id: `exp-${Date.now()}`,
      category: newExpenseCategory,
      amount: parsedAmount,
      description: newExpenseDesc.trim(),
      date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    };

    const updatedTrip = {
      ...activeTrip,
      trackedExpenses: [...(activeTrip.trackedExpenses || []), newExpense]
    };

    // Optimistic state
    setTrips(prev => prev.map(t => t.id === activeTrip.id ? updatedTrip : t));
    setNewExpenseDesc('');
    setNewExpenseAmount('');

    try {
      await fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedTrip)
      });
    } catch (error) {
      console.error('Failed to add expense:', error);
    }
  };

  // Remove expense
  const handleRemoveExpense = async (expenseId: string) => {
    if (!activeTrip) return;

    const updatedTrip = {
      ...activeTrip,
      trackedExpenses: (activeTrip.trackedExpenses || []).filter(e => e.id !== expenseId)
    };

    setTrips(prev => prev.map(t => t.id === activeTrip.id ? updatedTrip : t));

    try {
      await fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedTrip)
      });
    } catch (error) {
      console.error('Failed to remove expense:', error);
    }
  };

  // Statistics for progress indicators
  const totalBudgeted = activeTrip?.budget?.totalEstimated || 0;
  const totalSpent = activeTrip?.trackedExpenses?.reduce((acc, curr) => acc + curr.amount, 0) || 0;
  const budgetUtilization = totalBudgeted > 0 ? (totalSpent / totalBudgeted) * 100 : 0;

  const totalPacked = activeTrip?.packingList?.filter(i => i.packed).length || 0;
  const totalItemsCount = activeTrip?.packingList?.length || 0;
  const packingPercentage = totalItemsCount > 0 ? Math.round((totalPacked / totalItemsCount) * 100) : 0;

  // Render Category Spent sums
  const getCategorySpend = (category: string) => {
    return activeTrip?.trackedExpenses
      ?.filter(e => e.category.toLowerCase() === category.toLowerCase())
      ?.reduce((sum, e) => sum + e.amount, 0) || 0;
  };

  return (
    <div className={`min-h-screen ${BRAND_BG} ${BRAND_TEXT} font-sans selection:bg-[#D46A4B]/20 flex flex-col`}>
      {/* HEADER SECTION */}
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between px-6 md:px-12 py-6 border-b border-[#1A1A1A]/10">
        <div className="flex flex-col mb-4 md:mb-0">
          <span className="text-[10px] uppercase tracking-[0.25em] font-bold opacity-60">Personal Travel Concierge</span>
          <h1 className="text-3xl font-serif italic tracking-tight flex items-center gap-1">
            Wanderlust <span className="text-[#D46A4B] not-italic font-sans text-xs uppercase tracking-wider font-bold ml-1.5 border border-[#D46A4B] px-1.5 py-0.5 rounded-sm">Studio</span>
          </h1>
        </div>
        
        {/* Dynamic Navigation Bar and Saved Trips listing */}
        <div className="flex flex-wrap items-center gap-4">
          {trips.length > 0 && (
            <div className="flex items-center gap-2 bg-white/40 border border-[#1A1A1A]/5 rounded-lg p-1 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider pl-2 text-slate-500">Trip Journal:</span>
              <select
                value={selectedTripId || ''}
                onChange={(e) => {
                  setSelectedTripId(e.target.value || null);
                  setActiveTab('itinerary');
                }}
                className="bg-transparent font-serif italic text-slate-800 pr-4 py-1.5 pl-1 focus:outline-none cursor-pointer"
              >
                {trips.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.destination} ({t.createdAt})
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedTripId ? (
            <button
              onClick={() => setSelectedTripId(null)}
              className="text-[10px] uppercase tracking-widest font-semibold bg-[#1A1A1A] text-white px-4 py-2.5 rounded-full hover:bg-slate-800 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Plan New Destination
            </button>
          ) : (
            <span className="text-xs italic text-slate-500">Formulating suggestions...</span>
          )}
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-12">
        <AnimatePresence mode="wait">
          {!selectedTripId ? (
            // QUESTIONNAIRE & CHAT COMPONENT
            <motion.div
              key="chat-setup"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              {/* Editorial Welcome Intro Card */}
              <div className="bg-white/60 p-8 md:p-12 rounded-3xl border border-[#1A1A1A]/5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-8 mb-6">
                <div className="max-w-xl space-y-4">
                  <span className="text-[10px] uppercase tracking-[0.3em] font-bold text-[#D46A4B]">Interactive AI Travel Planner</span>
                  <h2 className="text-4xl md:text-5xl font-serif leading-[1.1] tracking-tight">
                    Every journey is <br className="hidden md:inline" /><span className="italic font-serif">an authored story.</span>
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Set your custom timeline, companions, budget preference, climate choices, and style. Wanderlust AI will map exquisite local monuments, day-by-day routing, dining suggestions, local guidelines, and a real-time expense logger.
                  </p>
                </div>
                <div className="w-full md:w-auto flex flex-col gap-2 p-6 bg-[#EAE8E3]/50 rounded-2xl border border-[#1A1A1A]/5 text-xs text-slate-700 min-w-[240px]">
                  <span className="font-bold uppercase tracking-wider text-[10px] opacity-60">Currently Cached</span>
                  <div className="flex justify-between border-b border-slate-300 pb-1.5 pt-0.5">
                    <span>Planned Trips:</span>
                    <span className="font-mono font-bold">{trips.length}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-300 pb-1.5">
                    <span>Engine Status:</span>
                    <span className="text-emerald-700 font-bold font-mono">ACTIVE</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Active Model:</span>
                    <span className="font-mono text-[10px]">Gemini 3.5 Flash</span>
                  </div>
                </div>
              </div>

              {/* Render Primary Chat Form Interface */}
              <ChatInterface onTripCreated={handleTripCreated} />
            </motion.div>
          ) : (
            // THE COMPREHENSIVE COMPANION JOURNAL LAYOUT (EDITORIAL AESTHETIC)
            <motion.div
              key="trip-details"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* LEFT COLUMN: Travel Metadata and Quick Navigation Rail */}
              <div className="lg:col-span-3 space-y-6">
                {/* Visual Overview Badge */}
                <div className="bg-white/70 p-6 rounded-2xl border border-[#1A1A1A]/10 space-y-4">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-[#D46A4B]">Active Dossier</span>
                    <button 
                      onClick={(e) => handleDeleteTrip(activeTrip!.id, e)}
                      className="text-slate-400 hover:text-red-700 transition-colors cursor-pointer"
                      title="Delete this Trip"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase tracking-[0.2em] opacity-40 font-bold block mb-1">Destination</span>
                    <h2 className="text-3xl font-serif font-bold tracking-tight leading-none text-[#1A1A1A]">
                      {activeTrip?.destination}
                    </h2>
                  </div>

                  <hr className="border-t border-[#1A1A1A]/5" />

                  {/* Travel Preferences Summary */}
                  <div className="space-y-2.5 text-xs text-slate-700">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#D46A4B]" />
                      <span><strong>Timeline:</strong> {activeTrip?.preferences.timeline} ({activeTrip?.preferences.dates})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-[#D46A4B]" />
                      <span><strong>Companions:</strong> {activeTrip?.preferences.companions}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Wallet className="w-3.5 h-3.5 text-[#D46A4B]" />
                      <span className="capitalize"><strong>Budget Tier:</strong> {activeTrip?.preferences.budgetRange}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Compass className="w-3.5 h-3.5 text-[#D46A4B]" />
                      <span className="line-clamp-2"><strong>Styles:</strong> {activeTrip?.preferences.style.join(', ')}</span>
                    </div>
                  </div>

                  {/* Packing Progress */}
                  <div className="pt-2">
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="font-medium text-slate-500">Gear Packed</span>
                      <span className="font-mono font-bold text-emerald-700">{packingPercentage}% ({totalPacked}/{totalItemsCount})</span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-emerald-600 h-full transition-all duration-500" style={{ width: `${packingPercentage}%` }} />
                    </div>
                  </div>

                  {/* Live Budget Tracker mini dial */}
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="font-medium text-slate-500">Real Spend Tracked</span>
                      <span className={`font-mono font-bold ${totalSpent > totalBudgeted ? 'text-red-700' : 'text-slate-800'}`}>
                        ${totalSpent.toLocaleString()} / ${totalBudgeted.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-500 ${totalSpent > totalBudgeted ? 'bg-red-600 animate-pulse' : 'bg-[#D46A4B]'}`} 
                        style={{ width: `${Math.min(budgetUtilization, 100)}%` }} 
                      />
                    </div>
                  </div>
                </div>

                {/* Editorial Menu List */}
                <div className="bg-white/40 p-2.5 rounded-2xl border border-[#1A1A1A]/10 flex flex-col gap-1 text-xs">
                  <button 
                    onClick={() => setActiveTab('itinerary')}
                    className={`px-4 py-3 rounded-xl font-medium text-left transition-all flex items-center justify-between ${
                      activeTab === 'itinerary' 
                        ? 'bg-[#1A1A1A] text-white' 
                        : 'text-slate-600 hover:bg-white/50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Day-Wise Itinerary
                    </span>
                    <span className="font-mono text-[10px] opacity-70">{activeTrip?.itinerary?.length} Days</span>
                  </button>

                  <button 
                    onClick={() => setActiveTab('budget')}
                    className={`px-4 py-3 rounded-xl font-medium text-left transition-all flex items-center justify-between ${
                      activeTab === 'budget' 
                        ? 'bg-[#1A1A1A] text-white' 
                        : 'text-slate-600 hover:bg-white/50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Wallet className="w-4 h-4" />
                      Cost Estimates & Expenses Tracker
                    </span>
                    <span className="font-mono text-[10px] opacity-70">${totalBudgeted}</span>
                  </button>

                  <button 
                    onClick={() => setActiveTab('packing')}
                    className={`px-4 py-3 rounded-xl font-medium text-left transition-all flex items-center justify-between ${
                      activeTab === 'packing' 
                        ? 'bg-[#1A1A1A] text-white' 
                        : 'text-slate-600 hover:bg-white/50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <CheckSquare className="w-4 h-4" />
                      Packing Checklist
                    </span>
                    <span className="font-mono text-[10px] opacity-70">{totalItemsCount} items</span>
                  </button>

                  <button 
                    onClick={() => setActiveTab('guide')}
                    className={`px-4 py-3 rounded-xl font-medium text-left transition-all flex items-center justify-between ${
                      activeTab === 'guide' 
                        ? 'bg-[#1A1A1A] text-white' 
                        : 'text-slate-600 hover:bg-white/50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Info className="w-4 h-4" />
                      Local Guidelines & Backups
                    </span>
                    <span className="bg-emerald-100 text-emerald-800 font-mono text-[9px] px-1.5 py-0.5 rounded">Active</span>
                  </button>

                  <button 
                    onClick={() => setActiveTab('weather')}
                    className={`px-4 py-3 rounded-xl font-medium text-left transition-all flex items-center justify-between ${
                      activeTab === 'weather' 
                        ? 'bg-[#1A1A1A] text-white' 
                        : 'text-slate-600 hover:bg-white/50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <CloudSun className="w-4 h-4" />
                      Weather & Forecast
                    </span>
                    <span className="bg-[#D46A4B]/20 text-[#D46A4B] font-mono text-[9px] px-1.5 py-0.5 rounded font-bold">Real-time</span>
                  </button>
                </div>

                <button 
                  onClick={() => setSelectedTripId(null)}
                  className="w-full bg-transparent hover:bg-slate-200/50 text-[#1A1A1A] border border-[#1A1A1A]/30 py-3 rounded-xl text-xs font-semibold tracking-wider uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Back to Generator
                </button>
              </div>

              {/* RIGHT CONTENT DISPLAY: Detailed Active Tab */}
              <div className="lg:col-span-9 space-y-6">
                
                {/* TAB 1: DAY-WISE ITINERARY */}
                {activeTab === 'itinerary' && (
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    className="space-y-6"
                  >
                    <div className="bg-white/30 p-8 rounded-3xl border border-[#1A1A1A]/10">
                      <span className="text-[11px] uppercase tracking-[0.3em] font-bold text-[#D46A4B] mb-2 block">Planned Excursions</span>
                      <h2 className="text-4xl font-serif italic mb-6">Day-by-Day Daily Log</h2>

                      {activeTrip?.itinerary?.map((day: DayItinerary, dIdx: number) => (
                        <div key={dIdx} className="border-b border-[#1A1A1A]/10 pb-8 mb-8 last:border-0 last:pb-0">
                          <div className="flex flex-col md:flex-row justify-between items-start md:items-baseline gap-2 mb-4">
                            <h3 className="font-serif text-2xl font-bold tracking-tight text-slate-900">
                              Day {day.dayNumber}: {day.title}
                            </h3>
                            <div className="flex gap-4 text-xs font-mono text-slate-500 bg-white/40 border border-[#1A1A1A]/5 rounded px-2.5 py-1">
                              <span>⏱️ Transit: {day.travelTimeBetween}</span>
                              <span>💤 Rest: {day.restPeriods}</span>
                            </div>
                          </div>

                          {/* Day specific activities structured beautifully */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
                            {day.activities.map((act, aIdx) => (
                              <div key={aIdx} className="bg-white/70 p-5 rounded-2xl border border-[#1A1A1A]/5 shadow-xs flex flex-col justify-between space-y-3">
                                <div>
                                  <div className="flex justify-between items-center text-[10px] uppercase font-bold text-slate-400 mb-2">
                                    <span className="tracking-wider text-[#D46A4B]">{act.timeSlot}</span>
                                    <span className="font-mono">{act.timeRange}</span>
                                  </div>
                                  <h4 className="font-serif text-base font-bold leading-snug mb-1 text-slate-900">{act.activityName}</h4>
                                  <p className="text-[11px] text-slate-400 mb-2 flex items-center gap-1">
                                    <MapPin className="w-3 h-3 flex-shrink-0" />
                                    <span className="truncate">{act.locationName}</span>
                                  </p>
                                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">
                                    {act.whatToExpect}
                                  </p>
                                </div>

                                <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-500 font-mono">
                                  <span>🚗 {act.howToGetThere}</span>
                                  <span className="font-bold text-[#D46A4B]">{act.entryFee}</span>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Meal recommendations */}
                          <div className="bg-[#EAE8E3]/30 rounded-2xl p-4 mt-6 border border-[#1A1A1A]/5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                            <span className="font-bold uppercase tracking-wider text-[10px] text-slate-500 flex items-center gap-1">
                              <Utensils className="w-3.5 h-3.5" /> Culinary Recommendations:
                            </span>
                            <div className="flex-1 grid grid-cols-3 gap-4 text-slate-700">
                              <div>
                                <span className="font-bold block text-slate-500 text-[10px] uppercase">Breakfast</span>
                                <span className="line-clamp-1">{day.meals.breakfast}</span>
                              </div>
                              <div>
                                <span className="font-bold block text-slate-500 text-[10px] uppercase">Lunch</span>
                                <span className="line-clamp-1">{day.meals.lunch}</span>
                              </div>
                              <div>
                                <span className="font-bold block text-slate-500 text-[10px] uppercase">Dinner</span>
                                <span className="line-clamp-1">{day.meals.dinner}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* TAB 2: DETAILED BUDGET & INTERACTIVE EXPENSE TRACKER */}
                {activeTab === 'budget' && (
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    className="grid grid-cols-1 lg:grid-cols-12 gap-8"
                  >
                    {/* Left: Estimate and Categories */}
                    <div className="lg:col-span-6 bg-white/40 p-6 rounded-3xl border border-[#1A1A1A]/10 space-y-6">
                      <div>
                        <span className="text-[11px] uppercase tracking-[0.3em] font-bold text-[#D46A4B] mb-1 block">Budget & Pricing</span>
                        <h2 className="text-3xl font-serif italic">Itemized Estimate</h2>
                        <p className="text-xs text-slate-500 mt-1">Estimations built according to the target budget tier and stay days.</p>
                      </div>

                      <div className="space-y-3.5">
                        {activeTrip?.budget?.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center border-b border-[#1A1A1A]/10 pb-2.5">
                            <div>
                              <p className="text-xs font-bold text-slate-800">{item.category}</p>
                              <span className="text-[10px] text-slate-400 font-mono leading-none">
                                ${item.costPerUnit} x {item.quantity} (Multiplier)
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-xs font-bold font-mono text-[#D46A4B]">${item.total}</span>
                              <span className="text-[9px] block text-slate-400 max-w-[150px] truncate">{item.details}</span>
                            </div>
                          </div>
                        ))}

                        <div className="pt-3 flex justify-between items-baseline">
                          <span className="text-xs font-semibold text-slate-500">Subtotal:</span>
                          <span className="text-xs font-bold font-mono">${activeTrip?.budget?.subtotal}</span>
                        </div>
                        <div className="flex justify-between items-baseline text-slate-500">
                          <span className="text-[11px] font-semibold">10% Contingency Reserve:</span>
                          <span className="text-[11px] font-mono">${activeTrip?.budget?.contingency}</span>
                        </div>
                        <hr className="border-t border-[#1A1A1A]/10 my-1" />
                        <div className="flex justify-between items-baseline">
                          <span className="text-sm font-bold uppercase tracking-wider">Total Projected:</span>
                          <span className="text-lg font-bold font-mono text-[#1A1A1A]">${activeTrip?.budget?.totalEstimated}</span>
                        </div>
                      </div>

                      {/* Money Saving Tips */}
                      <div className="bg-[#EAE8E3]/40 rounded-2xl p-5 space-y-3">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-800 flex items-center gap-1">
                          💡 Money-Saving Strategies:
                        </span>
                        <ul className="space-y-2 text-xs text-slate-600">
                          {activeTrip?.budget?.moneySavingTips.map((tip, idx) => (
                            <li key={idx} className="flex gap-2 leading-relaxed">
                              <span className="text-emerald-700">✔</span>
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Splurge Recommendations */}
                      <div className="p-4 bg-amber-50/50 rounded-xl space-y-2 border border-amber-200/40">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-amber-800 block">
                          ⭐ Splurge Recommendations:
                        </span>
                        <ul className="space-y-1.5 text-xs text-slate-600">
                          {activeTrip?.budget?.splurgeRecommendations.map((splurge, idx) => (
                            <li key={idx} className="flex gap-2">
                              <span>✦</span>
                              <span>{splurge}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Right: Real-time Expense Tracker */}
                    <div className="lg:col-span-6 bg-white/40 p-6 rounded-3xl border border-[#1A1A1A]/10 flex flex-col justify-between min-h-[500px]">
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[11px] uppercase tracking-[0.3em] font-bold text-[#D46A4B]">Real-Time Spending</span>
                          <span className="text-[10px] bg-[#1A1A1A]/5 text-[#1A1A1A] px-2 py-0.5 rounded font-mono">
                            Local Currency: {activeTrip?.budget?.currencyInfo.code} ({activeTrip?.budget?.currencyInfo.symbol})
                          </span>
                        </div>
                        <h2 className="text-2xl font-serif italic">Live Expense Log</h2>
                        <p className="text-xs text-slate-500 mt-1">Keep tabs on your real-world travel purchases to maintain safety constraints.</p>

                        {/* Input Form for adding expenses */}
                        <form onSubmit={handleAddExpense} className="mt-4 p-4 bg-white/50 border border-slate-100 rounded-2xl gap-3 grid grid-cols-1 md:grid-cols-12 items-end">
                          <div className="md:col-span-5">
                            <label className="block text-[9px] uppercase tracking-wider font-semibold text-slate-400 mb-1">Item / Description</label>
                            <input 
                              type="text" 
                              required
                              value={newExpenseDesc}
                              onChange={(e) => setNewExpenseDesc(e.target.value)}
                              placeholder="e.g. Sushi bar, Bus ticket"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-emerald-600 focus:bg-white bg-slate-50/50"
                            />
                          </div>
                          <div className="md:col-span-3">
                            <label className="block text-[9px] uppercase tracking-wider font-semibold text-slate-400 mb-1">Amount (USD)</label>
                            <input 
                              type="number" 
                              required
                              step="any"
                              value={newExpenseAmount}
                              onChange={(e) => setNewExpenseAmount(e.target.value)}
                              placeholder="0.00"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-emerald-600 focus:bg-white bg-slate-50/50"
                            />
                          </div>
                          <div className="md:col-span-3">
                            <label className="block text-[9px] uppercase tracking-wider font-semibold text-slate-400 mb-1">Category</label>
                            <select 
                              value={newExpenseCategory}
                              onChange={(e) => setNewExpenseCategory(e.target.value as any)}
                              className="w-full px-2 py-2 rounded-lg border border-slate-200 text-xs focus:outline-emerald-600 bg-white"
                            >
                              <option value="Food">Food</option>
                              <option value="Accommodation">Accommodation</option>
                              <option value="Activities">Activities</option>
                              <option value="Transportation">Transit</option>
                              <option value="Shopping">Shopping</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div className="md:col-span-1">
                            <button 
                              type="submit"
                              className="w-full bg-[#1A1A1A] text-white p-2 rounded-lg hover:bg-slate-800 transition-colors flex items-center justify-center cursor-pointer"
                              title="Add Expense"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </form>

                        {/* Visual Spent breakdown bar chart */}
                        <div className="mt-6 space-y-2.5">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Estimated Category Spending Allocation</span>
                          <div className="space-y-1.5">
                            {['Food', 'Accommodation', 'Activities', 'Transportation', 'Shopping', 'Other'].map(cat => {
                              const amount = getCategorySpend(cat);
                              const targetItem = activeTrip?.budget?.items.find(i => 
                                i.category.toLowerCase() === cat.toLowerCase() || 
                                (cat === 'Transportation' && i.category.toLowerCase() === 'transportation')
                              );
                              const targetLimit = targetItem ? targetItem.total : 150; // fallback limit
                              const barPercentage = Math.min((amount / (targetLimit || 1)) * 100, 100);

                              return (
                                <div key={cat} className="text-xs">
                                  <div className="flex justify-between text-[11px] mb-0.5">
                                    <span className="font-semibold text-slate-700">{cat}</span>
                                    <span className="font-mono text-slate-500">${amount} logged / max ${targetLimit}</span>
                                  </div>
                                  <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        amount > targetLimit ? 'bg-red-600 animate-pulse' : 'bg-emerald-700'
                                      }`}
                                      style={{ width: `${barPercentage}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Display of individual expenses */}
                      <div className="mt-6 flex-1 flex flex-col justify-between">
                        <div className="max-h-[220px] overflow-y-auto scrollbar-thin border-t border-[#1A1A1A]/10 pt-4 space-y-2">
                          {(!activeTrip?.trackedExpenses || activeTrip.trackedExpenses.length === 0) ? (
                            <div className="text-center py-6 text-slate-400 italic text-xs">
                              No expenses logged yet. Add your breakfast, travel tickets, or souvenirs using the form above!
                            </div>
                          ) : (
                            activeTrip.trackedExpenses.map((exp) => (
                              <div key={exp.id} className="flex justify-between items-center text-xs bg-white/40 px-3 py-2 rounded-lg border border-[#1A1A1A]/5">
                                <div>
                                  <span className="font-bold text-slate-800">{exp.description}</span>
                                  <span className="text-[10px] text-slate-400 block">{exp.date} &bull; {exp.category}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="font-bold font-mono text-slate-900">${exp.amount}</span>
                                  <button 
                                    onClick={() => handleRemoveExpense(exp.id)}
                                    className="text-slate-400 hover:text-red-700 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>

                        {/* Overall exchange notification */}
                        <div className="mt-4 p-3 bg-[#1A1A1A]/5 rounded-xl text-[11px] text-slate-600 italic leading-normal border border-[#1A1A1A]/5">
                          💡 **Exchange advice:** {activeTrip?.budget?.currencyInfo.exchangeRate}. Consider tracking everything in USD; credit cards are highly standard in major cities, but carry cash for local transport tickets and minor temple entrance fees.
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 3: CUSTOM PACKING CHECKLIST */}
                {activeTab === 'packing' && (
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    className="bg-white/30 p-8 rounded-3xl border border-[#1A1A1A]/10 space-y-6"
                  >
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div>
                        <span className="text-[11px] uppercase tracking-[0.3em] font-bold text-[#D46A4B] mb-1 block">Travel Essentials</span>
                        <h2 className="text-3xl font-serif italic">Checklist Pack Guide</h2>
                        <p className="text-xs text-slate-500">Customized according to target destination, season climate limits, and flight limits.</p>
                      </div>

                      {/* Custom checklist items adding */}
                      <form onSubmit={handleAddPackingItem} className="flex flex-wrap gap-2 w-full md:w-auto">
                        <input 
                          type="text" 
                          required
                          value={newPackingName}
                          onChange={(e) => setNewPackingName(e.target.value)}
                          placeholder="Add custom gear, e.g. Umbrella, Boots"
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white/70 focus:outline-emerald-600 focus:bg-white flex-1 min-w-[150px]"
                        />
                        <select 
                          value={newPackingCategory}
                          onChange={(e) => setNewPackingCategory(e.target.value as any)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px] bg-white text-slate-700 cursor-pointer"
                        >
                          <option value="Documents">Documents</option>
                          <option value="Clothing">Clothing</option>
                          <option value="Toiletries">Toiletries</option>
                          <option value="Electronics">Electronics</option>
                          <option value="Miscellaneous">Other</option>
                        </select>
                        <select 
                          value={newPackingPriority}
                          onChange={(e) => setNewPackingPriority(e.target.value as any)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px] bg-white text-slate-700 cursor-pointer"
                        >
                          <option value="high">🔴 High</option>
                          <option value="medium">🟡 Medium</option>
                          <option value="low">🔵 Low</option>
                        </select>
                        <button 
                          type="submit"
                          className="bg-[#1A1A1A] hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    </div>

                    {/* Sort control bar */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 bg-white/40 border border-slate-100 rounded-2xl text-xs gap-3">
                      <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                        <CheckSquare className="w-4 h-4 text-emerald-800" />
                        Sort Packing Items
                      </span>
                      <select
                        value={packingSortBy}
                        onChange={(e) => setPackingSortBy(e.target.value as any)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 focus:outline-emerald-600 cursor-pointer"
                      >
                        <option value="default">📋 Default Order</option>
                        <option value="alphabetical">🔠 Alphabetical Order (A-Z)</option>
                        <option value="priority-desc">🔴 Priority: High to Low</option>
                        <option value="priority-asc">🔵 Priority: Low to High</option>
                      </select>
                    </div>

                    {/* Packing Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
                      {(['Documents', 'Clothing', 'Toiletries', 'Electronics', 'Miscellaneous'] as const).map(cat => {
                        const rawCatItems = activeTrip?.packingList?.filter(i => i.category === cat) || [];
                        
                        // Apply sorting
                        const catItems = [...rawCatItems].sort((a, b) => {
                          if (packingSortBy === 'alphabetical') {
                            return a.name.localeCompare(b.name);
                          } else if (packingSortBy === 'priority-desc') {
                            const priorityVal = { high: 3, medium: 2, low: 1 };
                            const valA = priorityVal[a.priority || 'medium'] || 2;
                            const valB = priorityVal[b.priority || 'medium'] || 2;
                            return valB - valA;
                          } else if (packingSortBy === 'priority-asc') {
                            const priorityVal = { high: 3, medium: 2, low: 1 };
                            const valA = priorityVal[a.priority || 'medium'] || 2;
                            const valB = priorityVal[b.priority || 'medium'] || 2;
                            return valA - valB;
                          }
                          return 0; // default order
                        });

                        const packedCount = catItems.filter(i => i.packed).length;
                        const totalCount = catItems.length;
                        return (
                          <div key={cat} className="space-y-3 bg-white/40 p-5 rounded-2xl border border-slate-100">
                            <div className="flex justify-between items-center border-b border-slate-100 pb-1.5">
                              <span className="text-[10px] uppercase font-bold tracking-widest text-[#D46A4B] block">
                                {cat}
                              </span>
                              {totalCount > 0 && (
                                <span className="text-[9px] font-mono font-bold bg-[#1A1A1A]/5 text-[#1A1A1A] px-2 py-0.5 rounded-full">
                                  {packedCount} / {totalCount} Packed
                                </span>
                              )}
                            </div>

                            {catItems.length === 0 ? (
                              <p className="text-slate-400 italic text-xs py-1">No items suggested in this category.</p>
                            ) : (
                              <div className="space-y-2">
                                {catItems.map(item => (
                                  <button
                                    key={item.id}
                                    onClick={() => handleTogglePacking(item.id)}
                                    className="w-full flex items-start gap-2.5 text-left text-xs text-slate-700 hover:bg-slate-100/50 p-1.5 rounded transition-colors cursor-pointer group"
                                  >
                                    <div className="pt-0.5 text-slate-500 flex-shrink-0">
                                      {item.packed ? (
                                        <div className="w-4 h-4 rounded bg-[#1A1A1A] flex items-center justify-center text-white">
                                          <Check className="w-3 h-3" />
                                        </div>
                                      ) : (
                                        <div className="w-4 h-4 rounded border border-[#1A1A1A]/30 group-hover:border-[#1A1A1A]" />
                                      )}
                                    </div>
                                    <div className="flex-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className={`${item.packed ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}`}>
                                          {item.name}
                                        </span>
                                        <span
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const priorities: Array<'high' | 'medium' | 'low'> = ['high', 'medium', 'low'];
                                            const current = item.priority || 'medium';
                                            const nextIdx = (priorities.indexOf(current) + 1) % priorities.length;
                                            const nextPriority = priorities[nextIdx];
                                            const updatedList = activeTrip?.packingList?.map(i => 
                                              i.id === item.id ? { ...i, priority: nextPriority } : i
                                            ) || [];
                                            const updatedTrip = { ...activeTrip!, packingList: updatedList };
                                            setTrips(prev => prev.map(t => t.id === activeTrip!.id ? updatedTrip : t));
                                            
                                            // Save to server
                                            fetch('/api/trips', {
                                              method: 'POST',
                                              headers: { 'Content-Type': 'application/json' },
                                              body: JSON.stringify(updatedTrip)
                                            }).catch(err => console.error('Failed to update priority', err));
                                          }}
                                          className={`px-1 py-0.5 text-[8px] font-bold rounded uppercase border transition-all cursor-pointer ${
                                            (item.priority || 'medium') === 'high' 
                                              ? 'bg-rose-50 text-rose-600 border-rose-100 hover:bg-rose-100'
                                              : (item.priority || 'medium') === 'medium'
                                              ? 'bg-amber-50 text-amber-600 border-amber-100 hover:bg-amber-100'
                                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                                          }`}
                                          title="Click to cycle priority (High -> Medium -> Low)"
                                        >
                                          {item.priority || 'medium'}
                                        </span>
                                      </div>
                                      {item.notes && (
                                        <span className="text-[10px] text-slate-400 block mt-0.5">{item.notes}</span>
                                      )}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {/* TAB 4: LOCAL GUIDES & EMERGENCY BACKUPS */}
                {activeTab === 'guide' && (
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    className="grid grid-cols-1 lg:grid-cols-12 gap-8"
                  >
                    {/* Left: General Tips, Transport, Shopping */}
                    <div className="lg:col-span-8 bg-white/30 p-6 md:p-8 rounded-3xl border border-[#1A1A1A]/10 space-y-6">
                      <div>
                        <span className="text-[11px] uppercase tracking-[0.3em] font-bold text-[#D46A4B] mb-1 block">Destination Guides</span>
                        <h2 className="text-3xl font-serif italic">Culture & Logistics</h2>
                        <p className="text-xs text-slate-500 mt-1">Authentic regional custom summaries, recommended photography spots, and shopping coordinates.</p>
                      </div>

                      {/* Travel Transport Guidelines */}
                      <div className="p-5 bg-white/50 border border-slate-100 rounded-2xl space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                          🚇 Regional Transport Guide:
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {activeTrip?.localGuide?.transportGuide}
                        </p>
                      </div>

                      {/* Cultural Advice & Tips */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-3">
                          <h4 className="text-[11px] uppercase tracking-wider font-bold text-[#D46A4B] border-b border-slate-200 pb-1 block">
                            🎎 Local Etiquette / Custom:
                          </h4>
                          <ul className="space-y-2 text-xs text-slate-600">
                            {activeTrip?.localGuide?.culturalAdvice.map((adv, idx) => (
                              <li key={idx} className="flex gap-2">
                                <span className="text-slate-400">•</span>
                                <span>{adv}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-3">
                          <h4 className="text-[11px] uppercase tracking-wider font-bold text-[#D46A4B] border-b border-slate-200 pb-1 block">
                            💡 Practical Tips:
                          </h4>
                          <ul className="space-y-2 text-xs text-slate-600">
                            {activeTrip?.localGuide?.localTips.map((tip, idx) => (
                              <li key={idx} className="flex gap-2">
                                <span className="text-slate-400">•</span>
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Photo locations & Dining Areas */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                        <div className="space-y-3 p-4 bg-[#EAE8E3]/30 rounded-xl">
                          <span className="text-[10px] uppercase font-bold text-slate-700 flex items-center gap-1">
                            <Camera className="w-3.5 h-3.5" /> Best Photo-Worthy Spots:
                          </span>
                          <ul className="space-y-1.5 text-xs text-slate-600">
                            {activeTrip?.localGuide?.bestPhotoSpots.map((spot, idx) => (
                              <li key={idx} className="flex gap-1.5">
                                <span className="text-[#D46A4B]">📸</span>
                                <span className="font-semibold text-slate-800">{spot}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-3 p-4 bg-[#EAE8E3]/30 rounded-xl">
                          <span className="text-[10px] uppercase font-bold text-slate-700 flex items-center gap-1">
                            <ShoppingBag className="w-3.5 h-3.5" /> Best Shopping Areas & Markets:
                          </span>
                          <ul className="space-y-1.5 text-xs text-slate-600">
                            {activeTrip?.localGuide?.shoppingAreas.map((shop, idx) => (
                              <li key={idx} className="flex gap-1.5">
                                <span className="text-emerald-700">🛒</span>
                                <span>{shop}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* Right: Emergency Contacts & Backup Alternative Weather itinerary plans */}
                    <div className="lg:col-span-4 space-y-6">
                      {/* Emergency card */}
                      <div className="bg-rose-50/50 p-6 rounded-3xl border border-rose-200/50 space-y-4">
                        <div className="flex items-center gap-2 text-rose-800">
                          <Shield className="w-5 h-5 flex-shrink-0" />
                          <h3 className="font-serif text-lg font-bold">Emergency & Safety Contacts</h3>
                        </div>
                        <div className="space-y-2.5 text-xs text-slate-700">
                          <div className="flex justify-between border-b border-rose-100 pb-1.5">
                            <span className="font-semibold text-rose-900">Police / Emergency:</span>
                            <span className="font-mono font-bold text-rose-800">{activeTrip?.localGuide?.emergencyContacts.police}</span>
                          </div>
                          <div className="flex justify-between border-b border-rose-100 pb-1.5">
                            <span className="font-semibold text-rose-900">Medical / Ambulance:</span>
                            <span className="font-mono font-bold text-rose-800">{activeTrip?.localGuide?.emergencyContacts.medical}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-semibold text-rose-900">Tourist Safety Help:</span>
                            <span className="font-mono font-bold text-rose-800">{activeTrip?.localGuide?.emergencyContacts.touristHotline}</span>
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-500 italic leading-relaxed pt-2">
                          {activeTrip?.localGuide?.emergencyContacts.notes || "Keep your passport cached in digital storage. Carry copies physically."}
                        </p>
                      </div>

                      {/* Backup Schedule Activites in case of bad climate */}
                      <div className="bg-blue-50/30 p-6 rounded-3xl border border-blue-200/40 space-y-4">
                        <div className="flex items-center gap-2 text-[#D46A4B]">
                          <CloudRain className="w-5 h-5 flex-shrink-0" />
                          <h3 className="font-serif text-lg font-bold">Alternative Weather Backups</h3>
                        </div>
                        <p className="text-xs text-slate-500 leading-normal">
                          Alternative plans suggested in case of rainy weather or extreme heat conditions:
                        </p>

                        <div className="space-y-3">
                          {activeTrip?.alternativeActivities?.map((alt: AlternativeActivity) => (
                            <div key={alt.id} className="p-3 bg-white/70 border border-slate-100 rounded-xl space-y-1">
                              <div className="flex justify-between items-center text-[9px] uppercase font-bold">
                                <span className="text-[#D46A4B]">📍 {alt.location}</span>
                                <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-sm">{alt.weatherTrigger} backup</span>
                              </div>
                              <h4 className="font-serif font-bold text-xs text-slate-950">{alt.name}</h4>
                              <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">{alt.description}</p>
                              <span className="text-[10px] font-mono text-slate-400 block pt-0.5">Est. Cost: {alt.cost}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 5: WEATHER & FORECAST */}
                {activeTab === 'weather' && (
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    className="bg-white/30 p-6 md:p-8 rounded-3xl border border-[#1A1A1A]/10 space-y-6"
                  >
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div>
                        <span className="text-[11px] uppercase tracking-[0.3em] font-bold text-[#D46A4B] mb-1 block">Live Updates</span>
                        <h2 className="text-3xl font-serif italic">Weather & 7-Day Forecast</h2>
                        <p className="text-xs text-slate-500 mt-1">Real-time weather reports and forecasts for {activeTrip?.destination}.</p>
                      </div>
                      
                      <button
                        onClick={() => setUseFahrenheit(!useFahrenheit)}
                        className="px-4 py-2 bg-white/80 border border-[#1A1A1A]/10 text-xs font-semibold rounded-xl hover:bg-white transition-all cursor-pointer shadow-xs"
                      >
                        Display in {useFahrenheit ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
                      </button>
                    </div>

                    {weatherLoading ? (
                      <div className="flex flex-col items-center justify-center p-12 text-center space-y-3">
                        <RefreshCw className="w-7 h-7 text-[#D46A4B] animate-spin" />
                        <span className="text-xs text-slate-400">Fetching real-time climate data...</span>
                      </div>
                    ) : weatherError ? (
                      <div className="bg-rose-50 border border-rose-100 rounded-2xl p-6 text-center space-y-2">
                        <div className="text-rose-600 font-bold text-lg">⚠️ Weather Service Offline</div>
                        <p className="text-xs text-rose-600 leading-relaxed">{weatherError}</p>
                      </div>
                    ) : weatherData ? (
                      <div className="space-y-6">
                        {/* Current Weather details (Highlight) */}
                        {weatherData.current && (
                          <div className="bg-white/75 p-6 rounded-2xl border border-[#1A1A1A]/5 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
                            <div className="text-center md:text-left space-y-1">
                              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Current Weather</span>
                              <div className="flex items-center justify-center md:justify-start gap-3">
                                <span className="text-4xl">{getWeatherCondition(weatherData.current.weatherCode).icon}</span>
                                <span className="text-3xl font-bold font-mono text-[#1A1A1A]">
                                  {formatTemp(weatherData.current.temp)}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-slate-600">
                                {getWeatherCondition(weatherData.current.weatherCode).text}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 bg-[#F9F7F2]/50 p-3.5 rounded-xl border border-[#1A1A1A]/5 justify-center md:justify-start">
                              <Thermometer className="w-5 h-5 text-rose-500 shrink-0" />
                              <div className="text-left">
                                <span className="text-[10px] text-slate-400 font-bold uppercase block leading-none mb-0.5">Humidity / Precip</span>
                                <span className="text-xs font-semibold font-mono text-[#1A1A1A]">{weatherData.current.precipitation}%</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 bg-[#F9F7F2]/50 p-3.5 rounded-xl border border-[#1A1A1A]/5 justify-center md:justify-start">
                              <Wind className="w-5 h-5 text-teal-600 shrink-0" />
                              <div className="text-left">
                                <span className="text-[10px] text-slate-400 font-bold uppercase block leading-none mb-0.5">Wind Speed</span>
                                <span className="text-xs font-semibold font-mono text-[#1A1A1A]">{weatherData.current.windSpeed} km/h</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 bg-[#F9F7F2]/50 p-3.5 rounded-xl border border-[#1A1A1A]/5 justify-center md:justify-start">
                              <CloudRain className="w-5 h-5 text-blue-500 shrink-0" />
                              <div className="text-left">
                                <span className="text-[10px] text-slate-400 font-bold uppercase block leading-none mb-0.5">Condition Code</span>
                                <span className="text-xs font-semibold font-mono text-[#1A1A1A]">WMO {weatherData.current.weatherCode}</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Interactive 5-day Weather Forecast Widget (Required) */}
                        <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 space-y-4">
                          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                            <h3 className="font-display font-bold text-sm text-slate-300 flex items-center gap-2">
                              <Sun className="w-4 h-4 text-amber-400" />
                              Expected Conditions: 5-Day Forecast Widget
                            </h3>
                            <span className="text-[10px] font-mono uppercase bg-slate-800 text-slate-400 px-2 py-0.5 rounded">Free Weather API</span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                            {weatherData.forecast.slice(0, 5).map((day, idx) => {
                              const cond = getWeatherCondition(day.weatherCode);
                              const formattedDate = new Date(day.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
                              return (
                                <div key={idx} className="bg-slate-800/60 hover:bg-slate-800 border border-slate-700/50 p-3.5 rounded-xl text-center space-y-2.5 transition-all">
                                  <span className="text-[10px] text-slate-400 block font-mono font-medium">{formattedDate}</span>
                                  <div className="text-3xl my-1.5">{cond.icon}</div>
                                  <div>
                                    <span className="text-xs font-bold font-mono text-white block">{formatTemp(day.tempMax)}</span>
                                    <span className="text-[10px] font-mono text-slate-400 block">Min: {formatTemp(day.tempMin)}</span>
                                  </div>
                                  <div className="border-t border-slate-700/50 pt-2 flex flex-col gap-1 text-[9px] text-slate-300">
                                    <span className="flex items-center justify-center gap-1">
                                      <Droplets className="w-3 h-3 text-sky-400" />
                                      {day.precipitationProb}% rain
                                    </span>
                                    <span className="flex items-center justify-center gap-1">
                                      <Wind className="w-3 h-3 text-teal-400" />
                                      {day.windSpeedMax} km/h
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Full 7-Day Forecast Grid (Required) */}
                        <div className="space-y-3">
                          <h3 className="font-serif text-lg font-bold text-[#1A1A1A] flex items-center gap-2">
                            🗓️ Extended 7-Day Outlook
                          </h3>
                          <div className="bg-white/60 rounded-2xl border border-[#1A1A1A]/5 overflow-hidden divide-y divide-[#1A1A1A]/5">
                            {weatherData.forecast.map((day, idx) => {
                              const cond = getWeatherCondition(day.weatherCode);
                              const dateObj = new Date(day.date);
                              const dayLabel = dateObj.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
                              return (
                                <div key={idx} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:bg-white/40 transition-colors">
                                  <div className="flex items-center gap-4">
                                    <div className="text-3xl shrink-0 w-10 text-center">{cond.icon}</div>
                                    <div className="space-y-0.5">
                                      <span className="text-xs font-bold text-slate-800 block">{dayLabel}</span>
                                      <span className="text-[10px] text-slate-500 font-medium">{cond.text} conditions expected</span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-6 text-xs w-full sm:w-auto justify-between sm:justify-end">
                                    <div className="flex gap-4 items-center">
                                      <div className="text-right">
                                        <span className="text-[10px] text-slate-400 block font-bold uppercase leading-none">High</span>
                                        <span className="font-mono font-bold text-rose-700">{formatTemp(day.tempMax)}</span>
                                      </div>
                                      <div className="text-right">
                                        <span className="text-[10px] text-slate-400 block font-bold uppercase leading-none">Low</span>
                                        <span className="font-mono font-bold text-blue-700">{formatTemp(day.tempMin)}</span>
                                      </div>
                                    </div>

                                    <div className="flex gap-4 items-center bg-[#F9F7F2]/60 px-3 py-1.5 rounded-lg border border-[#1A1A1A]/5">
                                      <div className="text-center font-mono">
                                        <span className="text-[9px] text-slate-400 block font-bold uppercase leading-none">Precipitation</span>
                                        <span className="text-[11px] font-semibold text-sky-700">{day.precipitationProb}%</span>
                                      </div>
                                      <div className="text-center font-mono">
                                        <span className="text-[9px] text-slate-400 block font-bold uppercase leading-none">Wind Speed</span>
                                        <span className="text-[11px] font-semibold text-slate-700">{day.windSpeedMax} km/h</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center p-8 bg-white/40 rounded-xl text-slate-400 text-xs border border-slate-100">
                        Select an active trip to see weather details.
                      </div>
                    )}
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* FOOTER BAR */}
      <footer className="px-6 md:px-12 py-6 border-t border-[#1A1A1A]/10 mt-auto flex flex-col md:flex-row justify-between items-center gap-4 bg-white/10 text-xs">
        <div className="flex flex-wrap items-center justify-center gap-6 text-[10px] uppercase tracking-[0.1em] font-bold opacity-50">
          <span>Visa Info: 90-day Free Entry</span>
          <span>Peak Season: Autumn / Spring</span>
          <span>Currency Auto-Trackers Live</span>
        </div>
        <p className="text-[10px] italic font-serif opacity-60 underline decoration-[#D46A4B]">
          Planning Assistant Online & Active
        </p>
      </footer>
    </div>
  );
}
