type SearchInsight = {
    name: string;
    count: number;
};

type TopSearchInsightsProps = {
    companies: SearchInsight[];
    suppliers: SearchInsight[];
    products: SearchInsight[];
};

const InsightCard = ({
    title,
    emoji,
    items,
}: {
    title: string;
    emoji: string;
    items: SearchInsight[];
}) => {
    if (!items?.length) {
        return (
            <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                    <span className="text-2xl" role="img" aria-label={title}>{emoji}</span>
                    <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                </div>
                <p className="text-sm text-slate-500">No data available</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 hover:shadow-lg transition-shadow duration-300">
            <div className="flex items-center gap-2 mb-4">
                <span className="text-2xl" role="img" aria-label={title}>{emoji}</span>
                <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
            </div>
            <ol className="space-y-3">
                {items.map((item, index) => (
                    <li key={`${item.name}-${index}`} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-3">
                            <span className="flex-shrink-0 w-6 h-6 bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
                                {index + 1}
                            </span>
                            <span className="font-medium text-slate-900 truncate">{item.name}</span>
                        </div>
                        <span className="text-sm text-slate-500 font-semibold ml-2">{item.count.toLocaleString()}</span>
                    </li>
                ))}
            </ol>
        </div>
    );
};

export default function TopSearchInsights({ companies, suppliers, products }: TopSearchInsightsProps) {
    return (
        <section className="animate-fadeIn" style={{ animationDelay: '0.8s' }}>
            <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-900">Top Search Insights</h2>
                <p className="text-sm text-slate-500 mt-1">Most searched items across the platform (last 90 days)</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <InsightCard title="Most Searched Companies" emoji="🏢" items={companies} />
                <InsightCard title="Most Searched Suppliers" emoji="🏭" items={suppliers} />
                <InsightCard title="Popular Products" emoji="📦" items={products} />
            </div>
        </section>
    );
}
