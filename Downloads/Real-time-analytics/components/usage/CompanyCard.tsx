import { HubSpotCompany } from '../../types/user';
import { formatCurrency, formatNumber } from './format';

const HUBSPOT_PORTAL_ID = process.env.NEXT_PUBLIC_HUBSPOT_PORTAL_ID;

type CompanyCardProps = {
  company: HubSpotCompany | null;
};

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg bg-slate-50 p-3 text-sm border border-slate-100">
    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
      {label}
    </dt>
    <dd className="text-slate-900 font-medium">{value || '—'}</dd>
  </div>
);

export default function CompanyCard({ company }: CompanyCardProps) {
  if (!company) {
    return null;
  }

  const properties = company.properties ?? {};
  const companyUrl = HUBSPOT_PORTAL_ID
    ? `https://app.hubspot.com/contacts/${HUBSPOT_PORTAL_ID}/company/${company.id}`
    : `https://app.hubspot.com/contacts/company/${company.id}`;

  return (
    <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 relative overflow-hidden group transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-blue-500/30 animate-fadeIn" style={{ animationDelay: '0.1s' }}>
      <div className="absolute top-0 left-0 right-0 h-1 bg-accent-gradient opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
            HubSpot Company
          </p>
          <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-accent-gradient">
            {properties.name ?? '—'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 font-medium">{properties.domain ?? '—'}</p>
        </div>
        <a
          className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800 hover:shadow-md active:transform active:scale-95"
          href={companyUrl}
          target="_blank"
          rel="noreferrer"
        >
          View Company
        </a>
      </div>

      <dl className="grid gap-4 sm:grid-cols-2">
        <InfoRow label="Industry" value={(properties.industry as string) || '—'} />
        <InfoRow label="Employees" value={formatNumber(properties.numberofemployees)} />
        <InfoRow label="Revenue" value={formatCurrency(properties.annualrevenue)} />
        <InfoRow label="Lifecycle Stage" value={(properties.lifecyclestage as string) || '—'} />
        <InfoRow label="Owner" value={company.ownerName ?? '—'} />
        <InfoRow
          label="Location"
          value={
            [properties.city, properties.state, properties.country].filter(Boolean).join(', ') ||
            '—'
          }
        />
      </dl>
    </div>
  );
}

