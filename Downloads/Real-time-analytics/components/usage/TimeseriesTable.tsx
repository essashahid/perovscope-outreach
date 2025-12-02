import { UsageTimeseriesRow } from '../../types/user';

type TimeseriesTableProps = {
  rows: UsageTimeseriesRow[];
};

export default function TimeseriesTable({ rows }: TimeseriesTableProps) {
  if (!rows?.length) {
    return (
      <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.6s' }}>
        <h2 className="text-xl font-bold text-slate-900 mb-3">Timeseries (30d)</h2>
        <p className="mt-4 text-sm text-slate-500">
          No timeseries data available for this user in the last 30 days.
        </p>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.6s' }}>
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 className="text-xl font-bold text-slate-900">Timeseries (30d)</h2>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-100">
        <table className="min-w-full divide-y divide-gray-100 text-left text-sm">
          <thead className="bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-6 py-4 font-bold text-slate-600">Day</th>
              <th className="px-6 py-4 font-bold text-slate-600">Event</th>
              <th className="px-6 py-4 font-bold text-slate-600 text-right">Events</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {rows.map((row, index) => (
              <tr
                key={`${row.day}-${row.event_name}`}
                className="transition-colors hover:bg-slate-50/80 group"
              >
                <td className="px-6 py-4 font-mono text-xs text-slate-500 group-hover:text-slate-700">{row.day}</td>
                <td className="px-6 py-4 font-medium text-slate-900">{row.event_name}</td>
                <td className="px-6 py-4 text-right font-bold text-blue-600">{row.events}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

