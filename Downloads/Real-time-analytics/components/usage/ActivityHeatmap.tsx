import type { HeatmapRow } from '../../lib/usageTransforms';

type ActivityHeatmapProps = {
  rows: HeatmapRow[];
};

const colorForCount = (count: number) => {
  if (count === 0) return 'bg-slate-100';
  if (count <= 2) return 'bg-emerald-200';
  if (count <= 5) return 'bg-emerald-300';
  if (count <= 10) return 'bg-emerald-400';
  return 'bg-emerald-500 shadow-sm';
};

export default function ActivityHeatmap({ rows }: ActivityHeatmapProps) {
  const columns = rows[0]?.cells.length ?? 0;

  return (
    <section className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 animate-fadeIn" style={{ animationDelay: '0.5s' }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">Activity Intensity</h2>
          <p className="text-sm text-slate-500">
            Last {columns} days of engagement (Mon–Sun).
          </p>
        </div>
      </div>
      <div className="overflow-x-auto pb-2">
        <div className="inline-flex">
          <div className="mr-3 flex flex-col gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 pt-1">
            {rows.map((row) => (
              <span key={row.label} className="h-8 leading-8">
                {row.label}
              </span>
            ))}
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: columns }).map((_, columnIndex) => (
              <div key={`col-${columnIndex}`} className="flex flex-col gap-2">
                {rows.map((row) => {
                  const cell = row.cells[columnIndex];
                  return (
                    <div
                      key={cell?.date ?? `${row.label}-${columnIndex}`}
                      className={`h-8 w-8 rounded-md ${colorForCount(cell?.count ?? 0)} transition-all duration-200 hover:scale-110 hover:shadow-md cursor-default`}
                      title={`${cell?.date ?? 'Unknown'}: ${cell?.count ?? 0} events`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}



