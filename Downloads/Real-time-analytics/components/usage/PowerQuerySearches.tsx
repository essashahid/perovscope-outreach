'use client';

import { useState } from 'react';
import { UsageRecentEvent } from '../../types/user';

type PowerQuerySearchesProps = {
  events: UsageRecentEvent[];
};

export default function PowerQuerySearches({ events }: PowerQuerySearchesProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Filter for Power Query Search events
  const powerQueryEvents = events.filter(
    (event) => event.event_name === 'Power Query Search'
  );

  if (powerQueryEvents.length === 0) {
    return null;
  }

  return (
    <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-amber-400 to-orange-600">
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Power Query Searches</h3>
            <p className="text-sm text-slate-500">
              {powerQueryEvents.length} search{powerQueryEvents.length !== 1 ? 'es' : ''} found
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors font-semibold text-sm"
        >
          {isExpanded ? (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
              Hide
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
              View All
            </>
          )}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-4 space-y-3 max-h-96 overflow-y-auto">
          {powerQueryEvents.map((event, index) => (
            <div
              key={`${event.ts}-${index}`}
              className="rounded-lg border border-amber-100 bg-amber-50/50 p-4 hover:bg-amber-100/50 transition-colors"
            >
              <div className="flex items-start justify-between gap-4 mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-amber-700 bg-amber-200 px-2 py-1 rounded">
                      Power Query Search
                    </span>
                    {event.ip && (
                      <span className="text-xs text-slate-500">IP: {event.ip}</span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-slate-600">{event.ts}</p>
                </div>
              </div>
              {Object.keys(event.properties || {}).length > 0 && (
                <div className="mt-3 pt-3 border-t border-amber-200">
                  <details className="group">
                    <summary className="text-xs font-semibold text-amber-700 cursor-pointer hover:text-amber-800">
                      View Properties
                    </summary>
                    <pre className="mt-2 text-xs bg-slate-900 text-slate-100 p-3 rounded overflow-x-auto">
                      {JSON.stringify(event.properties, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}


