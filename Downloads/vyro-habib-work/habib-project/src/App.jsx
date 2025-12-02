import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReviewCard from './components/ReviewCard.jsx';

const INITIAL_BATCH = 18;
const BATCH_INCREMENT = 9;
const LOAD_DELAY_MS = 420;

const HERO_IMAGE =
  "linear-gradient(180deg, rgba(3, 7, 18, 0.55) 10%, rgba(4, 7, 18, 0.85) 85%), url('https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2200&q=80')";

const App = () => {
  const [reviews, setReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [columnCount, setColumnCount] = useState(3);

  const sentinelRef = useRef(null);
  const loadTimeoutRef = useRef(null);
  const gridRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const loadReviews = async () => {
      try {
        const response = await fetch('/data.json');
        if (!response.ok) throw new Error(`Unable to load data: ${response.statusText}`);

        const payload = await response.json();
        if (isMounted) {
          setReviews(Array.isArray(payload) ? payload : []);
          setIsLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setError(err?.message || 'Failed to load reviews');
          setIsLoading(false);
        }
      }
    };

    loadReviews();
    return () => {
      isMounted = false;
    };
  }, []);

  const sortedReviews = useMemo(() => {
    return [...reviews].sort((a, b) =>
      new Date(b.reviewDate || 0) - new Date(a.reviewDate || 0)
    );
  }, [reviews]);

  useEffect(() => {
    setVisibleCount(INITIAL_BATCH);
    setIsLoadingMore(false);
  }, [sortedReviews]);

  useEffect(() => {
    if (sortedReviews.length === 0) {
      setVisibleCount(0);
      setIsLoadingMore(false);
      return;
    }

    setVisibleCount((prev) =>
      Math.min(prev === 0 ? INITIAL_BATCH : prev, sortedReviews.length)
    );
  }, [sortedReviews.length]);

  const displayedReviews = useMemo(
    () => sortedReviews.slice(0, visibleCount),
    [sortedReviews, visibleCount]
  );

  const hasMore = visibleCount < sortedReviews.length;

  const loadMoreReviews = useCallback(() => {
    if (!hasMore || isLoading || error || isLoadingMore) return;

    setIsLoadingMore(true);
    if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);

    loadTimeoutRef.current = setTimeout(() => {
      setVisibleCount((prev) =>
        Math.min(prev + BATCH_INCREMENT, sortedReviews.length)
      );
      setIsLoadingMore(false);
      loadTimeoutRef.current = null;
    }, LOAD_DELAY_MS);
  }, [error, hasMore, isLoading, isLoadingMore, sortedReviews.length]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || isLoading || error || isLoadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        loadMoreReviews();
      },
      { rootMargin: '0px 0px 360px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [error, hasMore, isLoading, isLoadingMore, loadMoreReviews]);

  useEffect(() => {
    return () => {
      if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const node = gridRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;

    const determineColumns = (width) => {
      if (width >= 1680) return 6;
      if (width >= 1400) return 5;
      if (width >= 1100) return 4;
      if (width >= 840) return 3;
      if (width >= 520) return 2;
      return 1;
    };

    const updateColumnCount = (width) => {
      const next = determineColumns(width);
      setColumnCount((prev) => (prev === next ? prev : next));
    };

    updateColumnCount(node.getBoundingClientRect().width);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateColumnCount(entry.contentRect.width);
      }
    });

    resizeObserver.observe(node);
    return () => resizeObserver.disconnect();
  }, []);

  const columnizedReviews = useMemo(() => {
    const count = Math.max(1, columnCount);
    const columns = Array.from({ length: count }, () => []);

    displayedReviews.forEach((review, listIndex) => {
      const columnIndex = listIndex % count;
      columns[columnIndex].push({ review, listIndex });
    });

    return columns;
  }, [columnCount, displayedReviews]);


  return (
    <div className="min-h-screen bg-[#10131a] text-white">
      <header
        className="relative flex h-[320px] w-full flex-col items-center justify-between overflow-hidden bg-cover bg-center px-6 py-10 text-center sm:h-[360px]"
        style={{ backgroundImage: HERO_IMAGE }}
      >
        <nav className="flex w-full max-w-6xl items-center justify-between text-sm text-slate-100">
          <a
            href="https://superhuman.com"
            className="text-xs font-semibold uppercase tracking-[0.6em]"
          >
            Superhuman
          </a>
          <div className="flex items-center gap-8">
            <a className="transition hover:text-white" href="#">Product</a>
            <a className="transition hover:text-white" href="#">
              Pricing
            </a>
            <a className="transition hover:text-white" href="#">
              Love
            </a>
          </div>
          <div className="hidden items-center gap-4 sm:flex">
            <a
              href="https://superhuman.com/signup"
              className="rounded-full border border-white/30 px-5 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white transition hover:border-white/60"
            >
              Book demo
            </a>
            <a
              href="https://superhuman.com/signup"
              className="rounded-full bg-sky-400 px-5 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-slate-900 transition hover:bg-sky-300"
            >
              Start trial
            </a>
          </div>
        </nav>

        <div className="mt-10 flex flex-1 flex-col items-center justify-center gap-6">
          <h1 className="text-4xl font-semibold text-white sm:text-5xl">
            Superhuman&apos;s Wall of Love
          </h1>
          <a
            href="https://superhuman.com/love"
            className="rounded-full bg-sky-400 px-6 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-sky-300"
          >
            Share your experience!
          </a>
        </div>
      </header>

      <main className="mx-auto -mt-16 w-full max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
        <section
          ref={gridRef}
          className="flex w-full gap-6 rounded-3xl bg-[#0f141f]/80 px-6 py-14 shadow-[0_45px_120px_-60px_rgba(15,23,42,0.9)] backdrop-blur"
        >
          {columnizedReviews.map((column, columnIndex) => (
            <div key={`column-${columnIndex}`} className="flex w-full flex-1 flex-col gap-6">
              {column.map(({ review, listIndex }) => (
                <div
                  key={`${review.externalUrl ?? review.reviewDate ?? 'review'}-${listIndex}`}
                  className="transform-gpu animate-fade-up"
                  style={{ animationDelay: `${Math.min(listIndex, 12) * 45}ms` }}
                >
                  <ReviewCard review={review} />
                </div>
              ))}
            </div>
          ))}
        </section>

        <div ref={sentinelRef} aria-hidden="true" className="h-24 w-full opacity-0" />

        {hasMore && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={loadMoreReviews}
              disabled={isLoadingMore}
              className={`rounded-full border border-white/20 px-6 py-2 text-sm font-semibold text-slate-100 transition ${
                isLoadingMore ? 'cursor-not-allowed opacity-60' : 'hover:border-sky-400 hover:text-white'
              }`}
            >
              {isLoadingMore ? 'Loading more…' : 'Load more stories'}
            </button>
          </div>
        )}

        {!hasMore && !isLoadingMore && (
          <p className="mt-6 text-center text-sm font-semibold text-slate-400">
            You&apos;re all caught up for now.
          </p>
        )}

        {error && !isLoading && (
          <div className="mt-10 rounded-3xl border border-red-500/40 bg-red-500/10 p-6 text-center text-sm text-red-200">
            {error}
          </div>
        )}

        {isLoading && (
          <div className="mt-10 flex justify-center py-20 text-slate-300">
            Loading stories…
          </div>
        )}
      </main>

      <footer className="border-t border-white/5 bg-[#0b101a] px-6 py-8 text-xs text-slate-500 sm:px-10 lg:px-16">
        <div className="mx-auto flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <span className="text-slate-400">Made with Tailwind CSS & React</span>
          <div className="flex items-center gap-4">
            <a className="hover:text-white" href="https://superhuman.com/privacy">
              Privacy
            </a>
            <a className="hover:text-white" href="https://superhuman.com/terms">
              Terms
            </a>
            <a className="hover:text-white" href="mailto:hello@superhuman.com">
              Contact
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
