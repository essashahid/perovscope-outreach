import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from 'recharts';
import type { PieDatum } from '../../lib/usageTransforms';

type PieChartEventsProps = {
  data: PieDatum[];
};

const colors = [
  '#6366f1', // Indigo
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#3b82f6', // Blue
  '#14b8a6', // Teal
  '#f43f5e', // Rose
];

export default function PieChartEvents({ data }: PieChartEventsProps) {
  if (!data.length) {
    return (
      <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.3s' }}>
        <h2 className="text-xl font-bold text-slate-900 mb-3">Event Distribution</h2>
        <p className="text-sm text-slate-500">No events to visualize yet.</p>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.3s' }}>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Event Distribution</h2>
        <p className="text-sm text-slate-500 mt-1">Breakdown of user actions</p>
      </div>
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={5}
              cornerRadius={6}
              label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}
              labelLine={false}
            >
              {data.map((entry, index) => (
                <Cell
                  key={entry.name}
                  fill={colors[index % colors.length]}
                  stroke="white"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: '12px',
                border: 'none',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                padding: '12px'
              }}
            />
            <Legend
              verticalAlign="bottom"
              height={36}
              iconType="circle"
              formatter={(value) => <span className="text-sm font-medium text-slate-600 ml-1">{value}</span>}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}



