import { memo, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from './Icons';
import { cats, type Opp } from '../data';
import { getCategoryMeta } from '../utils/meta';
import { OppCard } from '../ui';
import './HomeCollections.css';

type CategoryProps = {
  counts?: Map<string, number>;
  failed: boolean;
};

export const CategorySlider = memo(function CategorySlider({ counts, failed }: CategoryProps) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const categories = Array.from(new Set([...cats, ...(counts?.keys() ?? [])]));

  useEffect(() => {
    const el = track.current!;
    const measure = () => {
      const start = el.scrollLeft < 1;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
      setEdges(old => old.start === start && old.end === end ? old : { start, end });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, [categories.length]);

  function slide(direction: number) {
    const el = track.current!;
    const first = el.children[0] as HTMLElement;
    const second = el.children[1] as HTMLElement;
    const stride = second.offsetLeft - first.offsetLeft;
    const page = Math.max(1, Math.floor(el.clientWidth / stride));
    el.scrollBy({ left: direction * page * stride });
  }

  return (
    <section className="pm-collection" aria-labelledby="category-heading">
      <div className="pm-collection-head">
        <h2 id="category-heading">Explore Categories</h2>
        <div className="flex gap-1.5">
          <button type="button" aria-label="Previous categories" disabled={edges.start} onClick={() => slide(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Next categories" disabled={edges.end} onClick={() => slide(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="pm-categories scrollbar-hide" ref={track}>
        {categories.map(category => {
          const { Icon } = getCategoryMeta(category);
          return (
            <Link key={category} data-kind={category} to={'/opportunities?cat=' + encodeURIComponent(category)}>
              <span className="pm-category-icon"><Icon size={26} /></span>
              <strong>{category}</strong>
              <span>{counts ? (counts.get(category) ?? 0) + ' listed' : failed ? 'Unavailable' : 'Loading…'}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
});

type CollectionProps = {
  title: string;
  category: string;
  items: Opp[];
  loading: boolean;
  failed: boolean;
};

export function OpportunityCollection({ title, category, items, loading, failed }: CollectionProps) {
  return (
    <section className="pm-collection" aria-label={title}>
      <div className="pm-collection-head">
        <h2>{title}</h2>
        <Link to={'/opportunities?cat=' + encodeURIComponent(category)} aria-label={'View all ' + title}>
          View all <ArrowRight size={14} />
        </Link>
      </div>
      {loading || items.length ? (
        <div className="pm-collection-grid">
          {loading ? [1, 2, 3, 4].map(i => (
            <div className="pm-compact-skeleton motion-safe:animate-pulse" key={i} aria-hidden="true" />
          )) : items.slice(0, 4).map(o => <OppCard key={o.id} o={o} variant="compact" />)}
        </div>
      ) : (
        <p className="text-sm text-slate-600">{failed ? 'Unable to load opportunities.' : 'No open opportunities right now.'}</p>
      )}
    </section>
  );
}
