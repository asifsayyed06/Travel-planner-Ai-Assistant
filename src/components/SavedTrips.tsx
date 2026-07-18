/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Trip } from '../types';
import { 
  Calendar, MapPin, Trash2, ArrowRight, Compass, Sparkles, Plus, RefreshCw, AlertCircle
} from 'lucide-react';

interface SavedTripsProps {
  onSelectTrip: (trip: Trip) => void;
  onCreateNew: () => void;
}

export default function SavedTrips({ onSelectTrip, onCreateNew }: SavedTripsProps) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch list of saved trips from server
  const fetchTrips = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/trips');
      if (response.ok) {
        const data = await response.json();
        setTrips(data);
      } else {
        throw new Error('Could not retrieve saved travel packages.');
      }
    } catch (err: any) {
      setError(err.message || 'Server error loading saved plans.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTrips();
  }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this travel plan?')) return;

    try {
      const response = await fetch(`/api/trips/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        setTrips(prev => prev.filter(t => t.id !== id));
      } else {
        alert('Failed to delete itinerary package.');
      }
    } catch (err) {
      console.error(err);
      alert('Network failure deleting itinerary.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Visual Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 flex items-center gap-2">
            🎒 Your Planned Journeys
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Access, customize, print, and manage all your generated luxury itineraries in one unified portal.
          </p>
        </div>
        <button
          onClick={onCreateNew}
          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4.5 py-3 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer transition-all shrink-0"
        >
          <Plus className="w-4 h-4" /> Plan A New Trip
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-12 text-center space-y-3">
          <RefreshCw className="w-7 h-7 text-emerald-600 animate-spin" />
          <span className="text-xs text-slate-400">Loading saved plans from server...</span>
        </div>
      ) : error ? (
        <div className="bg-rose-50 border border-rose-100 rounded-2xl p-6 text-center space-y-4 max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center mx-auto text-rose-600">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="font-medium text-rose-900 text-sm">Server Offline / Not Configured</h4>
            <p className="text-xs text-rose-600 leading-relaxed">
              {error}
            </p>
          </div>
          <button 
            onClick={fetchTrips}
            className="px-4 py-2 bg-white border border-rose-200 hover:bg-rose-50 text-xs text-slate-700 font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      ) : trips.length === 0 ? (
        <div className="border border-dashed border-slate-200 bg-slate-50/50 rounded-2xl p-12 text-center flex flex-col items-center justify-center min-h-[300px] max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-slate-100/80 flex items-center justify-center text-slate-400 mb-4">
            <Compass className="w-8 h-8" />
          </div>
          <h3 className="font-display font-medium text-slate-700 text-base">No Saved Travel Packages Found</h3>
          <p className="text-slate-400 text-xs max-w-sm mt-1.5 leading-relaxed">
            Ready to design your dream vacation? Begin by filling out our smart questionnaire or chatting with our travel AI.
          </p>
          <button
            onClick={onCreateNew}
            className="mt-6 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2.5 px-5 rounded-xl transition-all flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" /> Start Planning
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {trips.map((trip) => (
            <motion.div
              key={trip.id}
              onClick={() => onSelectTrip(trip)}
              className="bg-white rounded-2xl border border-slate-100 hover:border-slate-200 shadow-xs hover:shadow-xs p-5 space-y-4 cursor-pointer relative group transition-all"
            >
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-medium">
                  {trip.preferences.timeline} &bull; {trip.preferences.budgetRange}
                </span>
                <h3 className="font-display font-bold text-slate-800 text-lg group-hover:text-emerald-700 transition-colors">
                  {trip.destination}
                </h3>
                <p className="text-[11px] text-slate-400 font-light flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  Season: {trip.preferences.dates}
                </p>
              </div>

              {trip.budget && (
                <div className="pt-3 border-t border-slate-50 text-xs text-slate-500 flex justify-between items-center">
                  <span>Estimated Cost:</span>
                  <span className="font-bold text-emerald-800 text-sm font-mono">${trip.budget.totalEstimated}</span>
                </div>
              )}

              <div className="pt-2 flex justify-between items-center">
                <span className="text-[10px] text-slate-300 font-light">Created {trip.createdAt}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => handleDelete(trip.id, e)}
                    className="p-1.5 text-slate-300 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
                    title="Delete Itinerary"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-emerald-700 font-semibold group-hover:translate-x-1 transition-transform flex items-center gap-0.5">
                    View <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
