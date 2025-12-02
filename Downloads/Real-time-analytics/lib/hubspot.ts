import type { HubSpotCompany, HubSpotContact } from '../types/user';

const HUBSPOT_API_TOKEN = process.env.HUBSPOT_API_TOKEN;
const HUBSPOT_BASE_URL = 'https://api.hubapi.com';

function assertEnv(value: string | undefined, key: string) {
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
}

export class HubSpotError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'HubSpotError';
    this.status = status;
  }
}

export async function getOwnerName(ownerId: string): Promise<string | null> {
  if (!ownerId) {
    return null;
  }

  const data = await hubSpotFetch(`/crm/v3/owners/${encodeURIComponent(ownerId)}`, {
    method: 'GET',
  });

  if (!data) {
    return null;
  }

  return (
    data.firstName && data.lastName
      ? `${data.firstName} ${data.lastName}`.trim()
      : data.firstName || data.lastName || null
  );
}

async function hubSpotFetch(path: string, init: RequestInit = {}) {
  const token = assertEnv(HUBSPOT_API_TOKEN, 'HUBSPOT_API_TOKEN');

  const response = await fetch(`${HUBSPOT_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });

  if (response.status === 429) {
    throw new HubSpotError('HubSpot rate limit', 429);
  }

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const message = await response.text();
    throw new HubSpotError(
      `HubSpot request failed (${response.status}): ${message || 'Unknown error'}`,
      response.status,
    );
  }

  return response.json();
}

export async function getContactByEmail(email: string): Promise<HubSpotContact | null> {
  const payload = {
    filterGroups: [
      {
        filters: [
          {
            propertyName: 'email',
            operator: 'EQ',
            value: email,
          },
        ],
      },
    ],
    properties: [
      'email',
      'firstname',
      'lastname',
      'company',
      'lifecyclestage',
      'hubspot_owner_id',
      'createdate',
      'lastmodifieddate',
    ],
    limit: 1,
  };

  const data = await hubSpotFetch('/crm/v3/objects/contacts/search?associations=companies', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!data || !Array.isArray(data.results) || data.results.length === 0) {
    return null;
  }

  return data.results[0] as HubSpotContact;
}

export async function getCompanyById(
  companyId: string,
): Promise<HubSpotCompany | null> {
  const url = new URL(
    `${HUBSPOT_BASE_URL}/crm/v3/objects/companies/${encodeURIComponent(companyId)}`,
  );
  url.searchParams.set(
    'properties',
    [
      'name',
      'domain',
      'industry',
      'city',
      'state',
      'country',
      'numberofemployees',
      'annualrevenue',
      'hs_lastmodifieddate',
      'lifecyclestage',
      'hubspot_owner_id',
    ].join(','),
  );

  const data = await hubSpotFetch(url.pathname + url.search, {
    method: 'GET',
  });

  if (!data) {
    return null;
  }

  return data as HubSpotCompany;
}

export function getCompanyIdForContact(contact: HubSpotContact | null): string | null {
  if (!contact) {
    return null;
  }

  const companyId =
    contact.associations?.companies?.results?.[0]?.id ?? null;

  return companyId ?? null;
}

