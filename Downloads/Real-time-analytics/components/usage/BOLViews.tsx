'use client';

import { useState } from 'react';
import { UsageRecentEvent } from '../../types/user';

type BOLViewsProps = {
  events: UsageRecentEvent[];
};

export default function BOLViews({ events }: BOLViewsProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Filter for BOL Viewed events (handle different naming variations)
  const bolEvents = events.filter(
    (event) =>
      event.event_name === 'BOL Viewed' ||
      event.event_name === 'BOL_VIEWED' ||
      event.event_name === 'MX BOL Viewed'
  );

  if (bolEvents.length === 0) {
    return null;
  }

  return (
    <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-pink-500 to-rose-600">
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
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">BOL Views</h3>
            <p className="text-sm text-slate-500">
              {bolEvents.length} view{bolEvents.length !== 1 ? 's' : ''} found
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100 transition-colors font-semibold text-sm"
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
          {bolEvents.map((event, index) => (
            <div
              key={`${event.ts}-${index}`}
              className="rounded-lg border border-pink-100 bg-pink-50/50 p-4 hover:bg-pink-100/50 transition-colors"
            >
              <div className="flex items-start justify-between gap-4 mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-pink-700 bg-pink-200 px-2 py-1 rounded">
                      {event.event_name}
                    </span>
                    {event.ip && (
                      <span className="text-xs text-slate-500">IP: {event.ip}</span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-slate-600">{event.ts}</p>
                </div>
              </div>
              {Object.keys(event.properties || {}).length > 0 && (
                <div className="mt-3 pt-3 border-t border-pink-200">
                  <details className="group">
                    <summary className="text-xs font-semibold text-pink-700 cursor-pointer hover:text-pink-800">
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


