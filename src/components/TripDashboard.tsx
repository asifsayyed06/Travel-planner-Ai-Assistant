/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar, DollarSign, CheckSquare, Shield, Clock, MapPin, 
  Utensils, Plus, Trash2, Printer, Download, Sparkles, AlertCircle,
  HelpCircle, Camera, ShoppingBag, Eye, Moon, Compass, Heart, ArrowLeft, Send,
  CloudSun, Thermometer, Wind, Droplets, Sun, CloudRain, RefreshCw
} from 'lucide-react';
import { 
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, Legend 
} from 'recharts';
import { Trip, PackingItem, TrackedExpense, DayItinerary, BudgetItem } from '../types';

interface TripDashboardProps {
  trip: Trip;
  onBack: () => void;
  onTripUpdated: (updatedTrip: Trip) => void;
}

const CATEGORY_COLORS = {
  Accommodation: '#3b82f6', // blue
  Food: '#f59e0b', // amber
  Activities: '#10b981', // emerald
  Transportation: '#8b5cf6', // purple
  Shopping: '#ec4899', // pink
  Insurance: '#64748b', // slate
  Other: '#6b7280' // gray
};

export default function TripDashboard({ trip, onBack, onTripUpdated }: TripDashboardProps) {
  const [activeTab, setActiveTab] = useState<'itinerary' | 'budget' | 'checklist' | 'guide' | 'weather'>('itinerary');
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  // Packing custom item input
  const [newPackingName, setNewPackingName] = useState('');
  const [newPackingCat, setNewPackingCat] = useState<PackingItem['category']>('Clothing');
  const [newPackingPriority, setNewPackingPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [packingSortBy, setPackingSortBy] = useState<'default' | 'alphabetical' | 'priority-desc' | 'priority-asc'>('default');

  // Expense tracker inputs
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseCat, setExpenseCat] = useState<TrackedExpense['category']>('Food');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);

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
      if (!trip?.destination) return;
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            trip.destination
          )}&count=1&language=en&format=json`
        );
        if (!geoRes.ok) throw new Error('Geocoding request failed');
        const geoData = await geoRes.json();
        
        if (!geoData.results || geoData.results.length === 0) {
          throw new Error(`Could not find coordinates for ${trip.destination}`);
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
  }, [trip?.destination]);

  // -------------------------------------------------------------
  // Event Handlers for Packing List Toggles
  // -------------------------------------------------------------
  const togglePackingItem = (itemId: string) => {
    const updatedList = trip.packingList?.map(item => 
      item.id === itemId ? { ...item, packed: !item.packed } : item
    ) || [];

    const updatedTrip = { ...trip, packingList: updatedList };
    onTripUpdated(updatedTrip);
    saveUpdatedTrip(updatedTrip);
  };

  const addPackingItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPackingName.trim()) return;

    const newItem: PackingItem = {
      id: `custom-pack-${Date.now()}`,
      name: newPackingName.trim(),
      category: newPackingCat,
      packed: false,
      notes: 'Custom added item',
      priority: newPackingPriority
    };

    const updatedList = [...(trip.packingList || []), newItem];
    const updatedTrip = { ...trip, packingList: updatedList };
    onTripUpdated(updatedTrip);
    saveUpdatedTrip(updatedTrip);
    setNewPackingName('');
    setNewPackingPriority('medium');
  };

  const removePackingItem = (itemId: string) => {
    const updatedList = trip.packingList?.filter(item => item.id !== itemId) || [];
    const updatedTrip = { ...trip, packingList: updatedList };
    onTripUpdated(updatedTrip);
    saveUpdatedTrip(updatedTrip);
  };

  // -------------------------------------------------------------
  // Event Handlers for Expense Tracker
  // -------------------------------------------------------------
  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(expenseAmount);
    if (isNaN(parsedAmount) || !expenseDesc.trim()) return;

    const newExpense: TrackedExpense = {
      id: `expense-${Date.now()}`,
      category: expenseCat,
      amount: parsedAmount,
      description: expenseDesc.trim(),
      date: expenseDate
    };

    const updatedExpenses = [...trip.trackedExpenses, newExpense];
    const updatedTrip = { ...trip, trackedExpenses: updatedExpenses };
    onTripUpdated(updatedTrip);
    saveUpdatedTrip(updatedTrip);

    setExpenseAmount('');
    setExpenseDesc('');
  };

  const handleDeleteExpense = (expenseId: string) => {
    const updatedExpenses = trip.trackedExpenses.filter(e => e.id !== expenseId);
    const updatedTrip = { ...trip, trackedExpenses: updatedExpenses };
    onTripUpdated(updatedTrip);
    saveUpdatedTrip(updatedTrip);
  };

  // Persist edits back to Express server db
  const saveUpdatedTrip = async (updatedTrip: Trip) => {
    try {
      await fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedTrip)
      });
    } catch (err) {
      console.error('Failed to sync changes with server database', err);
    }
  };

  // -------------------------------------------------------------
  // Computations for Analytics charts
  // -------------------------------------------------------------
  const getBudgetChartData = () => {
    return trip.budget?.items.map(item => ({
      name: item.category,
      value: item.total
    })) || [];
  };

  const getExpensesByCatData = () => {
    const defaultSpend = {
      Accommodation: 0,
      Food: 0,
      Activities: 0,
      Transportation: 0,
      Shopping: 0,
      Other: 0
    };

    trip.trackedExpenses.forEach(exp => {
      const cat = exp.category;
      if (cat in defaultSpend) {
        defaultSpend[cat as keyof typeof defaultSpend] += exp.amount;
      } else {
        defaultSpend.Other += exp.amount;
      }
    });

    return Object.keys(defaultSpend).map(key => ({
      name: key,
      budget: trip.budget?.items.find(i => i.category === key)?.total || 0,
      actual: defaultSpend[key as keyof typeof defaultSpend]
    }));
  };

  const getTotalSpent = () => {
    return trip.trackedExpenses.reduce((sum, e) => sum + e.amount, 0);
  };

  const getPackingProgress = () => {
    if (!trip.packingList || trip.packingList.length === 0) return 0;
    const packed = trip.packingList.filter(i => i.packed).length;
    return Math.round((packed / trip.packingList.length) * 100);
  };

  // -------------------------------------------------------------
  // Printing / Exporting Utilities
  // -------------------------------------------------------------
  const handlePrint = () => {
    window.print();
  };

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(trip, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `Itinerary_${trip.destination.replace(/[^a-z0-9]/gi, '_')}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-6">
      {/* HEADER ACTION BANNER */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 md:p-8 relative overflow-hidden shadow-xs print:bg-white print:text-black print:p-0 print:border-none">
        {/* Absolute design flourish */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-blue-500/10 rounded-full blur-2xl -ml-20 -mb-20 pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-3">
            <button 
              onClick={onBack}
              className="flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white transition-colors print:hidden group cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              All Saved Trips
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[10px] font-mono tracking-wider bg-emerald-600 uppercase px-2.5 py-0.5 rounded-full text-white font-medium">
                {trip.preferences.timeline}
              </span>
              <span className="text-[10px] font-mono tracking-wider bg-blue-600 uppercase px-2.5 py-0.5 rounded-full text-white font-medium">
                {trip.preferences.budgetRange}
              </span>
            </div>
            <h1 className="text-2xl md:text-3.5xl font-display font-bold tracking-tight">
              Adventure in {trip.destination}
            </h1>
            <p className="text-xs text-slate-300 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              Preferred dates: <span className="font-medium text-white">{trip.preferences.dates}</span>
              &middot; Created on {trip.createdAt}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 print:hidden">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Full Package
            </button>
            <button
              onClick={handleExportJSON}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </div>
      </div>

      {/* DASHBOARD GRID CONTAINER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* NAVIGATION SIDEBAR */}
        <div className="lg:col-span-3 bg-white/80 rounded-2xl border border-slate-100 p-4 shadow-xs flex lg:flex-col gap-2 overflow-x-auto scrollbar-none print:hidden">
          {[
            { id: 'itinerary', label: '🗓️ Day-wise Itinerary' },
            { id: 'budget', label: '💰 Budget & Tracker' },
            { id: 'checklist', label: '🎒 Packing Checklist' },
            { id: 'guide', label: '💡 Local Culture & Advice' },
            { id: 'weather', label: '🌦️ Weather Forecast' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`w-full py-3 px-4 rounded-xl text-xs font-semibold text-left transition-all whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'bg-emerald-600 text-white shadow-xs' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ACTIVE PANEL CONTENT */}
        <div className="lg:col-span-9 space-y-6">
          <AnimatePresence mode="wait">
            {activeTab === 'itinerary' && (
              <motion.div 
                key="itinerary-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                {/* Day selector carousel */}
                <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1.5 border-b border-slate-100 print:hidden">
                  {trip.itinerary?.map((day, idx) => (
                    <button
                      key={day.dayNumber}
                      onClick={() => setSelectedDayIndex(idx)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all ${
                        selectedDayIndex === idx 
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-bold' 
                          : 'bg-white border-slate-100 text-slate-500 hover:border-slate-200'
                      }`}
                    >
                      Day {day.dayNumber}
                    </button>
                  ))}
                </div>

                {/* Day activities view */}
                {trip.itinerary && trip.itinerary[selectedDayIndex] && (
                  <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-6 print:border-none print:p-0">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                      <div>
                        <h2 className="text-xl font-display font-bold text-slate-800">
                          Day {trip.itinerary[selectedDayIndex].dayNumber}: {trip.itinerary[selectedDayIndex].title}
                        </h2>
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-emerald-500" />
                          Est. Transit Time: {trip.itinerary[selectedDayIndex].travelTimeBetween}
                        </p>
                      </div>
                      <div className="text-xs bg-slate-50 border border-slate-100 text-slate-500 rounded-xl p-3 max-w-xs leading-normal">
                        <strong>Pacing Tip:</strong> {trip.itinerary[selectedDayIndex].restPeriods}
                      </div>
                    </div>

                    {/* Sequential Activities */}
                    <div className="space-y-6">
                      {trip.itinerary[selectedDayIndex].activities.map((act, index) => (
                        <div key={index} className="flex gap-4 relative group">
                          {/* Left timeline border marker */}
                          <div className="flex flex-col items-center">
                            <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-semibold z-10 shrink-0">
                              {act.timeSlot === 'Morning' ? '🌅' : act.timeSlot === 'Afternoon' ? '☀️' : '🌙'}
                            </div>
                            {index !== trip.itinerary[selectedDayIndex].activities.length - 1 && (
                              <div className="w-[1.5px] bg-slate-100 flex-1 my-2 absolute top-9 bottom-0" />
                            )}
                          </div>

                          {/* Activity Description */}
                          <div className="bg-slate-50/50 hover:bg-slate-50 border border-slate-100 rounded-2xl p-4 flex-1 space-y-2.5 transition-all">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <span className="text-[10px] font-mono tracking-wider font-bold text-slate-400 block sm:inline-block sm:mr-2">
                                  {act.timeRange} ({act.duration})
                                </span>
                                <h4 className="font-display font-bold text-slate-800 text-sm inline-block">
                                  {act.activityName}
                                </h4>
                              </div>
                              <div className="flex flex-wrap gap-1.5 text-[10px] font-medium">
                                <span className="bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                                  Fee: {act.entryFee}
                                </span>
                              </div>
                            </div>

                            <p className="text-xs text-slate-600 leading-relaxed">
                              {act.whatToExpect}
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-200/50 text-[11px] text-slate-500">
                              <span className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <strong>Location:</strong> {act.locationName}
                              </span>
                              <span className="flex items-center gap-1.5">
                                <Compass className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                <strong>Directions:</strong> {act.howToGetThere}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Meal Suggestions for the Day */}
                    <div className="bg-emerald-50/30 border border-emerald-100/50 rounded-2xl p-5 space-y-3 mt-6">
                      <h3 className="font-display font-bold text-xs text-emerald-800 uppercase tracking-wider flex items-center gap-2">
                        <Utensils className="w-4 h-4 text-emerald-600" />
                        Culinary Recommendations
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700">
                        <div className="bg-white/80 border border-slate-100 rounded-xl p-3 space-y-1">
                          <span className="font-bold text-slate-500 block text-[10px] uppercase">Breakfast Spot</span>
                          {trip.itinerary[selectedDayIndex].meals.breakfast}
                        </div>
                        <div className="bg-white/80 border border-slate-100 rounded-xl p-3 space-y-1">
                          <span className="font-bold text-slate-500 block text-[10px] uppercase">Lunch Place</span>
                          {trip.itinerary[selectedDayIndex].meals.lunch}
                        </div>
                        <div className="bg-white/80 border border-slate-100 rounded-xl p-3 space-y-1">
                          <span className="font-bold text-slate-500 block text-[10px] uppercase">Dinner Dining</span>
                          {trip.itinerary[selectedDayIndex].meals.dinner}
                        </div>
                      </div>
                    </div>

                    {/* Pace / Buffer notes */}
                    <div className="text-[11px] text-slate-400 bg-slate-50 rounded-xl p-3 flex items-start gap-2 leading-relaxed">
                      <AlertCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <strong>Itinerary Buffer Constraint:</strong> {trip.itinerary[selectedDayIndex].bufferExplanation}
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* BUDGET & DYNAMIC EXPENSES TAB */}
            {activeTab === 'budget' && (
              <motion.div 
                key="budget-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                {/* Financial Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs text-center space-y-1">
                    <span className="text-slate-400 text-xs font-semibold">Total Estimated Budget</span>
                    <p className="text-3xl font-display font-bold text-emerald-800">
                      ${trip.budget?.totalEstimated}
                    </p>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      (Subtotal: ${trip.budget?.subtotal} + 10% contingency)
                    </span>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs text-center space-y-1">
                    <span className="text-slate-400 text-xs font-semibold">Average Per-Day Target</span>
                    <p className="text-3xl font-display font-bold text-blue-700">
                      ${trip.budget?.averagePerDay}
                    </p>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      Currency: {trip.budget?.currencyInfo.code} ({trip.budget?.currencyInfo.symbol})
                    </span>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs text-center space-y-1">
                    <span className="text-slate-400 text-xs font-semibold">Logged Actual Expenses</span>
                    <p className={`text-3xl font-display font-bold ${getTotalSpent() > (trip.budget?.totalEstimated || 0) ? 'text-rose-600' : 'text-slate-800'}`}>
                      ${getTotalSpent()}
                    </p>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      {trip.trackedExpenses.length} transactions logged
                    </span>
                  </div>
                </div>

                {/* Analytical Charts and Itemized Budget list */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Itemized Budget List */}
                  <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 p-5 space-y-4">
                    <h3 className="font-display font-bold text-sm text-slate-800">Itemized Cost Calculations</h3>
                    <div className="space-y-2.5">
                      {trip.budget?.items.map((item, index) => (
                        <div key={index} className="flex justify-between items-center text-xs p-3 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100/50 transition-all">
                          <div className="space-y-1">
                            <span className="font-bold text-slate-700 flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[item.category] || '#6b7280' }} />
                              {item.category}
                            </span>
                            <span className="text-[10px] text-slate-400 block leading-normal max-w-xs">{item.details}</span>
                          </div>
                          <div className="text-right font-mono">
                            <span className="font-bold text-slate-800">${item.total}</span>
                            <span className="text-[10px] text-slate-400 block">${item.costPerUnit} x {item.quantity}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Budget Allocation Pie Chart (using Recharts) */}
                  <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 p-5 flex flex-col justify-between items-center min-h-[320px]">
                    <h3 className="font-display font-bold text-sm text-slate-800 self-start">Budget Distribution</h3>
                    <div className="w-full h-48 relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={getBudgetChartData()}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                          >
                            {getBudgetChartData().map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={CATEGORY_COLORS[entry.name as keyof typeof CATEGORY_COLORS] || '#6b7280'} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value: any) => [`$${value}`, 'Budgeted']} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Legend keys */}
                    <div className="flex flex-wrap gap-2 justify-center pb-2">
                      {getBudgetChartData().map((entry, index) => (
                        <span key={index} className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[entry.name as keyof typeof CATEGORY_COLORS] || '#6b7280' }} />
                          {entry.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Day-Wise Expenses Tracker */}
                <div className="bg-white rounded-2xl border border-slate-100 p-5 space-y-5">
                  <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-sm text-slate-800">💼 Day-Wise Expense Tracker</h3>
                      <p className="text-xs text-slate-400">Log your real expenditures during the trip to track actual vs budgeted costs.</p>
                    </div>
                  </div>

                  {/* Expense tracker analytics compare chart */}
                  {trip.trackedExpenses.length > 0 && (
                    <div className="w-full h-64 bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={getExpensesByCatData()} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                          <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip formatter={(value: any) => [`$${value}`]} />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <Bar dataKey="budget" name="Budgeted" fill="#cbd5e1" />
                          <Bar dataKey="actual" name="Actual Spent" fill="#10b981" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                    {/* Add Transaction form */}
                    <form onSubmit={handleAddExpense} className="md:col-span-5 bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-4">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Log A Purchase</h4>
                      <div className="space-y-3 text-xs">
                        <div>
                          <label className="block text-slate-500 mb-1">Expense Description</label>
                          <input 
                            type="text" 
                            required
                            placeholder="e.g. Souvenir shopping or Bus fare"
                            value={expenseDesc}
                            onChange={(e) => setExpenseDesc(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-slate-500 mb-1">Amount (USD)</label>
                            <input 
                              type="number" 
                              required
                              step="0.01"
                              placeholder="e.g. 12.50"
                              value={expenseAmount}
                              onChange={(e) => setExpenseAmount(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-1">Category</label>
                            <select 
                              value={expenseCat}
                              onChange={(e) => setExpenseCat(e.target.value as any)}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                            >
                              <option value="Accommodation">Accommodation</option>
                              <option value="Food">Food</option>
                              <option value="Activities">Activities</option>
                              <option value="Transportation">Transportation</option>
                              <option value="Shopping">Shopping</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-slate-500 mb-1">Date</label>
                          <input 
                            type="date" 
                            value={expenseDate}
                            onChange={(e) => setExpenseDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                      </div>

                      <button 
                        type="submit" 
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Log Transaction
                      </button>
                    </form>

                    {/* Transaction history */}
                    <div className="md:col-span-7 space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Transaction Log</h4>
                      {trip.trackedExpenses.length === 0 ? (
                        <div className="text-center p-8 bg-slate-50 rounded-xl text-slate-400 text-xs border border-slate-100">
                          No transactions logged yet. Use the left form to log actual trip purchases.
                        </div>
                      ) : (
                        <div className="max-h-60 overflow-y-auto border border-slate-100 rounded-xl divide-y divide-slate-100 scrollbar-thin">
                          {trip.trackedExpenses.map((exp) => (
                            <div key={exp.id} className="p-3 bg-white flex justify-between items-center hover:bg-slate-50 transition-all text-xs">
                              <div className="space-y-1">
                                <p className="font-bold text-slate-800">{exp.description}</p>
                                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                  <span>{exp.date}</span>
                                  &bull;
                                  <span className="px-1.5 py-0.5 rounded-full bg-slate-100 font-medium">{exp.category}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-mono font-bold text-slate-800">${exp.amount.toFixed(2)}</span>
                                <button 
                                  onClick={() => handleDeleteExpense(exp.id)}
                                  className="text-slate-300 hover:text-rose-600 transition-colors cursor-pointer"
                                  title="Delete Expense"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Money Saving & Splurge Advice */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-emerald-50/40 border border-emerald-100/50 rounded-2xl p-5 space-y-3">
                    <h3 className="font-display font-bold text-xs text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      Practical Savings Guidance
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {trip.budget?.moneySavingTips.map((tip, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-emerald-500 font-bold shrink-0">✓</span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-blue-50/40 border border-blue-100/50 rounded-2xl p-5 space-y-3">
                    <h3 className="font-display font-bold text-xs text-blue-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Heart className="w-4 h-4 text-blue-600" />
                      Splurge Upgrades
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {trip.budget?.splurgeRecommendations.map((tip, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-blue-500 font-bold shrink-0">✨</span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </motion.div>
            )}

            {/* PACKING CHECKLIST TAB */}
            {activeTab === 'checklist' && (
              <motion.div 
                key="checklist-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                {/* Visual Progress bar */}
                <div className="bg-white rounded-2xl border border-slate-100 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
                  <div className="space-y-1">
                    <h3 className="font-display font-bold text-slate-800 text-sm">Packing Progress</h3>
                    <p className="text-xs text-slate-400">Check off items as they make it into your carry-on or suitcase.</p>
                  </div>
                  <div className="flex items-center gap-4 w-full md:w-80">
                    <div className="h-2.5 bg-slate-100 rounded-full flex-1 overflow-hidden">
                      <div 
                        className="h-full bg-emerald-600 rounded-full transition-all duration-500" 
                        style={{ width: `${getPackingProgress()}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-800 shrink-0">
                      {getPackingProgress()}% Ready
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  {/* Category packing bins */}
                  <div className="md:col-span-8 space-y-6">
                    {/* Sorting dropdown */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-xs">
                      <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                        Sort Packing Items
                      </span>
                      <select
                        value={packingSortBy}
                        onChange={(e) => setPackingSortBy(e.target.value as any)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-emerald-600 cursor-pointer"
                      >
                        <option value="default">📋 Default Order</option>
                        <option value="alphabetical">🔠 Alphabetical Order (A-Z)</option>
                        <option value="priority-desc">🔴 Priority: High to Low</option>
                        <option value="priority-asc">🔵 Priority: Low to High</option>
                      </select>
                    </div>

                    {['Documents', 'Clothing', 'Toiletries', 'Electronics', 'Miscellaneous'].map((cat) => {
                      const rawItems = trip.packingList?.filter(i => i.category === cat) || [];
                      if (rawItems.length === 0) return null;

                      // Apply sorting
                      const items = [...rawItems].sort((a, b) => {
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

                      const packedCount = items.filter(i => i.packed).length;
                      const totalCount = items.length;

                      return (
                        <div key={cat} className="bg-white rounded-2xl border border-slate-100 p-5 space-y-3.5">
                          <div className="flex justify-between items-center border-b border-slate-50 pb-2">
                            <h4 className="font-display font-bold text-xs text-slate-400 uppercase tracking-wider">{cat}</h4>
                            <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 px-2.5 py-0.5 rounded-full">
                              {packedCount} / {totalCount} Packed
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {items.map((item) => (
                              <div 
                                key={item.id}
                                onClick={() => togglePackingItem(item.id)}
                                className={`flex items-start justify-between p-3 rounded-xl border transition-all cursor-pointer select-none group text-xs ${
                                  item.packed 
                                    ? 'bg-emerald-50/30 border-emerald-200 text-slate-400' 
                                    : 'bg-slate-50/50 border-slate-100 text-slate-700 hover:border-slate-200'
                                }`}
                              >
                                <div className="flex gap-2.5 items-start">
                                  <input 
                                    type="checkbox"
                                    checked={item.packed}
                                    readOnly
                                    className="accent-emerald-600 shrink-0 mt-0.5 cursor-pointer"
                                  />
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className={item.packed ? 'line-through text-slate-400' : 'font-medium text-slate-700'}>
                                        {item.name}
                                      </span>
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const priorities: Array<'high' | 'medium' | 'low'> = ['high', 'medium', 'low'];
                                          const current = item.priority || 'medium';
                                          const nextIdx = (priorities.indexOf(current) + 1) % priorities.length;
                                          const nextPriority = priorities[nextIdx];
                                          const updatedList = trip.packingList?.map(i => 
                                            i.id === item.id ? { ...i, priority: nextPriority } : i
                                          ) || [];
                                          const updatedTrip = { ...trip, packingList: updatedList };
                                          onTripUpdated(updatedTrip);
                                          saveUpdatedTrip(updatedTrip);
                                        }}
                                        className={`px-1.5 py-0.5 text-[9px] font-bold rounded uppercase border transition-all cursor-pointer ${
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
                                      <p className="text-[10px] text-slate-400 font-light leading-normal line-clamp-1">{item.notes}</p>
                                    )}
                                  </div>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removePackingItem(item.id);
                                  }}
                                  className="text-slate-300 hover:text-rose-600 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer shrink-0"
                                  title="Delete Item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Packing Item sidebar */}
                  <div className="md:col-span-4 bg-white rounded-2xl border border-slate-100 p-5 space-y-4">
                    <h3 className="font-display font-bold text-slate-800 text-xs uppercase tracking-wider">🎒 Customize List</h3>
                    <form onSubmit={addPackingItem} className="space-y-3 text-xs">
                      <div>
                        <label className="block text-slate-500 mb-1.5">Item Name</label>
                        <input 
                          type="text" 
                          required
                          value={newPackingName}
                          onChange={(e) => setNewPackingName(e.target.value)}
                          placeholder="e.g. Hiking shoes, Umbrella"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-500 mb-1.5">Category</label>
                        <select
                          value={newPackingCat}
                          onChange={(e) => setNewPackingCat(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-emerald-600"
                        >
                          <option value="Documents">📄 Documents</option>
                          <option value="Clothing">👕 Clothing</option>
                          <option value="Toiletries">🧼 Toiletries</option>
                          <option value="Electronics">🔌 Electronics</option>
                          <option value="Miscellaneous">🎒 Miscellaneous</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-500 mb-1.5">Priority</label>
                        <select
                          value={newPackingPriority}
                          onChange={(e) => setNewPackingPriority(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-emerald-600"
                        >
                          <option value="high">🔴 High Priority</option>
                          <option value="medium">🟡 Medium Priority</option>
                          <option value="low">🔵 Low Priority</option>
                        </select>
                      </div>
                      <button 
                        type="submit"
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Add custom item
                      </button>
                    </form>
                  </div>
                </div>
              </motion.div>
            )}

            {/* LOCAL CULTURE & TRAVEL GUIDE TAB */}
            {activeTab === 'guide' && (
              <motion.div 
                key="guide-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                {/* Photo spots & Shopping */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-100 p-5 space-y-4 shadow-xs">
                    <h3 className="font-display font-bold text-sm text-slate-800 flex items-center gap-2">
                      <Camera className="w-4.5 h-4.5 text-rose-500" />
                      📸 Recommended Photo Spots
                    </h3>
                    <ul className="space-y-3 text-xs text-slate-600">
                      {trip.localGuide?.bestPhotoSpots.map((spot, idx) => (
                        <li key={idx} className="bg-slate-50 rounded-xl p-3 border border-slate-100/50 leading-relaxed font-light">
                          {spot}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-100 p-5 space-y-4 shadow-xs">
                    <h3 className="font-display font-bold text-sm text-slate-800 flex items-center gap-2">
                      <ShoppingBag className="w-4.5 h-4.5 text-blue-500" />
                      🛍️ Shopping & Traditional Markets
                    </h3>
                    <ul className="space-y-3 text-xs text-slate-600">
                      {trip.localGuide?.shoppingAreas.map((area, idx) => (
                        <li key={idx} className="bg-slate-50 rounded-xl p-3 border border-slate-100/50 leading-relaxed font-light">
                          {area}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Local transport and culture guide */}
                <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-5">
                  <h3 className="font-display font-bold text-sm text-slate-800">🚇 Transport Guide</h3>
                  <div className="bg-slate-50 rounded-xl p-4 text-xs text-slate-600 leading-relaxed whitespace-pre-line border border-slate-100/50 font-light">
                    {trip.localGuide?.transportGuide}
                  </div>
                </div>

                {/* Cultural Advice list */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-8 bg-white rounded-2xl border border-slate-100 p-5 space-y-4">
                    <h3 className="font-display font-bold text-sm text-slate-800">🎎 Key Cultural Advice & Tipping Customs</h3>
                    <ul className="space-y-3 text-xs text-slate-600 leading-relaxed">
                      {trip.localGuide?.culturalAdvice.map((adv, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-emerald-500 font-bold shrink-0">✓</span>
                          <span>{adv}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Bad Weather schedules */}
                  <div className="md:col-span-4 bg-slate-900 text-white rounded-2xl p-5 space-y-4 border border-slate-800">
                    <h3 className="font-display font-bold text-xs text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <AlertCircle className="w-4.5 h-4.5 text-yellow-400" />
                      🌦️ Bad Weather Backups
                    </h3>
                    <div className="space-y-3 text-xs">
                      {trip.alternativeActivities?.map((alt) => (
                        <div key={alt.id} className="bg-slate-800/80 border border-slate-700 p-3 rounded-xl space-y-1">
                          <span className="text-[10px] font-bold text-yellow-300 block">Trigger: {alt.weatherTrigger}</span>
                          <span className="font-bold text-white block">{alt.name}</span>
                          <p className="text-[11px] text-slate-300 font-light leading-normal">{alt.description}</p>
                          <span className="text-[10px] text-slate-400 block mt-1.5">Fee: {alt.cost} &middot; Loc: {alt.location}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Local Emergency contact card */}
                <div className="bg-rose-50 border border-rose-100 rounded-2xl p-5 space-y-4">
                  <h3 className="font-display font-bold text-xs text-rose-800 uppercase tracking-wider">🚨 Local Emergency Numbers</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="bg-white border border-rose-100 rounded-xl p-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Police Emergency</span>
                      <span className="font-mono font-bold text-rose-700 text-sm">{trip.localGuide?.emergencyContacts.police}</span>
                    </div>
                    <div className="bg-white border border-rose-100 rounded-xl p-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Ambulance / Medical</span>
                      <span className="font-mono font-bold text-rose-700 text-sm">{trip.localGuide?.emergencyContacts.medical}</span>
                    </div>
                    <div className="bg-white border border-rose-100 rounded-xl p-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Tourist Hotline</span>
                      <span className="font-mono font-bold text-rose-700 text-sm">{trip.localGuide?.emergencyContacts.touristHotline}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'weather' && (
              <motion.div 
                key="weather-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white p-6 md:p-8 rounded-2xl border border-slate-100 space-y-6 shadow-xs"
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <span className="text-[11px] uppercase tracking-[0.3em] font-bold text-emerald-600 mb-1 block">Live Updates</span>
                    <h2 className="text-3xl font-display font-bold text-slate-900">Weather &amp; 7-Day Forecast</h2>
                    <p className="text-xs text-slate-500 mt-1">Real-time weather reports and forecasts for {trip.destination}.</p>
                  </div>
                  
                  <button
                    onClick={() => setUseFahrenheit(!useFahrenheit)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-xs font-semibold rounded-xl text-slate-800 transition-all cursor-pointer shadow-xs"
                  >
                    Display in {useFahrenheit ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
                  </button>
                </div>

                {weatherLoading ? (
                  <div className="flex flex-col items-center justify-center p-12 text-center space-y-3">
                    <RefreshCw className="w-7 h-7 text-emerald-600 animate-spin" />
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
                      <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
                        <div className="text-center md:text-left space-y-1">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Current Weather</span>
                          <div className="flex items-center justify-center md:justify-start gap-3">
                            <span className="text-4xl">{getWeatherCondition(weatherData.current.weatherCode).icon}</span>
                            <span className="text-3xl font-bold font-mono text-slate-800">
                              {formatTemp(weatherData.current.temp)}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-600">
                            {getWeatherCondition(weatherData.current.weatherCode).text}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 bg-white p-3.5 rounded-xl border border-slate-100 justify-center md:justify-start">
                          <Thermometer className="w-5 h-5 text-rose-500 shrink-0" />
                          <div className="text-left">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block leading-none mb-0.5">Humidity / Precip</span>
                            <span className="text-xs font-semibold font-mono text-slate-800">{weatherData.current.precipitation}%</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 bg-white p-3.5 rounded-xl border border-slate-100 justify-center md:justify-start">
                          <Wind className="w-5 h-5 text-teal-600 shrink-0" />
                          <div className="text-left">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block leading-none mb-0.5">Wind Speed</span>
                            <span className="text-xs font-semibold font-mono text-slate-800">{weatherData.current.windSpeed} km/h</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 bg-white p-3.5 rounded-xl border border-slate-100 justify-center md:justify-start">
                          <CloudRain className="w-5 h-5 text-blue-500 shrink-0" />
                          <div className="text-left">
                            <span className="text-[10px] text-slate-400 font-bold uppercase block leading-none mb-0.5">Condition Code</span>
                            <span className="text-xs font-semibold font-mono text-slate-800">WMO {weatherData.current.weatherCode}</span>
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
                      <h3 className="font-display font-bold text-lg text-slate-800 flex items-center gap-2">
                        🗓️ Extended 7-Day Outlook
                      </h3>
                      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden divide-y divide-slate-100 shadow-xs">
                        {weatherData.forecast.map((day, idx) => {
                          const cond = getWeatherCondition(day.weatherCode);
                          const dateObj = new Date(day.date);
                          const dayLabel = dateObj.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
                          return (
                            <div key={idx} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:bg-slate-50/50 transition-colors">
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

                                <div className="flex gap-4 items-center bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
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
                  <div className="text-center p-8 bg-slate-50 rounded-xl text-slate-400 text-xs border border-slate-100">
                    Select an active trip to see weather details.
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
