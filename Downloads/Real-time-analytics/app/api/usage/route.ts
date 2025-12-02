import { NextRequest, NextResponse } from 'next/server';
import { queryClickHouse } from '../../../lib/clickhouse';

const SUMMARY_SQL = `
SELECT
    email_lc AS email,
    count() AS total_events,
    countIf(event_name = 'Login') AS logins,
    countIf(event_name = 'Power Query Search') AS power_query_searches,
    countIf(event_name = 'BOL Viewed') AS bol_views,
    min(ts) AS first_seen,
    max(ts) AS last_seen
FROM events
WHERE email_lc = lower({email:String})
  AND ts >= now() - INTERVAL 90 DAY
GROUP BY email
`;

const TIMESERIES_SQL = `
SELECT
    toDate(ts) AS day,
    event_name,
    count() AS events
FROM events
WHERE email_lc = lower({email:String})
  AND ts >= now() - INTERVAL 30 DAY
GROUP BY day, event_name
ORDER BY day ASC, event_name ASC
`;

const RECENT_EVENTS_SQL = `
SELECT
    ts,
    event_name,
    properties,
    ip
FROM events
WHERE email_lc = lower({email:String})
ORDER BY ts DESC
LIMIT 100
`;

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;

type SummaryRow = {
  total_events?: number | string;
  logins?: number | string;
  power_query_searches?: number | string;
  bol_views?: number | string;
  first_seen?: string | null;
  last_seen?: string | null;
};

type TimeseriesRow = {
  day: string;
  event_name: string;
  events: number | string;
};

type RecentEventRow = {
  ts: string;
  event_name: string;
  properties: unknown;
  ip: string | null;
};

const formatDateTime = (value?: string | null) =>
  value ? value.replace(' ', 'T') : null;

const parseProperties = (raw: unknown) => {
  if (raw === null || raw === undefined) {
    return {};
  }

  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }

  if (typeof raw === 'object') {
    return raw;
  }

  return {};
};

const toNumber = (value: number | string | undefined) =>
  typeof value === 'number' ? value : Number(value ?? 0);

export async function GET(request: NextRequest) {
  const email = request.nextUrl.searchParams.get('email')?.trim();

  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { error: 'A valid email query parameter is required.' },
      { status: 400 },
    );
  }

  try {
    const [summaryRows, timeseriesRows, recentRows] = await Promise.all([
      queryClickHouse(SUMMARY_SQL, { email }),
      queryClickHouse(TIMESERIES_SQL, { email }),
      queryClickHouse(RECENT_EVENTS_SQL, { email }),
    ]);

    const summaryRow = (summaryRows?.[0] as SummaryRow | undefined) ?? null;

    const summary = summaryRow
      ? {
          total_events: toNumber(summaryRow.total_events),
          logins: toNumber(summaryRow.logins),
          power_query_searches: toNumber(summaryRow.power_query_searches),
          bol_views: toNumber(summaryRow.bol_views),
          first_seen: formatDateTime(summaryRow.first_seen),
          last_seen: formatDateTime(summaryRow.last_seen),
        }
      : {
          total_events: 0,
          logins: 0,
          power_query_searches: 0,
          bol_views: 0,
          first_seen: null,
          last_seen: null,
        };

    const timeseries = (timeseriesRows as TimeseriesRow[]).map((row) => ({
      day: row.day,
      event_name: row.event_name,
      events: toNumber(row.events),
    }));

    const recent_events = (recentRows as RecentEventRow[]).map((row) => ({
      ts: row.ts,
      event_name: row.event_name,
      properties: parseProperties(row.properties),
      ip: row.ip,
    }));

    return NextResponse.json({
      email,
      summary,
      timeseries,
      recent_events,
    });
  } catch (error) {
    console.error('Failed to fetch usage data', error);
    return NextResponse.json(
      { error: 'Failed to fetch usage data.' },
      { status: 500 },
    );
  }
}


