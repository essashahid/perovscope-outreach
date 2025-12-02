import { NextResponse } from 'next/server';
import { queryClickHouse } from '../../../lib/clickhouse';

// SQL to get top companies from search events
const TOP_COMPANIES_SQL = `
SELECT
    JSONExtractString(properties, 'company_name') AS name,
    count() AS count
FROM events
WHERE event_name IN ('Power Query Search', 'Company Search Query')
  AND JSONExtractString(properties, 'company_name') != ''
  AND ts >= now() - INTERVAL 90 DAY
GROUP BY name
ORDER BY count DESC
LIMIT 10
`;

// SQL to get top suppliers from search events
const TOP_SUPPLIERS_SQL = `
SELECT
    JSONExtractString(properties, 'supplier_name') AS name,
    count() AS count
FROM events
WHERE event_name = 'Supplier Search Query'
  AND JSONExtractString(properties, 'supplier_name') != ''
  AND ts >= now() - INTERVAL 90 DAY
GROUP BY name
ORDER BY count DESC
LIMIT 10
`;

// SQL to get top products from search events
const TOP_PRODUCTS_SQL = `
SELECT
    JSONExtractString(properties, 'product') AS name,
    count() AS count
FROM events
WHERE event_name = 'Product Search Query'
  AND JSONExtractString(properties, 'product') != ''
  AND ts >= now() - INTERVAL 90 DAY
GROUP BY name
ORDER BY count DESC
LIMIT 10
`;

type SearchInsightRow = {
    name: string;
    count: number | string;
};

const toNumber = (value: number | string) =>
    typeof value === 'number' ? value : Number(value ?? 0);

// Helper to normalize names (trim, titlecase)
const normalizeName = (name: string): string => {
    return name
        .trim()
        .toLowerCase()
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
};

export async function GET() {
    try {
        const [companiesRows, suppliersRows, productsRows] = await Promise.all([
            queryClickHouse(TOP_COMPANIES_SQL),
            queryClickHouse(TOP_SUPPLIERS_SQL),
            queryClickHouse(TOP_PRODUCTS_SQL),
        ]);

        const top_companies = (companiesRows as SearchInsightRow[]).map((row) => ({
            name: normalizeName(row.name),
            count: toNumber(row.count),
        }));

        const top_suppliers = (suppliersRows as SearchInsightRow[]).map((row) => ({
            name: normalizeName(row.name),
            count: toNumber(row.count),
        }));

        const top_products = (productsRows as SearchInsightRow[]).map((row) => ({
            name: normalizeName(row.name),
            count: toNumber(row.count),
        }));

        return NextResponse.json({
            top_companies,
            top_suppliers,
            top_products,
        });
    } catch (error) {
        console.error('Failed to fetch search insights', error);
        return NextResponse.json(
            { error: 'Failed to fetch search insights.' },
            { status: 500 },
        );
    }
}
