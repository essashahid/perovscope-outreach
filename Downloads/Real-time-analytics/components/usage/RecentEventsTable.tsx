import { UsageRecentEvent } from '../../types/user';

type RecentEventsTableProps = {
  events: UsageRecentEvent[];
};

const prettyJson = (value: Record<string, unknown>) =>
  JSON.stringify(value ?? {}, null, 2);

export default function RecentEventsTable({ events }: RecentEventsTableProps) {
  if (!events?.length) {
    return (
      <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.7s' }}>
        <h2 className="text-xl font-bold text-slate-900 mb-3">Recent Events</h2>
        <p className="mt-4 text-sm text-slate-500">
          No events recorded for this user yet.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.7s' }}>
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 className="text-xl font-bold text-slate-900">Recent Events</h2>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-100">
        <table className="min-w-full divide-y divide-gray-100 text-left text-sm">
          <thead className="bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-6 py-4 font-bold text-slate-600">Timestamp</th>
              <th className="px-6 py-4 font-bold text-slate-600">Event</th>
              <th className="px-6 py-4 font-bold text-slate-600">IP</th>
              <th className="px-6 py-4 font-bold text-slate-600">Properties</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {events.map((event) => (
              <tr key={`${event.ts}-${event.event_name}`} className="align-top hover:bg-slate-50/80 transition-colors">
                <td className="px-6 py-4 font-mono text-xs text-slate-500 whitespace-nowrap">{event.ts}</td>
                <td className="px-6 py-4 font-bold text-slate-900">{event.event_name}</td>
                <td className="px-6 py-4 text-slate-500 font-mono text-xs">{event.ip ?? '—'}</td>
                <td className="px-6 py-4">
                  <pre className="whitespace-pre-wrap rounded-lg bg-slate-900 p-4 text-xs font-mono text-slate-100 shadow-inner max-h-40 overflow-y-auto">
                    {prettyJson(event.properties)}
                  </pre>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

