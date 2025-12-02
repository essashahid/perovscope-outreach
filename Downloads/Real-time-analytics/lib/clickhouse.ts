const CLICKHOUSE_URL = process.env.CLICKHOUSE_URL;
const CLICKHOUSE_USER = process.env.CLICKHOUSE_USER;
const CLICKHOUSE_PASS = process.env.CLICKHOUSE_PASS;
const CLICKHOUSE_DB = process.env.CLICKHOUSE_DB;

function assertEnv(value: string | undefined, key: string): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
}

export async function queryClickHouse(
  sql: string,
  params: Record<string, any> = {},
) {
  const url = new URL(assertEnv(CLICKHOUSE_URL, 'CLICKHOUSE_URL'));
  url.searchParams.set('database', assertEnv(CLICKHOUSE_DB, 'CLICKHOUSE_DB'));
  url.searchParams.set('default_format', 'JSON');
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(`param_${key}`, String(value ?? ''));
  });

  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain',
      Authorization: `Basic ${Buffer.from(
        `${assertEnv(CLICKHOUSE_USER, 'CLICKHOUSE_USER')}:${assertEnv(
          CLICKHOUSE_PASS,
          'CLICKHOUSE_PASS',
        )}`,
      ).toString('base64')}`,
    },
    body: sql,
    cache: 'no-store',
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(
      `ClickHouse query failed (${response.status}): ${message || 'Unknown error'}`,
    );
  }

  const data = await response.json();
  return data?.data ?? [];
}


