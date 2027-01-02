import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, TrendingUp } from 'lucide-react';
import { ArrowRight, ChevronLeft, ChevronRight } from './Icons';
import type { Opp } from '../data';
import { OppCard } from '../ui';
import { CardSkeleton } from './Loading';
import './Discovery.css';

const slideDelay = 5000;

interface Props {
  opportunities: Opp[];
  loading: boolean;
  failed: boolean;
}

export function TrendingOpportunities({ opportunities, loading, failed }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [steps, setSteps] = useState(1);
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [interacting, setInteracting] = useState(false);
  const [visible, setVisible] = useState(false);
  const count = opportunities.length;

  // Use the actual snap positions for touch swipes, keyboard navigation and resize.
  useEffect(() => {
    const el = track.current;
    if (!el || count < 2) return;
    const first = el.children[0] as HTMLElement;
    const second = el.children[1] as HTMLElement;
    const sync = () => {
      const stride = second.offsetLeft - first.offsetLeft;
      if (!stride) return;
      const last = Math.round((el.scrollWidth - el.clientWidth) / stride);
      setSteps(last + 1);
      setIndex(Math.max(0, Math.min(last, Math.round(el.scrollLeft / stride))));
    };
    const resize = new ResizeObserver(sync);
    resize.observe(el);
    resize.observe(first);
    el.addEventListener('scroll', sync, { passive: true });
    return () => {
      resize.disconnect();
      el.removeEventListener('scroll', sync);
    };
  }, [count]);

  function goTo(position: number) {
    const el = track.current;
    if (!el) return;
    const slide = el.children[position] as HTMLElement;
    el.scrollTo({ left: slide.offsetLeft });
  }

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setPaused(motion.matches);
    motion.addEventListener('change', change);
    return () => motion.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el || count < 2) return;
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [count]);

  useEffect(() => {
    if (paused || interacting || !visible || count < 2 || steps < 2) return;
    const timer = window.setInterval(() => {
      if (
        track.current?.contains(document.activeElement) ||
        document.querySelector('[aria-modal="true"],dialog[open]')
      )
        return;
      goTo((index + 1) % steps);
    }, slideDelay);
    return () => window.clearInterval(timer);
  }, [paused, interacting, visible, count, steps, index]);

  return (
    <section className="pm-trending" aria-labelledby="trending-title" aria-roledescription="carousel">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2
          id="trending-title"
          className="flex items-center gap-2 font-display text-[clamp(1rem,4.6vw,1.22rem)] font-extrabold text-[#0e1b33] tracking-tight"
        >
          <TrendingUp className="text-blue-600 shrink-0" size={20} />
          Trending Opportunities
        </h2>
        <Link
          to="/opportunities"
          className="inline-flex items-center gap-1 min-h-9 shrink-0 text-xs font-bold text-blue-700 hover:underline"
        >
          View all <ArrowRight size={14} />
        </Link>
      </div>
      {loading || count ? (
        <div
          className="pm-trending-track scrollbar-hide"
          ref={track}
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') setInteracting(true);
          }}
          onPointerLeave={() => setInteracting(false)}
          onTouchStart={() => setInteracting(true)}
          onTouchEnd={() => setInteracting(false)}
          onTouchCancel={() => setInteracting(false)}
          onKeyDown={(event) => {
            if (
              steps < 2 ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              event.target !== event.currentTarget
            )
              return;
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              goTo((index + (event.key === 'ArrowRight' ? 1 : -1) + steps) % steps);
            }
          }}
          tabIndex={steps > 1 && count > 1 ? 0 : undefined}
          role="group"
          aria-label="Trending opportunities"
        >
          {loading
            ? [1, 2, 3].map((i) => <CardSkeleton key={i} />)
            : opportunities.map((o, i) => (
                <div key={o.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`}>
                  <OppCard o={o} variant="trending" />
                </div>
              ))}
        </div>
      ) : (
        <p className="pm-glass-card rounded-2xl p-5 text-sm">
          {failed ? 'Unable to load opportunities.' : 'No open opportunities right now.'}
        </p>
      )}
      {!loading && count > 1 && steps > 1 && (
        <div className="pm-slide-controls">
          <button
            type="button"
            aria-label="Previous trending opportunity"
            onClick={() => goTo((index + steps - 1) % steps)}
          >
            <ChevronLeft size={17} />
          </button>
          <div className="flex items-center justify-center">
            {Array.from({ length: steps }, (_, i) => (
              <button
                type="button"
                key={i}
                aria-current={i === index ? 'true' : undefined}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => goTo(i)}
              >
                <span />
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Next trending opportunity"
            onClick={() => goTo((index + 1) % steps)}
          >
            <ChevronRight size={17} />
          </button>
          <button
            type="button"
            aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
          </button>
        </div>
      )}
    </section>
  );
}
