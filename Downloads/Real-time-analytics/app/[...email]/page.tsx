'use client';

import { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ContactCard from '../../components/usage/ContactCard';
import CompanyCard from '../../components/usage/CompanyCard';
import SessionTimeline from '../../components/usage/SessionTimeline';
import TimeseriesTable from '../../components/usage/TimeseriesTable';
import UsageSummary from '../../components/usage/UsageSummary';
import LineChartEvents from '../../components/usage/LineChartEvents';
import PieChartEvents from '../../components/usage/PieChartEvents';
import ActivityHeatmap from '../../components/usage/ActivityHeatmap';
import FunnelChart from '../../components/usage/FunnelChart';
import PowerQuerySearches from '../../components/usage/PowerQuerySearches';
import BOLViews from '../../components/usage/BOLViews';
import TopSearchInsights from '../../components/TopSearchInsights';
import {
  buildFunnelData,
  buildHeatmapRows,
  buildLineSeries,
  buildPieData,
} from '../../lib/usageTransforms';
import type { UsageResponse, UserApiResponse } from '../../types/user';

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;

const isUsageEmpty = (usage: UsageResponse | undefined) => {
  if (!usage) {
    return true;
  }

  const summary = usage.summary;
  const totals =
    summary.total_events === 0 &&
    summary.logins === 0 &&
    summary.power_query_searches === 0 &&
    summary.bol_views === 0;

  return totals && usage.timeseries.length === 0 && usage.recent_events.length === 0;
};

type SearchInsightsData = {
  top_companies: { name: string; count: number }[];
  top_suppliers: { name: string; count: number }[];
  top_products: { name: string; count: number }[];
};

export default function EmailPage() {
  const params = useParams();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [data, setData] = useState<UserApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const [searchInsights, setSearchInsights] = useState<SearchInsightsData | null>(null);

  // Extract email from URL params
  useEffect(() => {
    if (params?.email) {
      const emailParam = Array.isArray(params.email) ? params.email.join('/') : params.email;
      // Decode the email (handles URL encoding)
      const decodedEmail = decodeURIComponent(emailParam);
      
      // Validate it looks like an email
      if (EMAIL_REGEX.test(decodedEmail)) {
        setEmail(decodedEmail);
      } else {
        setError('Invalid email format in URL');
        setLoading(false);
      }
    }
  }, [params]);

  // Fetch search insights on component mount
  useEffect(() => {
    const fetchSearchInsights = async () => {
      try {
        const response = await fetch('/api/search-insights');
        if (response.ok) {
          const data = await response.json();
          setSearchInsights(data);
        }
      } catch (err) {
        console.error('Failed to fetch search insights', err);
      }
    };
    fetchSearchInsights();
  }, []);

  // Auto-fetch user data when email is set
  useEffect(() => {
    if (!email || !EMAIL_REGEX.test(email)) {
      return;
    }

    const fetchUserData = async () => {
      setLoading(true);
      setError(null);
      setRateLimited(false);
      setData(null);

      try {
        const response = await fetch(`/api/user?email=${encodeURIComponent(email)}`);

        if (response.status === 429) {
          setRateLimited(true);
          throw new Error('HubSpot API Rate Limit Reached — Try again in a moment.');
        }

        if (!response.ok) {
          throw new Error('Failed to fetch user data.');
        }

        const payload = (await response.json()) as UserApiResponse;
        setData(payload);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [email]);

  const showEmptyState =
    !!data &&
    !loading &&
    !rateLimited &&
    !error &&
    !data.contact &&
    !data.company &&
    isUsageEmpty(data.usage);

  const timeseries = useMemo(
    () => data?.usage.timeseries ?? [],
    [data?.usage?.timeseries],
  );

  const { data: lineChartData, events: lineChartEvents } = useMemo(
    () => buildLineSeries(timeseries),
    [timeseries],
  );

  const pieData = useMemo(() => buildPieData(timeseries), [timeseries]);
  const funnelData = useMemo(() => buildFunnelData(timeseries), [timeseries]);
  const heatmapRows = useMemo(() => buildHeatmapRows(timeseries), [timeseries]);

  return (
    <main className="min-h-screen bg-slate-50/50 pb-20">
      {/* Header Section */}
      <header className="bg-accent-gradient text-white pt-12 pb-16 px-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4xKSIvPjwvc3ZnPg==')] opacity-30"></div>
        <div className="container mx-auto max-w-screen-2xl relative z-10">
          <h1 className="text-4xl font-bold mb-2 animate-fadeIn tracking-tight">User Analytics Dashboard</h1>
          <p className="text-blue-100 text-lg animate-fadeIn" style={{ animationDelay: '0.1s' }}>
            Real-time usage from ClickHouse + HubSpot enrichment
          </p>
        </div>
      </header>

      <div className="container mx-auto max-w-screen-2xl px-6 -mt-8 relative z-20">
        {/* Search Section */}
        <section className="bg-white rounded-xl shadow-lg p-6 border border-gray-100 mb-8 animate-fadeIn" style={{ animationDelay: '0.2s' }}>
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
              </div>
              <input
                type="email"
                placeholder="Search by email (e.g. user@example.com)"
                className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all shadow-sm text-gray-700 placeholder-gray-400"
                value={email}
                onChange={(event) => {
                  const newEmail = event.target.value;
                  setEmail(newEmail);
                  // Update URL when email changes
                  if (newEmail && EMAIL_REGEX.test(newEmail)) {
                    router.push(`/${encodeURIComponent(newEmail)}`);
                  }
                }}
              />
            </div>
            <button
              onClick={() => router.push('/')}
              className="w-full sm:w-auto px-6 py-3 bg-gray-100 text-gray-700 font-semibold rounded-lg hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-all shadow-sm"
            >
              New Search
            </button>
          </div>
        </section>

        {/* Status Messages */}
        <div className="space-y-4 mb-8">
          {rateLimited && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 shadow-sm flex items-center gap-3 animate-fadeIn">
              <svg className="h-5 w-5 text-amber-500" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              HubSpot API Rate Limit Reached — Try again in a moment.
            </div>
          )}

          {error && !rateLimited && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700 shadow-sm flex items-center gap-3 animate-fadeIn">
              <svg className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          )}

          {loading && (
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-8 text-center shadow-sm animate-pulse">
              <div className="flex flex-col items-center justify-center gap-4">
                <div className="relative">
                  <div className="h-12 w-12 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin"></div>
                </div>
                <p className="text-blue-800 font-medium text-lg">Gathering intelligence...</p>
                <p className="text-blue-600 text-sm">Fetching data for {email || 'user'} from HubSpot & ClickHouse</p>
              </div>
            </div>
          )}

          {showEmptyState && (
            <div className="rounded-xl border border-gray-200 bg-white p-12 text-center text-gray-500 shadow-card animate-fadeIn">
              <div className="mx-auto h-16 w-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <svg className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">No data found</h2>
              <p className="text-gray-500 max-w-md mx-auto">
                We couldn&apos;t find HubSpot records or product usage for <strong className="text-gray-900">{email}</strong>.
              </p>
            </div>
          )}
        </div>

        {/* Dashboard Content */}
        {!showEmptyState && data && (
          <div className="space-y-8 animate-fadeIn">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <ContactCard contact={data.contact} />
              <CompanyCard company={data.company} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <UsageSummary summary={data.usage.summary} />
              <PieChartEvents data={pieData} />
            </div>

            {/* Power Query Searches and BOL Views Sections */}
            <div className="grid grid-cols-1 gap-6">
              <div id="power-query-searches">
                <PowerQuerySearches events={data.usage.recent_events} />
              </div>
              <div id="bol-views">
                <BOLViews events={data.usage.recent_events} />
              </div>
            </div>

            {funnelData.length > 0 && <FunnelChart data={funnelData} />}

            <LineChartEvents data={lineChartData} events={lineChartEvents} />

            <ActivityHeatmap rows={heatmapRows} />

            <div className="grid grid-cols-1 gap-6">
              <TimeseriesTable rows={data.usage.timeseries} />
              {searchInsights && (
                <TopSearchInsights
                  companies={searchInsights.top_companies}
                  suppliers={searchInsights.top_suppliers}
                  products={searchInsights.top_products}
                />
              )}
              <SessionTimeline events={data.usage.recent_events} />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

