import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LineSeriesPoint } from '../../lib/usageTransforms';

type LineChartEventsProps = {
  data: LineSeriesPoint[];
  events: string[];
};

const colors = [
  '#0f172a',
  '#0ea5e9',
  '#6366f1',
  '#f97316',
  '#22c55e',
  '#e11d48',
  '#c026d3',
  '#14b8a6',
];

export default function LineChartEvents({ data, events }: LineChartEventsProps) {
  if (!data.length || !events.length) {
    return (
      <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.4s' }}>
        <h2 className="text-xl font-bold text-slate-900 mb-3">Activity Over Time</h2>
        <p className="text-sm text-slate-500">No activity recorded in the last 30 days.</p>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.4s' }}>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Activity Over Time</h2>
        <p className="text-sm text-slate-500 mt-1">Daily event trends</p>
      </div>
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="date"
              stroke="#94a3b8"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              dy={10}
            />
            <YAxis
              stroke="#94a3b8"
              allowDecimals={false}
              fontSize={12}
              tickLine={false}
              axisLine={false}
              dx={-10}
            />
            <Tooltip
              contentStyle={{
                borderRadius: '12px',
                border: 'none',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                padding: '12px'
              }}
              cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }}
            />
            <Legend
              verticalAlign="top"
              height={36}
              iconType="circle"
              formatter={(value) => <span className="text-sm font-medium text-slate-600 ml-1">{value}</span>}
            />
            {events.map((eventName, index) => (
              <Line
                key={eventName}
                type="monotone"
                dataKey={eventName}
                stroke={colors[index % colors.length]}
                strokeWidth={3}
                dot={false}
                activeDot={{ r: 6, strokeWidth: 0 }}
                strokeLinecap="round"
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}



