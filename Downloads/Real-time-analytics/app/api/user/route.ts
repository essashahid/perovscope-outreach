import { NextRequest, NextResponse } from 'next/server';
import { GET as usageHandler } from '../usage/route';
import {
  getCompanyById,
  getCompanyIdForContact,
  getContactByEmail,
  getOwnerName,
  HubSpotError,
} from '../../../lib/hubspot';

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;

export async function GET(request: NextRequest) {
  const email = request.nextUrl.searchParams.get('email')?.trim();

  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { error: 'A valid email query parameter is required.' },
      { status: 400 },
    );
  }

  try {
    const contact = await getContactByEmail(email);
    const contactOwnerId = contact?.properties?.hubspot_owner_id as string | undefined;
    const companyId = getCompanyIdForContact(contact);

    const [company, contactOwnerName] = await Promise.all([
      companyId ? getCompanyById(companyId) : Promise.resolve(null),
      contactOwnerId ? getOwnerName(contactOwnerId) : Promise.resolve(null),
    ]);

    const companyOwnerId = company?.properties?.hubspot_owner_id as string | undefined;
    const companyOwnerName = companyOwnerId ? await getOwnerName(companyOwnerId) : null;

    const enrichedContact = contact
      ? {
          ...contact,
          ownerName: contactOwnerName,
        }
      : null;

    const enrichedCompany = company
      ? {
          ...company,
          ownerName: companyOwnerName,
        }
      : null;

    const usageUrl = new URL(request.url);
    usageUrl.pathname = '/api/usage';
    usageUrl.search = `?email=${encodeURIComponent(email)}`;

    const usageRequest = new NextRequest(usageUrl.toString());
    const usageResponse = await usageHandler(usageRequest);

    if (!usageResponse.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch usage data.' },
        { status: 500 },
      );
    }

    const usage = await usageResponse.json();

    return NextResponse.json({
      email,
      contact: enrichedContact,
      company: enrichedCompany,
      usage,
    });
  } catch (error) {
    if (error instanceof HubSpotError && error.status === 429) {
      return NextResponse.json(
        { error: 'HubSpot rate limit' },
        { status: 429 },
      );
    }

    console.error('Failed to fetch user enrichment data', error);
    return NextResponse.json(
      { error: 'Failed to fetch user data.' },
      { status: 500 },
    );
  }
}

