import { UsageRecentEvent } from '../../types/user';

type SessionTimelineProps = {
    events: UsageRecentEvent[];
};

const getEventIcon = (eventName: string) => {
    const normalized = eventName.toLowerCase();
    if (normalized.includes('login')) return '🔓';
    if (normalized.includes('page view')) return '📄';
    if (normalized.includes('pricing')) return '💲';
    if (normalized.includes('checkout started')) return '🛒';
    if (normalized.includes('checkout completed')) return '✅';
    if (normalized.includes('power query')) return '🔍';
    if (normalized.includes('bol')) return '📦';
    if (normalized.includes('workflow')) return '🧩';
    return '🟦';
};

const getEventColor = (eventName: string) => {
    const normalized = eventName.toLowerCase();
    if (normalized.includes('login')) return 'bg-emerald-100 text-emerald-600 border-emerald-200';
    if (normalized.includes('checkout completed')) return 'bg-green-100 text-green-600 border-green-200';
    if (normalized.includes('checkout started')) return 'bg-blue-100 text-blue-600 border-blue-200';
    if (normalized.includes('pricing')) return 'bg-amber-100 text-amber-600 border-amber-200';
    if (normalized.includes('power query')) return 'bg-purple-100 text-purple-600 border-purple-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
};

const getPropertySummary = (properties: Record<string, unknown>) => {
    if (properties.url) return properties.url as string;
    if (properties.path) return properties.path as string;
    if (properties.query) return `Search: ${properties.query}`;
    if (properties.search) return `Search: ${properties.search}`;
    return null;
};

export default function SessionTimeline({ events }: SessionTimelineProps) {
    if (!events?.length) {
        return (
            <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.7s' }}>
                <h2 className="text-xl font-bold text-slate-900 mb-3">Session Timeline</h2>
                <p className="mt-4 text-sm text-slate-500">
                    No events recorded for this user yet.
                </p>
            </section>
        );
    }

    return (
        <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.7s' }}>
            <div className="flex items-center justify-between gap-4 mb-6">
                <h2 className="text-xl font-bold text-slate-900">Session Timeline</h2>
                <span className="text-sm font-medium text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                    {events.length} Events
                </span>
            </div>

            <div className="relative pl-4 border-l-2 border-slate-100 space-y-8 ml-2">
                {events.map((event, index) => {
                    const icon = getEventIcon(event.event_name);
                    const colorClass = getEventColor(event.event_name);
                    const summary = getPropertySummary(event.properties);

                    return (
                        <div key={`${event.ts}-${index}`} className="relative group">
                            {/* Timeline Dot */}
                            <div className={`absolute -left-[25px] top-1 h-4 w-4 rounded-full border-2 border-white shadow-sm ${colorClass.split(' ')[0].replace('bg-', 'bg-')} ring-4 ring-white`}></div>

                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4 p-4 rounded-xl border border-transparent hover:border-slate-200 hover:bg-slate-50/50 transition-all duration-200 -mt-3 -ml-2">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-lg" role="img" aria-label={event.event_name}>{icon}</span>
                                        <h3 className="font-bold text-slate-900">{event.event_name}</h3>
                                    </div>

                                    {summary && (
                                        <p className="text-sm text-slate-600 font-mono bg-slate-100/50 inline-block px-2 py-1 rounded mt-1 break-all">
                                            {summary}
                                        </p>
                                    )}

                                    <div className="mt-2 flex flex-wrap gap-2">
                                        {Object.entries(event.properties).map(([key, value]) => {
                                            if (['url', 'path', 'query', 'search'].includes(key)) return null;
                                            if (typeof value === 'object') return null;
                                            return (
                                                <span key={key} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                                    {key}: {String(value)}
                                                </span>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-0 text-xs text-slate-400 whitespace-nowrap mt-2 sm:mt-0">
                                    <span className="font-mono font-medium text-slate-500">{event.ts}</span>
                                    {event.ip && (
                                        <span className="flex items-center gap-1">
                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                            {event.ip}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
