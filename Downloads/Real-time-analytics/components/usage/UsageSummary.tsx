import { UsageSummary as UsageSummaryType } from '../../types/user';
import { formatDateTime, formatNumber } from './format';

type UsageSummaryProps = {
  summary: UsageSummaryType;
};

const cards = [
  { key: 'total_events', label: 'Total Events', gradient: 'from-blue-500 to-indigo-600' },
  { key: 'logins', label: 'Logins', gradient: 'from-emerald-400 to-teal-600' },
  { key: 'power_query_searches', label: 'Power Query Searches', gradient: 'from-amber-400 to-orange-600' },
  { key: 'bol_views', label: 'BOL Views', gradient: 'from-pink-500 to-rose-600' },
];

export default function UsageSummary({ summary }: UsageSummaryProps) {
  return (
    <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.2s' }}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-1">
            Usage Summary
          </p>
          <h2 className="text-xl font-bold text-slate-900">
            Engagement Overview
          </h2>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        {cards.map((card, index) => {
          const count = summary[card.key as keyof typeof summary] as number;
          const hasData = count > 0;
          const isClickable = (card.key === 'power_query_searches' || card.key === 'bol_views') && hasData;

          return (
            <div
              key={card.key}
              className={`rounded-xl border border-slate-100 bg-slate-50/50 p-4 transition-all hover:shadow-md hover:bg-white hover:-translate-y-1 ${
                isClickable ? 'cursor-pointer' : ''
              }`}
              style={{ transitionDelay: `${index * 50}ms` }}
              onClick={() => {
                if (isClickable) {
                  const targetId = card.key === 'power_query_searches' ? 'power-query-searches' : 'bol-views';
                  const element = document.getElementById(targetId);
                  if (element) {
                    const offset = 100; // Offset for header
                    const elementPosition = element.getBoundingClientRect().top;
                    const offsetPosition = elementPosition + window.pageYOffset - offset;
                    window.scrollTo({
                      top: offsetPosition,
                      behavior: 'smooth'
                    });
                  }
                }
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {card.label}
                </dt>
                {isClickable && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const targetId = card.key === 'power_query_searches' ? 'power-query-searches' : 'bol-views';
                      const element = document.getElementById(targetId);
                      if (element) {
                        const offset = 100; // Offset for header
                        const elementPosition = element.getBoundingClientRect().top;
                        const offsetPosition = elementPosition + window.pageYOffset - offset;
                        window.scrollTo({
                          top: offsetPosition,
                          behavior: 'smooth'
                        });
                      }
                    }}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1"
                  >
                    View
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}
              </div>
              <dd className={`text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${card.gradient}`}>
                {formatNumber(count)}
              </dd>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-4 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            First Seen
          </span>
          <span className="text-sm font-medium text-slate-900">
            {formatDateTime(summary.first_seen)}
          </span>
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-4 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Last Seen
          </span>
          <span className="text-sm font-medium text-slate-900">
            {formatDateTime(summary.last_seen)}
          </span>
        </div>
      </div>
    </section>
  );
}

