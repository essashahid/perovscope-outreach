import { useMemo, useState } from 'react';

const SOURCE_META = {
  linkedin: {
    label: 'LinkedIn',
    textClass: 'text-sky-600',
    bgClass: 'bg-sky-100/80',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 fill-current"
        aria-hidden="true"
      >
        <path d="M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5ZM.5 23.5h4V7.5h-4v16ZM8.5 7.5h3.8v2.2h.05c.53-1 1.83-2.2 3.77-2.2 4.03 0 4.78 2.65 4.78 6.1v9.9h-4v-8.8c0-2.1-.04-4.8-3-4.8-3 0-3.45 2.3-3.45 4.6v9h-4v-16Z" />
      </svg>
    )
  },
  g2: {
    label: 'G2',
    textClass: 'text-orange-600',
    bgClass: 'bg-orange-100/80',
    icon: <span className="font-semibold">G2</span>
  },
  trustradius: {
    label: 'TrustRadius',
    textClass: 'text-slate-600',
    bgClass: 'bg-slate-100/80',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 fill-current"
        aria-hidden="true"
      >
        <path d="M4.29 5.1 0 19.25h3.4L5.4 12.92l1.9 6.33h3.4L6.42 5.1H4.3Zm13.96 0h-2.1l-4.3 14.15h3.4l1.99-6.33 1.9 6.33H22L18.25 5.1Z" />
      </svg>
    )
  },
  capterra: {
    label: 'Capterra',
    textClass: 'text-sky-700',
    bgClass: 'bg-sky-100/80',
    icon: <span className="font-semibold">Ca</span>
  },
  sitejabber: {
    label: 'SiteJabber',
    textClass: 'text-emerald-600',
    bgClass: 'bg-emerald-100/80',
    icon: <span className="font-semibold">SJ</span>
  },
  trustpilot: {
    label: 'Trustpilot',
    textClass: 'text-emerald-600',
    bgClass: 'bg-emerald-100/80',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 fill-current"
        aria-hidden="true"
      >
        <path d="M10.36 14.62 3 11.1l12.65-1.1L18 0l3 10 3 10-12.65-5.38-4.99 9.38-1-9.38Z" />
      </svg>
    )
  },
  softwareadvice: {
    label: 'Software Advice',
    textClass: 'text-amber-600',
    bgClass: 'bg-amber-100/80',
    icon: <span className="font-semibold">SA</span>
  },
  x: {
    label: 'X',
    textClass: 'text-black',
    bgClass: 'bg-white',
    icon: (
      <svg
        viewBox="0 0 1200 1227"
        className="h-4 w-4 fill-current"
        aria-hidden="true"
      >
        <path d="M714.199 519.284 1160.89 0h-105.68L667.137 444.261 356.686 0H0l468.492 681.821L0 1226.37h105.68l409.328-464.01 326.38 464.01H1183L714.195 519.284h.004Zm-145.104 164.985-47.445-67.627L144.046 96.61h162.828l304.901 434.143 47.445 67.627 390.914 556.451H887.307L569.095 684.269Z" />
      </svg>
    )
  }
};

const getSourceMeta = (slug) => {
  if (!slug) {
    return {
      label: 'Direct',
      textClass: 'text-slate-600',
      bgClass: 'bg-slate-100/80',
      icon: <span className="font-semibold">SH</span>
    };
  }

  const normalized = slug.toLowerCase().replace(/[^a-z0-9]/g, '');
  const meta = SOURCE_META[normalized];

  if (meta) {
    return meta;
  }

  return {
    label: slug.replace(/^\w/, (s) => s.toUpperCase()),
    textClass: 'text-slate-600',
    bgClass: 'bg-slate-100/80',
    icon: (
      <span className="font-semibold">
        {slug
          .split(/\s+/)
          .map((part) => part[0]?.toUpperCase?.())
          .join('')
          .slice(0, 2) || 'SH'}
      </span>
    )
  };
};

