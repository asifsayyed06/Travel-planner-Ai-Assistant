/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, Sparkles, MapPin, Calendar, Wallet, Users, Compass, 
  HelpCircle, RefreshCw, AlertCircle, Info, ChevronRight, Check
} from 'lucide-react';
import { TravelPreferences, DestinationSuggestion, ChatMessage, Trip } from '../types';

interface ChatInterfaceProps {
  onTripCreated: (trip: Trip) => void;
  savedPreferences?: TravelPreferences;
}

// Visual color theme constants
const ACCENT_COLOR = "#D46A4B"; // Terracotta
const DARK_ACCENT = "#1A1A1A"; // Charcoal

// Preset options for high-quality quick chips
const STYLES = ['Adventure', 'Culture', 'Relaxation', 'Food & Dining', 'History', 'Nature', 'Luxury', 'Backpacking'];
const COMPANIONS = ['Solo', 'Couple', 'Family (Kids)', 'Group of Friends'];
const BUDGETS = [
  { value: 'budget', label: 'Budget ($)', desc: 'Hostels, public transport, street eats' },
  { value: 'mid-range', label: 'Mid-Range ($$)', desc: 'Comfortable hotels, private guides, standard dinners' },
  { value: 'luxury', label: 'Luxury ($$$)', desc: '5-star boutique hotels, fine culinary venues, private transits' }
];
const CLIMATES = ['Hot / Tropical', 'Moderate / Pleasant', 'Cool / Mountainous', 'Cold / Winter', 'Any Climate'];

// High quality curated Unsplash photography links for destinations
const getDestinationImage = (name: string) => {
  const normalized = name.toLowerCase();
  if (normalized.includes('kyoto') || normalized.includes('japan')) {
    return 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=800&q=80'; // Kyoto pagoda
  }
  if (normalized.includes('tokyo')) {
    return 'https://images.unsplash.com/photo-1540959733332-eab4deceeaf7?auto=format&fit=crop&w=800&q=80'; // Tokyo skyline
  }
  if (normalized.includes('costa rica') || normalized.includes('jungle')) {
    return 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=800&q=80'; // Jungle resort
  }
  if (normalized.includes('paris') || normalized.includes('france')) {
    return 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80'; // Eiffel Tower
  }
  if (normalized.includes('rome') || normalized.includes('italy')) {
    return 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=80'; // Colosseum
  }
  if (normalized.includes('london') || normalized.includes('uk') || normalized.includes('england')) {
    return 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=80'; // Big Ben
  }
  if (normalized.includes('bali') || normalized.includes('indonesia')) {
    return 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80'; // Bali temple
  }
  if (normalized.includes('hawaii') || normalized.includes('honolulu')) {
    return 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80'; // Beach sunset
  }
  if (normalized.includes('iceland') || normalized.includes('reykjavik')) {
    return 'https://images.unsplash.com/photo-1504893524553-ac55fce69cbf?auto=format&fit=crop&w=800&q=80'; // Northern lights
  }
  return 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=800&q=80'; // Desert highway
};

