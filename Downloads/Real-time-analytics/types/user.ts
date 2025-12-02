export type HubSpotContactProperties = {
  email?: string;
  firstname?: string;
  lastname?: string;
  company?: string;
  lifecyclestage?: string;
  hubspot_owner_id?: string;
  createdate?: string;
  lastmodifieddate?: string;
};

export type HubSpotContact = {
  id: string;
  properties: HubSpotContactProperties;
  ownerName?: string | null;
  associations?: {
    companies?: {
      results?: Array<{ id: string }>;
    };
  };
};

export type HubSpotCompanyProperties = {
  name?: string;
  domain?: string;
  industry?: string;
  city?: string;
  state?: string;
  country?: string;
  numberofemployees?: string;
  annualrevenue?: string;
  hs_lastmodifieddate?: string;
  lifecyclestage?: string;
  hubspot_owner_id?: string;
};

export type HubSpotCompany = {
  id: string;
  properties: HubSpotCompanyProperties;
  ownerName?: string | null;
};

export type UsageSummary = {
  total_events: number;
  logins: number;
  power_query_searches: number;
  bol_views: number;
  first_seen: string | null;
  last_seen: string | null;
};

export type UsageTimeseriesRow = {
  day: string;
  event_name: string;
  events: number;
};

export type UsageRecentEvent = {
  ts: string;
  event_name: string;
  properties: Record<string, unknown>;
  ip: string | null;
};

export type UsageResponse = {
  summary: UsageSummary;
  timeseries: UsageTimeseriesRow[];
  recent_events: UsageRecentEvent[];
};

export type UserApiResponse = {
  email: string;
  contact: HubSpotContact | null;
  company: HubSpotCompany | null;
  usage: UsageResponse;
};