const formatName = (first, last) =>
  [first, last].filter(Boolean).join(' ').trim() || 'Anonymous';

const getInitials = (first, last) => {
  const initials = [first, last]
    .filter(Boolean)
    .map((value) => value[0]?.toUpperCase())
    .join('');
  return initials || 'SH';
};

const formatDate = (isoDate) => {
  if (!isoDate) return 'Date unknown';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Date unknown';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(date);
};

const StarIcon = ({ filled }) => (
  <svg
    viewBox="0 0 20 20"
    className={`h-4 w-4 ${filled ? 'text-yellow-500' : 'text-slate-200'}`}
    aria-hidden="true"
  >
    <path
      d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.2 3.695a1 1 0 0 0 .95.69h3.887c.969 0 1.371 1.24.588 1.81l-3.144 2.284a1 1 0 0 0-.364 1.118l1.2 3.695c.3.921-.755 1.688-1.54 1.118l-3.144-2.284a1 1 0 0 0-1.176 0l-3.144 2.284c-.784.57-1.838-.197-1.539-1.118l1.2-3.695a1 1 0 0 0-.364-1.118L2.424 9.122c-.783-.57-.38-1.81.588-1.81H6.9a1 1 0 0 0 .95-.69l1.2-3.695Z"
      fill="currentColor"
    />
  </svg>
);

const SourceBadge = ({ slug }) => {
  const meta = useMemo(() => getSourceMeta(slug), [slug]);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.bgClass} ${meta.textClass}`}
    >
      <span>{meta.icon}</span>
      <span>{meta.label}</span>
    </span>
  );
};

const ReviewCard = ({ review }) => {
  const [expanded, setExpanded] = useState(false);

  const {
    firstName,
    lastName,
    jobTitle,
    companyName,
    reviewText,
    starRating,
    reviewDate,
    externalUrl,
    sourceLogo
  } = review;

  const displayName = formatName(firstName, lastName);
  const initials = getInitials(firstName, lastName);
  const formattedDate = formatDate(reviewDate);

  const maxLength = 520;
  const shouldTruncate = reviewText && reviewText.length > maxLength;
  const textToShow =
    expanded || !shouldTruncate
      ? reviewText
      : `${reviewText.slice(0, maxLength).trim()}…`;

  return (
    <article className="flex h-full w-full flex-col rounded-3xl bg-white/95 p-7 shadow-card ring-1 ring-white/60 backdrop-blur">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900/90 text-lg font-semibold text-white">
            {initials}
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              {displayName}
            </h3>
            {jobTitle && (
              <p className="mt-1 text-sm font-medium text-slate-500">
                {jobTitle}
              </p>
            )}
            {companyName && (
              <p className="mt-0.5 text-sm text-slate-500/80">
                {companyName}
              </p>
            )}
          </div>
        </div>
        <SourceBadge slug={sourceLogo} />
      </header>

      <div className="mt-6 space-y-6 text-slate-600">
        {starRating && (
          <div className="flex items-center gap-1.5">
            {Array.from({ length: 5 }).map((_, index) => (
              <StarIcon key={index} filled={index < Number(starRating || 0)} />
            ))}
            <span className="ml-2 text-sm font-medium text-slate-500">
              {Number(starRating || 0).toFixed(1)} / 5
            </span>
          </div>
        )}
        {reviewText && (
          <p className="whitespace-pre-line text-base leading-relaxed">
            {textToShow}
          </p>
        )}
        {shouldTruncate && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-sm font-semibold text-slate-900 hover:text-slate-700"
          >
            {expanded ? 'Show less' : 'Show more'}
          </button>
        )}
      </div>

      <footer className="mt-8 flex items-center justify-between text-sm text-slate-400">
        <span>{formattedDate}</span>
        {externalUrl && (
          <a
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-slate-700 hover:text-slate-500"
          >
            Read full review →
          </a>
        )}
      </footer>
    </article>
  );
};

export default ReviewCard;