export default function ChatInterface({ onTripCreated, savedPreferences }: ChatInterfaceProps) {
  const [activeTab, setActiveTab] = useState<'wizard' | 'chat'>('wizard');
  const [preferences, setPreferences] = useState<TravelPreferences>(savedPreferences || {
    timeline: '5 Days',
    dates: 'September (Autumn)',
    budgetRange: 'mid-range',
    companions: 'Solo',
    style: ['Culture', 'History'],
    interests: [],
    mobility: 'None',
    climatePreference: 'Moderate / Pleasant',
    currentLocation: 'New York, USA'
  });

  // Chat conversation state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Suggested destinations states
  const [suggestions, setSuggestions] = useState<DestinationSuggestion[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  // Selected destination and build status
  const [selectedDestId, setSelectedDestId] = useState<string | null>(null);
  const [isBuildingItinerary, setIsBuildingItinerary] = useState(false);
  const [buildingStepMsg, setBuildingStepMsg] = useState('');

  // Initial greeting message when Chat tab is selected
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          sender: 'assistant',
          text: `👋 Welcome! I am your AI Travel Consultant. Let's design an extraordinary journey.

To formulate custom suggestions, could you share details about:
1. **Your Destination Preferences / Region** (or let me suggest one)
2. **Timeline / Length**
3. **Preferred Budget Class** (Budget, Mid-range, Luxury)
4. **Primary Interests** (adventure, relaxation, fine dining, or architecture)

You may also use the **Quick Planner Wizard** to specify all attributes instantly!`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }
  }, [messages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Form input change helpers
  const handlePrefChange = (key: keyof TravelPreferences, value: any) => {
    setPreferences(prev => ({ ...prev, [key]: value }));
  };

  const toggleStyle = (style: string) => {
    setPreferences(prev => {
      const styles = prev.style.includes(style) 
        ? prev.style.filter(s => s !== style) 
        : [...prev.style, style];
      return { ...prev, style: styles };
    });
  };

  // Conversational message submission
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!userInput.trim() || isSending) return;

    const userMsg: ChatMessage = {
      id: Math.random().toString(36).substr(2, 9),
      sender: 'user',
      text: userInput,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setUserInput('');
    setIsSending(true);

    try {
      const systemInstruction = `You are a professional travel planning expert designed with an Editorial Aesthetic tone.
Refine the user's travel preferences (timeline, budget class, companions, styles, and interests).
Be highly structured, warm, and precise. Avoid casual jargon; speak like a luxury concierge or guidebook editor.
Once they specify their interest, encourage them to click "Find Perfect Destinations" to generate beautiful visual cards.`;

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMsg],
          systemInstruction
        })
      });

      const data = await response.json();
      if (response.ok) {
        setMessages(prev => [...prev, {
          id: Math.random().toString(36).substr(2, 9),
          sender: 'assistant',
          text: data.text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }]);
      } else {
        throw new Error(data.error || 'Server connection error');
      }
    } catch (err: any) {
      setMessages(prev => [...prev, {
        id: Math.random().toString(36).substr(2, 9),
        sender: 'assistant',
        text: `⚠️ **Notice:** ${err.message || 'Unable to connect to AI.'} Please verify your GEMINI_API_KEY.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setIsSending(false);
    }
  };

  // Curate destinations
  const fetchDestinations = async () => {
    setIsLoadingSuggestions(true);
    setSuggestError(null);
    setSuggestions([]);
    setSelectedDestId(null);

    try {
      const response = await fetch('/api/generate-destinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences })
      });

      const data = await response.json();
      if (response.ok) {
        setSuggestions(data);
      } else {
        throw new Error(data.error || 'Failed to suggestion destinations');
      }
    } catch (err: any) {
      console.error(err);
      setSuggestError(err.message || 'Failed to contact travel model. Please confirm GEMINI_API_KEY is configured.');
    } finally {
      setIsLoadingSuggestions(false);
    }
  };

  // Build full package
  const buildFullItinerary = async (destinationName: string) => {
    setIsBuildingItinerary(true);
    setBuildingStepMsg('Analyzing regional landmarks...');
    
    const steps = [
      setTimeout(() => setBuildingStepMsg('Formulating day-by-day sequence...'), 2000),
      setTimeout(() => setBuildingStepMsg('Locating artisanal dining & bistros...'), 4000),
      setTimeout(() => setBuildingStepMsg('Calculating precise itemized pricing tiers...'), 6000),
      setTimeout(() => setBuildingStepMsg('Synthesizing climate-appropriate checklist...'), 8500),
      setTimeout(() => setBuildingStepMsg('Formatting safety and emergency guides...'), 10500)
    ];

    try {
      const response = await fetch('/api/generate-itinerary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: destinationName,
          preferences
        })
      });

      const data = await response.json();
      if (response.ok) {
        const newTrip: Trip = {
          id: Math.random().toString(36).substr(2, 9),
          destination: destinationName,
          createdAt: new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }),
          preferences,
          suggestions,
          selectedSuggestionId: selectedDestId || undefined,
          itinerary: data.itinerary,
          budget: data.budget,
          packingList: data.packingList.map((p: any, idx: number) => ({
            id: `item-${idx}`,
            name: p.name,
            category: p.category,
            packed: false,
            notes: p.notes
          })),
          localGuide: data.localGuide,
          alternativeActivities: data.alternativeActivities,
          trackedExpenses: []
        };

        await fetch('/api/trips', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newTrip)
        });

        onTripCreated(newTrip);
      } else {
        throw new Error(data.error || 'Failed to build itinerary package');
      }
    } catch (err: any) {
      alert(`Generation Failed: ${err.message || 'Please check connection.'}`);
    } finally {
      steps.forEach(clearTimeout);
      setIsBuildingItinerary(false);
      setBuildingStepMsg('');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT FORM/CHAT CONTROLLER */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-[#1A1A1A]/10 shadow-xs overflow-hidden flex flex-col min-h-[620px]">
        {/* Tab Selection (Editorial Styling) */}
        <div className="flex border-b border-[#1A1A1A]/10 p-2 bg-[#EAE8E3]/20">
          <button 
            onClick={() => setActiveTab('wizard')}
            className={`flex-1 py-3 px-4 rounded-xl text-xs uppercase tracking-wider font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'wizard' 
                ? 'bg-[#1A1A1A] text-white shadow-xs' 
                : 'text-slate-500 hover:text-[#1A1A1A] hover:bg-white/40'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Quick Wizard
          </button>
          <button 
            onClick={() => setActiveTab('chat')}
            className={`flex-1 py-3 px-4 rounded-xl text-xs uppercase tracking-wider font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'chat' 
                ? 'bg-[#1A1A1A] text-white shadow-xs' 
                : 'text-slate-500 hover:text-[#1A1A1A] hover:bg-white/40'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Concierge Chat
          </button>
        </div>

        {/* TAB 1: FORM WIZARD */}
        {activeTab === 'wizard' && (
          <div className="p-6 flex-1 flex flex-col justify-between space-y-5 overflow-y-auto max-h-[580px] scrollbar-thin">
            <div className="space-y-4">
              {/* Timeline & Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#D46A4B]" />
                    Timeline
                  </label>
                  <input 
                    type="text" 
                    value={preferences.timeline}
                    onChange={(e) => handlePrefChange('timeline', e.target.value)}
                    placeholder="e.g. 5 Days"
                    className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/10 text-xs focus:outline-[#1A1A1A] focus:bg-white bg-slate-50/50"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#D46A4B]" />
                    Preferred Dates
                  </label>
                  <input 
                    type="text" 
                    value={preferences.dates}
                    onChange={(e) => handlePrefChange('dates', e.target.value)}
                    placeholder="e.g. September"
                    className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/10 text-xs focus:outline-[#1A1A1A] focus:bg-white bg-slate-50/50"
                  />
                </div>
              </div>

              {/* Location & Companions */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50 mb-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#D46A4B]" />
                    Starting From
                  </label>
                  <input 
                    type="text" 
                    value={preferences.currentLocation}
                    onChange={(e) => handlePrefChange('currentLocation', e.target.value)}
                    placeholder="e.g. London"
                    className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/10 text-xs focus:outline-[#1A1A1A] focus:bg-white bg-slate-50/50"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50 mb-1 flex items-center gap-1">
                    <Users className="w-3 h-3 text-[#D46A4B]" />
                    Companions
                  </label>
                  <select 
                    value={preferences.companions}
                    onChange={(e) => handlePrefChange('companions', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/10 text-xs bg-white focus:outline-[#1A1A1A]"
                  >
                    {COMPANIONS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              {/* Budget selector */}
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50 mb-2 flex items-center gap-1">
                  <Wallet className="w-3 h-3 text-[#D46A4B]" />
                  Budget Class
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {BUDGETS.map(tier => {
                    const active = preferences.budgetRange === tier.value;
                    return (
                      <button
                        key={tier.value}
                        type="button"
                        onClick={() => handlePrefChange('budgetRange', tier.value)}
                        className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between min-h-[90px] ${
                          active 
                            ? 'border-[#1A1A1A] bg-[#EAE8E3]/20 shadow-xs' 
                            : 'border-[#1A1A1A]/10 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`text-xs font-bold ${active ? 'text-[#D46A4B]' : 'text-slate-800'}`}>
                          {tier.label}
                        </span>
                        <span className="text-[10px] text-slate-400 leading-normal line-clamp-2">
                          {tier.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Climate preferences */}
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50 mb-1 flex items-center gap-1">
                  <HelpCircle className="w-3 h-3 text-[#D46A4B]" />
                  Climate Preference
                </label>
                <select 
                  value={preferences.climatePreference}
                  onChange={(e) => handlePrefChange('climatePreference', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/10 text-xs bg-white focus:outline-[#1A1A1A]"
                >
                  {CLIMATES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {/* Travel style selection */}
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50 mb-2 flex items-center gap-1">
                  <Compass className="w-3 h-3 text-[#D46A4B]" />
                  Travel Style (Select multiple)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STYLES.map(style => {
                    const selected = preferences.style.includes(style);
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => toggleStyle(style)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                          selected 
                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white' 
                            : 'bg-white border-[#1A1A1A]/10 text-slate-600 hover:border-[#1A1A1A]/30'
                        }`}
                      >
                        {style}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Physical Constraints */}
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50 mb-1 flex items-center gap-1">
                  <Info className="w-3 h-3 text-[#D46A4B]" />
                  Mobility / Accessibility Needs
                </label>
                <input 
                  type="text" 
                  value={preferences.mobility}
                  onChange={(e) => handlePrefChange('mobility', e.target.value)}
                  placeholder="e.g. Avoid steep stairs, wheelchair-friendly"
                  className="w-full px-3 py-2 rounded-lg border border-[#1A1A1A]/10 text-xs focus:outline-[#1A1A1A]"
                />
              </div>
            </div>

            <button
              onClick={fetchDestinations}
              disabled={isLoadingSuggestions}
              className="w-full bg-[#1A1A1A] hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-3 px-4 rounded-xl text-xs uppercase tracking-widest shadow-xs transition-all flex items-center justify-center gap-2 group cursor-pointer"
            >
              {isLoadingSuggestions ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Curation in Progress...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 group-hover:scale-110 transition-transform text-[#D46A4B]" />
                  Analyze Perfect Venues
                </>
              )}
            </button>
          </div>
        )}

        {/* TAB 2: CONCIERGE CHAT */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col justify-between h-[520px]">
            <div className="flex-1 p-4 overflow-y-auto space-y-4 max-h-[440px] scrollbar-thin bg-[#EAE8E3]/10">
              {messages.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed ${
                    m.sender === 'user' 
                      ? 'bg-[#1A1A1A] text-white rounded-tr-none' 
                      : 'bg-white text-slate-800 border border-[#1A1A1A]/5 rounded-tl-none shadow-xs whitespace-pre-line'
                  }`}>
                    {m.text}
                  </div>
                  <span className="text-[9px] text-slate-400 mt-0.5 px-1 font-mono">{m.timestamp}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="p-3 border-t border-[#1A1A1A]/10 bg-white flex gap-2">
              <input
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                placeholder="Express travel style preference..."
                disabled={isSending}
                className="flex-1 px-4 py-2.5 rounded-xl border border-[#1A1A1A]/10 text-xs focus:outline-[#1A1A1A]"
              />
              <button
                type="submit"
                disabled={!userInput.trim() || isSending}
                className="bg-[#1A1A1A] hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-400 text-white p-2.5 rounded-xl transition-all flex items-center justify-center cursor-pointer"
              >
                {isSending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* RIGHT PREVIEW / RESULTS */}
      <div className="lg:col-span-7 flex flex-col gap-6">
        <AnimatePresence mode="wait">
          {isBuildingItinerary ? (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="bg-[#1A1A1A] text-white rounded-2xl p-8 shadow-xs border border-slate-800 flex flex-col items-center justify-center text-center space-y-6 min-h-[450px]"
            >
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-2 border-slate-700 border-t-[#D46A4B] animate-spin flex items-center justify-center" />
                <Sparkles className="w-6 h-6 text-[#D46A4B] absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 animate-pulse" />
              </div>
              <div className="space-y-2">
                <h3 className="font-serif text-2xl italic">Authoring Editorial Portfolio</h3>
                <p className="text-slate-400 text-xs font-mono tracking-wide h-6">{buildingStepMsg}</p>
              </div>
              <p className="text-[10px] text-slate-500 max-w-sm leading-relaxed">
                We are custom mapping real landmark coordinates, packing checklists, day schedules, backup guides, and exchange rates.
              </p>
            </motion.div>
          ) : suggestions.length > 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-serif font-bold text-slate-800 flex items-center gap-2">
                    🌍 Curated Publication Recommendations
                  </h2>
                  <p className="text-[11px] text-slate-400">Choose a recommended destination below to write your detailed travel package.</p>
                </div>
                <button 
                  onClick={fetchDestinations} 
                  className="text-xs text-[#D46A4B] font-bold tracking-wider uppercase hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Re-curate
                </button>
              </div>

              {/* Suggestions Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {suggestions.map((dest) => {
                  const isSelected = selectedDestId === dest.id;
                  return (
                    <motion.div
                      key={dest.id}
                      onClick={() => setSelectedDestId(dest.id)}
                      className={`rounded-2xl border transition-all overflow-hidden flex flex-col cursor-pointer bg-white group ${
                        isSelected 
                          ? 'ring-2 ring-[#D46A4B] border-transparent' 
                          : 'border-[#1A1A1A]/10 hover:border-[#1A1A1A]/30'
                      }`}
                    >
                      {/* Card Header with beautiful unsplash thumbnail */}
                      <div className="h-40 overflow-hidden relative bg-slate-900">
                        <img 
                          src={getDestinationImage(dest.name)} 
                          alt={dest.name} 
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                        <div className="absolute bottom-3 left-4 right-4 text-white">
                          <span className="text-[9px] uppercase font-bold tracking-widest bg-[#D46A4B] px-2 py-0.5 rounded text-white">
                            {dest.bestTime}
                          </span>
                          <h3 className="font-serif italic text-xl mt-1 tracking-tight">{dest.name}</h3>
                        </div>
                      </div>

                      {/* Card Content Details */}
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3.5">
                        <div className="space-y-2.5 text-xs text-slate-600">
                          <p className="italic font-serif leading-relaxed text-slate-800">
                            "{dest.whyFits}"
                          </p>
                          
                          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[10px] text-slate-500 font-mono">
                            <div>
                              <span className="font-bold text-[#1A1A1A] block uppercase text-[9px]">Est. Cost:</span>
                              {dest.costRange}
                            </div>
                            <div>
                              <span className="font-bold text-[#1A1A1A] block uppercase text-[9px]">Weather:</span>
                              {dest.weather}
                            </div>
                          </div>

                          <div className="pt-1 text-[10px] text-slate-500 font-mono">
                            <span className="font-bold text-[#1A1A1A] uppercase text-[9px] block">Visa Rule:</span>
                            {dest.visa}
                          </div>

                          <div className="pt-1 text-[10px] text-slate-500 font-mono">
                            <span className="font-bold text-[#1A1A1A] uppercase text-[9px] block">Why choose vs alternatives:</span>
                            <span className="text-slate-600 font-sans leading-normal">{dest.whyLikeVsAlternative}</span>
                          </div>
                        </div>

                        {isSelected && (
                          <motion.button
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              buildFullItinerary(dest.name);
                            }}
                            className="w-full mt-2 bg-[#1A1A1A] hover:bg-slate-800 text-white text-[10px] uppercase tracking-widest font-bold py-2.5 px-4 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#D46A4B]" />
                            Generate Itinerary Package
                          </motion.button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          ) : suggestError ? (
            <div className="bg-rose-50 border border-rose-100 rounded-2xl p-6 text-center space-y-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center mx-auto text-rose-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="font-medium text-rose-900 text-sm">Concierge Connection Alert</h4>
                <p className="text-xs text-rose-600 max-w-md mx-auto leading-relaxed">
                  {suggestError}
                </p>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-[#1A1A1A]/10 bg-[#EAE8E3]/20 rounded-2xl p-12 text-center flex flex-col items-center justify-center min-h-[450px]">
              <div className="w-14 h-14 rounded-full bg-[#EAE8E3]/50 flex items-center justify-center text-slate-400 mb-4">
                <Compass className="w-6 h-6 text-[#D46A4B] animate-pulse" />
              </div>
              <h3 className="font-serif italic text-lg text-slate-700">Dossier suggestions will manifest here</h3>
              <p className="text-slate-400 text-xs max-w-xs mt-1.5 leading-relaxed">
                Utilize the quick form questionnaire or write with our consultant on the left to filter the ideal travel catalog locations.
              </p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
