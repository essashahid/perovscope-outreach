import { HubSpotContact } from '../../types/user';
import { formatDateTime } from './format';

const HUBSPOT_PORTAL_ID = process.env.NEXT_PUBLIC_HUBSPOT_PORTAL_ID;

type ContactCardProps = {
  contact: HubSpotContact | null;
};

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg bg-slate-50 p-3 text-sm border border-slate-100">
    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
      {label}
    </dt>
    <dd className="text-slate-900 font-medium">{value || '—'}</dd>
  </div>
);

export default function ContactCard({ contact }: ContactCardProps) {
  if (!contact) {
    return (
      <div className="bg-amber-50 rounded-xl shadow-sm p-6 border border-amber-200 text-amber-900 animate-fadeIn">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide opacity-80">
              HubSpot Contact
            </p>
            <p className="mt-2 text-base font-medium">No HubSpot contact found for this email.</p>
          </div>
        </div>
      </div>
    );
  }

  const properties = contact.properties ?? {};
  const fullName =
    [properties.firstname, properties.lastname].filter(Boolean).join(' ') || '—';

  const contactUrl = HUBSPOT_PORTAL_ID
    ? `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL_ID}/contact/${contact.id}`
    : `https://app.hubspot.com/contacts/contact/${contact.id}`;

  return (
    <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 relative overflow-hidden group transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-blue-500/30 animate-fadeIn">
      <div className="absolute top-0 left-0 right-0 h-1 bg-accent-gradient opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
            HubSpot Contact
          </p>
          <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-accent-gradient">
            {fullName}
          </h2>
          <p className="text-sm text-slate-500 mt-1 font-medium">{properties.email ?? '—'}</p>
        </div>
        <a
          className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800 hover:shadow-md active:transform active:scale-95"
          href={contactUrl}
          target="_blank"
          rel="noreferrer"
        >
          Open in HubSpot
        </a>
      </div>

      <dl className="grid gap-4 sm:grid-cols-2">
        <InfoRow label="Lifecycle Stage" value={(properties.lifecyclestage as string) || '—'} />
        <InfoRow label="Company" value={(properties.company as string) || '—'} />
        <InfoRow label="Owner" value={contact.ownerName ?? '—'} />
        <InfoRow label="Created" value={formatDateTime(properties.createdate)} />
        <InfoRow label="Last Modified" value={formatDateTime(properties.lastmodifieddate)} />
      </dl>
    </div>
  );
}

