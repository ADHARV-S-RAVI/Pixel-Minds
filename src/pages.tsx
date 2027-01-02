import { CategorySlider, OpportunityCollection } from './components/HomeCollections';
import { TrendingOpportunities } from './components/TrendingOpportunities';
import { HackathonTeams } from './components/HackathonTeams';
import { Advertisement } from './components/Advertising';
import { ApprovalAmount, ReferralAmount } from './contexts/Rewards';
import { useRecommendationPool } from './components/useRecommendationPool';
import { rankRecommendations } from './utils/recommendations';
import { CardSkeleton } from './components/Loading';
import { Fragment, useState, useEffect, useMemo, useRef } from 'react';
import type { FC } from 'react';
import { Link, useParams, useSearchParams, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Pagination } from './components/Pagination';
import {
  Award,
  Users as U,
  Calendar,
  MapPin,
  Trophy,
  Bookmark,
  Copy,
  ExternalLink,
  UserPlus,
  Activity,
  Layers,
  Upload,
  Clock,
  Edit3,
  MessageSquare,
  GraduationCap,
  Building2,
  X,
  AlertCircle,
  Trash2,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Code2,
  ArrowRight,
  Share2,
  Flag,
  Globe
} from '@/components/Icons';
import { ReportModal } from './components/ReportModal';
import { FAQSection } from './components/FAQSection';
import { getCategoryMeta } from './utils/meta';
import { renderWithHashtags, safeUrl } from './utils/text';
import { containsProfanity } from './utils/moderation';
import { applySeoMetadata } from './components/SeoManager';
import { buildOpportunitySeo } from './seo/seoConfig';
import { IconBadge, IconClock } from './components/FeedIcons';
import { useApp } from './store';
import {
  ReferBtn,
  Btn,
  BtnLink,
  Card,
  Badge,
  Avatar,
  OppCard,
  PostCard,
  Composer,
  SectionTitle
} from './ui';
import { opps as initialOpps, cats, rankOf } from './data';
import type { Opp } from './data';
import type { User as UserType, CommunityPost, Opportunity, PixelTransaction } from './types';
import { useAuth } from './contexts/AuthContext';
import {
  getPublishedOpportunities,
  getCategoryCounts,
  getOpportunityById,
  incrementOpportunityViews,
  incrementApplyClicks,
  getUserSubmissions,
  getSharedOpportunities,
  recordOpportunityShare
} from './services/opportunities';
import {
  uploadProfileBanner,
  deleteStorageFile,
  validateOpportunityImageFile,
  parseOpportunityImages,
  ALLOWED_BANNER_TYPES
} from './services/storage';
import { getOpportunityDeadlineInfo } from './utils/dateUtils';
import { updateUserProfile, getUserProfile, getUserProfileByUsername, getLeaderboardUsers, getUserGlobalRank, type LeaderboardUserEntry } from './services/users';
import { getRecentPlatformActivities, type RecentActivityItem } from './services/activity';
import { getUserCommunityPosts } from './services/community';
import { getPixelTransactions, getCommunityPosts } from './services/admin';
import { RegistrationTimer } from './components/RegistrationTimer';
import { getApplication, getUserApplications, type UserApplication } from './services/applications';

const W: FC<{ children: any; className?: string; id?: string }> = ({ children, className = '', id }) => (
  <main id={id} className={`mx-auto max-w-6xl px-4 ${className}`}>{children}</main>
);

const Mini: FC<{ title?: string }> = ({ title = 'Top Contributors' }) => {
  const [topUsers, setTopUsers] = useState<LeaderboardUserEntry[]>([]);

  useEffect(() => {
    let mounted = true;
    getLeaderboardUsers(4)
      .then((data) => {
        if (mounted) setTopUsers(data.users || []);
      })
      .catch((err) => console.error('Failed to load top users:', err));
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="rounded-3xl pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 p-5 shadow-sm text-[#0e1b33]">
      <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-slate-200/60">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Trophy size={14} className="text-blue-600" />
          <span>{title}</span>
        </h3>
        <Link to="/leaderboard" className="text-[11px] text-blue-600 hover:text-blue-700 hover:underline font-semibold">
          View All
        </Link>
      </div>
      <div className="space-y-2.5">
        {topUsers.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">No contributors yet</p>
        ) : (
          topUsers.map((u, idx) => (
            <div key={u.id || idx} className="flex items-center gap-3 p-1.5 -mx-1.5 rounded-xl hover:bg-blue-50/50 transition">
              <Avatar name={u.name} photoURL={u.avatarUrl} size={30} />
              <div className="flex-1 text-xs font-semibold text-[#0e1b33] truncate">{u.name}</div>
              <span className="text-xs font-extrabold text-blue-600">{u.pixels}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ==========================================
// LANDING / HOME PAGE
// ==========================================
function toCard(o: Opportunity): Opp {
  const dInfo = getOpportunityDeadlineInfo(o.deadline);
  return {
    id: o.id,
    title: o.title,
    org: o.organizer,
    cat: o.category,
    mode: o.mode ? o.mode.charAt(0).toUpperCase() + o.mode.slice(1) : 'Online',
    deadline: dInfo.formattedDeadline,
    days: dInfo.daysRemaining,
    rawDeadline: o.deadline,
    startDate: o.hasScheduledDates ? new Date(o.startDate).toISOString() : undefined,
    endDate: o.hasScheduledDates ? new Date(o.endDate).toISOString() : undefined,
    hasScheduledDates: o.hasScheduledDates,
    isExpired: dInfo.isExpired,
    prize: o.prize || '',
    skills: o.skills || ['Tech'],
    description: o.description,
    officialUrl: o.officialUrl,
    imageUrl: o.imageUrl,
    views: o.views,
    applyClicks: o.applyClicks,
    featured: o.featured,
    stipend: o.stipend,
    eligibility: o.eligibility,
    teamSize: o.teamSize,
    additionalInfo: o.additionalInfo,
    location: o.location,
    source: o.source
  };
}

export function Landing() {
  const [allOpps, setAllOpps] = useState<Opp[]>([]);
  const [counts, setCounts] = useState<Map<string, number>>();
  const [cardsLoading, setCardsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivityItem[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    getRecentPlatformActivities(4)
      .then((acts) => {
        if (mounted) {
          setRecentActivities(acts);
          setActivitiesLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setActivitiesLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getPublishedOpportunities(undefined, 50)
      .then(async page => {
        if (!active) return;
        setAllOpps(page.opportunities.map(toCard));
        setCardsLoading(false);
        const totals = await getCategoryCounts(page);
        if (active) setCounts(totals);
      })
      .catch(() => { if (active) { setFailed(true); setCardsLoading(false); } });

    getCommunityPosts(false, undefined, 2)
      .then((posts) => {
        if (active) setCommunityPosts(posts);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // If an opportunity is marked featured by admin, prioritize it in featured/trending
  const featuredOpps = allOpps.filter(o => o.featured);
  const [featuredIndex, setFeaturedIndex] = useState(0);

  const prevFeatured = () => {
    const listLen = featuredOpps.length || allOpps.length || 1;
    setFeaturedIndex((i) => (i <= 0 ? listLen - 1 : i - 1));
  };

  const nextFeatured = () => {
    const listLen = featuredOpps.length || allOpps.length || 1;
    setFeaturedIndex((i) => (i + 1) % listLen);
  };

  const currentFeaturedOpp = featuredOpps.length > 0
    ? featuredOpps[featuredIndex % featuredOpps.length]
    : allOpps[featuredIndex % allOpps.length] || allOpps[0];

  const trending = featuredOpps.length > 0 
    ? [...featuredOpps, ...allOpps.filter(o => !o.featured)].slice(0, 6)
    : allOpps.slice(0, 6);
  const hackathons = allOpps.filter((o) => ['Hackathons', 'Competitions'].includes(o.cat));
  const internships = allOpps.filter((o) => ['Internships', 'Fellowships', 'Startup Programs'].includes(o.cat));
  const events = allOpps.filter((o) => ['Events', 'Workshops', 'Conferences'].includes(o.cat));
  const feedItems = communityPosts;

  return (
    <div className="space-y-8">
      {/* ============================================================ */}
      {/* DASHBOARD GRID: CENTER CONTENT (Hero + Trending) + RIGHT (Featured + Recent) */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* CENTER COLUMN (Hero Section + Trending Opportunities) */}
        <div className="xl:col-span-8 space-y-6 min-w-0">
          <div className="pm-glass home-hero rounded-[28px] p-5 sm:p-8 relative overflow-hidden">
            <div className="pointer-events-none absolute -top-16 -right-16 w-72 sm:w-80 h-72 sm:h-80 rounded-full bg-blue-400/15 blur-3xl max-w-full" />
            <div className="relative flex items-center justify-between gap-6">
              <div className="md:max-w-md w-full">
                <div className="relative">
                  <img src="/pixel-stack.svg" alt="" className="home-hero-art pointer-events-none absolute md:hidden" />
                  <h1 className="relative font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold md:font-black text-[#0e1b33] tracking-tight leading-[1.12]">
                    Discover. Share.<br />
                    <span className="text-[#2563eb] dark:text-sky-400">Earn Pixels.</span>
                  </h1>
                  <p className="relative text-[13px] sm:text-sm text-slate-600 leading-relaxed mt-3 md:mt-3.5 max-w-sm">
                    <span className="md:hidden">Hackathons, internships and tech events in one place.</span>
                    <span className="hidden md:inline">Find hackathons, internships, events, workshops and scholarships curated for the next generation of tech builders.</span>
                  </p>
                </div>
                <div className="relative mt-4 md:mt-6 flex items-center gap-2.5 md:gap-3 sm:flex-wrap">
                  <Link to="/opportunities" aria-label="Explore Opportunities" className="flex-1 sm:flex-none inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#0e1b33] hover:bg-[#162B45] text-white px-3 sm:px-6 py-3 text-xs font-bold shadow-md shadow-slate-900/10 transition active:scale-[0.98]">
                    <span>Explore<span className="max-[360px]:hidden"> Opportunities</span></span>
                    <ArrowRight size={14} className="shrink-0" />
                  </Link>
                  <Link to="/submit" aria-label="Share an Opportunity" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full pm-glass-control hover:bg-white text-[#0e1b33] px-4 sm:px-6 py-3 text-xs font-bold shadow-xs transition active:scale-[0.98]">
                    <Upload size={14} className="text-[#2563eb] dark:text-sky-400" />
                    <span>Share<span className="hidden sm:inline"> an Opportunity</span></span>
                  </Link>
                </div>
              </div>

              {/* 3D Crystal Blue Orb matching reference */}
              <div className="relative hidden md:flex items-center justify-center shrink-0 w-52 h-52 lg:w-72 lg:h-72 my-auto ml-auto">
                <img
                  src="/hero-orb.jpg"
                  alt="Pixel Minds Tech Orb"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain drop-shadow-xl select-none pointer-events-none rounded-full"
                />
                {/* Floating Node Badges */}
                <div className="absolute top-10 left-2 rounded-full pm-glass-control shadow-md p-2.5 text-[#2563eb] flex items-center justify-center">
                  <Code2 size={18} />
                </div>
                <div className="absolute top-4 right-8 rounded-full bg-[#2563eb] text-white shadow-md p-2.5 flex items-center justify-center">
                  <GraduationCap size={18} />
                </div>
                <div className="absolute bottom-8 right-3 rounded-full pm-glass-control shadow-md p-2.5 text-[#2563eb] flex items-center justify-center">
                  <Calendar size={18} />
                </div>
              </div>
            </div>
          </div>

          <TrendingOpportunities opportunities={trending} loading={cardsLoading} failed={failed} />
        </div>

        {/* RIGHT COLUMN (Featured Opportunity Card + Recent Activity) */}
        <div className="xl:col-span-4 space-y-6 w-full grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-1 gap-5 xl:gap-6">
          {/* Featured Opportunity Section */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-black text-[#0e1b33] tracking-tight">Featured Opportunity</h2>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={prevFeatured}
                  aria-label="Previous featured"
                  className="grid h-8 w-8 place-items-center rounded-full pm-glass-control text-slate-700 shadow-xs transition hover:text-blue-600 cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={nextFeatured}
                  aria-label="Next featured"
                  className="grid h-8 w-8 place-items-center rounded-full pm-glass-control text-slate-700 shadow-xs transition hover:text-blue-600 cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {cardsLoading ? <CardSkeleton /> : currentFeaturedOpp
              ? <OppCard o={currentFeaturedOpp} variant="dark" />
              : <p className="text-sm">{failed ? 'Unable to load opportunities.' : 'No open opportunities right now.'}</p>}
          </div>

          {/* Recent Activity Section */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-black text-[#0e1b33] dark:text-white tracking-tight">Recent Activity</h2>
              <Link to="/feed" className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 transition pm-glass-control px-3 py-1.5 rounded-full shadow-2xs">
                <span>View all</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="pm-glass-card rounded-[24px] p-4 sm:p-5 space-y-3.5">
              {activitiesLoading ? (
                <div className="py-6 text-center text-xs text-slate-400">Loading recent activities...</div>
              ) : recentActivities.length === 0 ? (
                <div className="py-6 px-4 text-center">
                  <div className="mx-auto w-10 h-10 rounded-full bg-blue-50 dark:bg-sky-500/15 border border-blue-100 dark:border-sky-400/30 flex items-center justify-center text-blue-600 dark:text-sky-300 mb-2">
                    <Layers size={16} />
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">No recent activity yet</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-[200px] mx-auto">
                    Platform activities will appear as members join and share opportunities.
                  </p>
                </div>
              ) : (
                recentActivities.map((act) => {
                  const isOpp = act.type === 'opportunity';
                  const isPost = act.type === 'post';
                  const isMember = act.type === 'member';

                  return (
                    <div key={act.id} className="flex items-center gap-3">
                      <div
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold shadow-2xs ${
                          isOpp
                            ? 'bg-amber-100/90 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30'
                            : isPost
                            ? 'bg-indigo-100/90 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30'
                            : isMember
                            ? 'bg-blue-100/90 text-blue-700 border border-blue-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30'
                            : 'bg-slate-100 text-slate-700 border border-slate-200 dark:bg-white/10 dark:text-slate-200 dark:border-white/15'
                        }`}
                      >
                        {isOpp ? (
                          <Trophy size={15} className="text-amber-600 dark:text-amber-300" />
                        ) : isPost ? (
                          <MessageSquare size={15} className="text-indigo-600 dark:text-indigo-300" />
                        ) : isMember ? (
                          <UserPlus size={15} className="text-blue-600 dark:text-sky-300" />
                        ) : (
                          <Activity size={15} className="text-sky-600 dark:text-sky-300" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-[#0e1b33] dark:text-white font-bold truncate">
                          {act.title}
                        </p>
                        {act.subtitle && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">
                            {act.subtitle}
                          </p>
                        )}
                        <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock size={10} className="text-slate-400 shrink-0" />
                          <span>{act.timeAgo}</span>
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* SECONDARY SECTIONS: Categories, Hackathons, Internships, etc. */}
      {/* ============================================================ */}
      <div className="space-y-7 sm:space-y-10">
        <CategorySlider counts={counts} failed={failed} />
        <Advertisement placement="home" />
        <OpportunityCollection
          title="Upcoming Hackathons & Competitions"
          category="Hackathons"
          items={hackathons}
          loading={cardsLoading}
          failed={failed}
        />
        <OpportunityCollection
          title="Internships & Fellowships"
          category="Internships"
          items={internships}
          loading={cardsLoading}
          failed={failed}
        />
        <OpportunityCollection
          title="Tech Events & Workshops"
          category="Events"
          items={events}
          loading={cardsLoading}
          failed={failed}
        />

        {/* Community Activity & Leaderboard Preview */}
        <section className="grid gap-6 md:grid-cols-3">
          <div className="space-y-4 md:col-span-2">
            <SectionTitle t="Community Pulse" to="/feed" subtitle="Real-time discussions from fellow builders" />
            {feedItems.length > 0 ? (
              feedItems.slice(0, 2).map((p: any) => (
                <PostCard key={p.id} p={p} />
              ))
            ) : (
              <div className="rounded-2xl pm-glass-card border border-white/90 p-6 text-center text-slate-500 shadow-2xs">
                <MessageSquare size={28} className="mx-auto text-blue-500/50 mb-2" />
                <p className="text-xs font-bold text-[#0e1b33]">No community posts yet</p>
                <p className="text-[11px] text-slate-500 mt-1">Be the first to share your hackathon experience or project ideas in the feed!</p>
                <Link to="/feed" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700">
                  <span>Visit Feed</span> &rarr;
                </Link>
              </div>
            )}
          </div>
          <div>
            <SectionTitle t="Top Pixel Holders" to="/leaderboard" />
            <Mini title="Monthly Ranks" />
          </div>
        </section>

        {/* FAQ Section */}
        <FAQSection />

        {/* Share CTA Banner */}
        <section className="rounded-3xl border border-white/90 pm-glass-card p-8 sm:p-12 text-center text-[#0e1b33] shadow-sm relative overflow-hidden">
          <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-blue-400/10 blur-3xl" />
          <h2 className="text-2xl font-black tracking-tight text-[#0e1b33] sm:text-3xl font-display">
            Found an exciting tech opportunity?
          </h2>
          <p className="mx-auto mt-2.5 max-w-lg text-sm text-slate-600">
            Submit hackathons, events, or internships. Once verified, you'll earn +<ApprovalAmount /> Pixels and help hundreds of students apply.
          </p>
          <Link to="/submit">
            <button className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#112240] hover:bg-[#1a335e] px-8 py-3 text-sm font-bold text-white shadow-md shadow-slate-900/10 active:scale-[0.98] transition cursor-pointer">
              <Upload size={16} />
              <span>Share an Opportunity</span>
            </button>
          </Link>
        </section>
      </div>
    </div>
  );
}

// ==========================================
// OPPORTUNITIES DISCOVERY PAGE
// ==========================================
export function Opportunities() {
  const [sp, setSp] = useSearchParams();
  const location = useLocation();
  const { saved } = useApp();
  const isSavedFilter = location.pathname === '/bookmarks' || sp.get('saved') === 'true';
  const [q, setQ] = useState(sp.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(sp.get('q') || '');
  const [c, setCat] = useState(sp.get('cat') || 'All');
  const [m, setM] = useState('Any');
  const [d, setD] = useState('Any');
  const [s, setS] = useState('deadline');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const PAGE_SIZE = 12;
  const [firestoreOpps, setFirestoreOpps] = useState<Opp[]>([]);
  const [savedPosts, setSavedPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);

  // Load saved community posts when in savedBookmarks mode
  useEffect(() => {
    if (isSavedFilter) {
      getCommunityPosts(false)
        .then((posts) => {
          const matched = posts.filter((p) => saved.includes('p' + p.id) || saved.includes(String(p.id)));
          setSavedPosts(matched);
        })
        .catch(() => {});
    } else {
      setSavedPosts([]);
    }
  }, [isSavedFilter, saved]);

  // Debounce search input by 300ms to eliminate network race conditions and lag
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQ(q);
    }, 300);
    return () => clearTimeout(handler);
  }, [q]);

  useEffect(() => {
    setQ(sp.get('q') || '');
    setCat(sp.get('cat') || 'All');
  }, [sp]);

  useEffect(() => {
    setCurrentPage(1);
  }, [c, debouncedQ, m, d, s, isSavedFilter, saved]);

  useEffect(() => {
    if (location.hash === '#discover-opportunities' || location.hash === '#faq') {
      const targetId = location.hash.replace('#', '');
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [location.hash]);

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    const savedIds = saved.filter((id) => !id.startsWith('p'));
    const modeFilter = m === 'Online' ? 'online' : (m === 'Offline' || m === 'Onsite') ? 'offline' : m === 'Hybrid' ? 'hybrid' : undefined;
    const closingWithinDays = d === '10' || d === '30' ? Number(d) : undefined;
    getPublishedOpportunities((currentPage - 1) * PAGE_SIZE, PAGE_SIZE, c !== 'All' ? c : undefined, debouncedQ || undefined, {
      mode: modeFilter,
      closingWithinDays,
      savedIds: isSavedFilter ? savedIds : undefined,
      sortBy: s === 'deadline' ? 'deadline' : 'newest'
    })
      .then((res) => {
        if (!isCurrent) return;
        setFirestoreOpps(res.opportunities.map(toCard));
        setTotalCount(res.totalCount);
      })
      .catch(() => {})
      .finally(() => {
        if (isCurrent) setLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [c, debouncedQ, m, d, s, isSavedFilter, saved, currentPage]);

  // Count how many verified opportunities or community posts in current scope match saved IDs
  const savedCount = useMemo(() => {
    return saved.length + savedPosts.length;
  }, [saved, savedPosts]);
  const list = firestoreOpps;

  useEffect(() => {
    if (!loading) setCurrentPage((page) => Math.min(page, Math.max(1, Math.ceil(totalCount / PAGE_SIZE))));
  }, [loading, totalCount]);

  const sel =
    'rounded-full border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162B45] px-4 py-2 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-blue-500 shadow-xs cursor-pointer hover:border-blue-400 transition';

  return (
    <W id="discover-opportunities" className="py-4 sm:py-8 space-y-4 sm:space-y-7 scroll-mt-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="font-['Outfit',sans-serif] text-2xl font-extrabold tracking-tight text-[#16171D] sm:text-4xl flex items-center gap-2.5">
            {isSavedFilter ? (
              <>
                <Bookmark className="text-sky-500 fill-sky-500" size={26} />
                <span>Saved Bookmarks</span>
              </>
            ) : (
              <span>Discover Opportunities</span>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-[#7D756C] mt-1 max-w-xl">
            {isSavedFilter
              ? 'All tech programs, hackathons, and internships you have marked for easy tracking.'
              : 'Search hackathons, internships, fellowships, and tech conferences worldwide curated for modern builders.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link to="/find-team" className="lg:hidden inline-flex gap-1 items-center text-sm font-bold text-blue-700 dark:text-sky-300 min-h-11">
            <U size={17}/> Find a Team
          </Link>
          <Link to="/submit" className="shrink-0">
            <Btn className="!text-xs !py-2 !px-3.5 sm:!py-2.5 sm:!px-4">
              + Share Opportunity
            </Btn>
          </Link>
        </div>
      </div>

      {/* Active Search Query Indicator (Main Search Bar in Header drives this) */}
      {q && (
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>Filtering by search:</span>
          <span className="font-bold text-blue-600 dark:text-sky-400 bg-blue-50 dark:bg-white/10 px-3 py-1 rounded-full border border-blue-200 dark:border-white/10 flex items-center gap-2 shadow-xs">
            "{q}"
            <button
              onClick={() => {
                setQ('');
                setSp((prev) => {
                  prev.delete('q');
                  return prev;
                });
              }}
              className="hover:text-rose-500 cursor-pointer font-bold ml-0.5"
              title="Clear search"
            >
              ×
            </button>
          </span>
        </div>
      )}

      {/* Category Filter Chips: touch-swipe on mobile, thin conditional scrollbar on desktop */}
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1.5 md:mx-0 md:px-0 md:pb-2 md:pm-scrollbar-x">
        <button
          onClick={() => {
            setSp((prev) => {
              if (isSavedFilter) prev.delete('saved');
              else prev.set('saved', 'true');
              return prev;
            });
          }}
          className={`shrink-0 rounded-full border-2 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-bold transition duration-200 cursor-pointer flex items-center gap-1.5 ${
            isSavedFilter
              ? 'border-sky-500 bg-sky-500 text-white shadow-md shadow-sky-500/25'
              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162B45] text-slate-700 dark:text-slate-100 hover:text-sky-500'
          }`}
        >
          <Bookmark size={13} fill={isSavedFilter ? 'currentColor' : 'none'} />
          <span>Bookmarks ({savedCount})</span>
        </button>
        {['All', ...cats].map((x) => {
          const isActive = c === x;
          return (
            <button
              key={x}
              onClick={() => {
                setCat(x);
                setSp((prev) => {
                  if (x !== 'All') prev.set('cat', x);
                  else prev.delete('cat');
                  return prev;
                });
              }}
              className={`shrink-0 rounded-full border-2 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-bold transition duration-200 cursor-pointer ${
                isActive
                  ? 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-500/25'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162B45] text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#1c3656] hover:text-blue-600 dark:hover:text-sky-300'
              }`}
            >
              {x}
            </button>
          );
        })}
      </div>

      {/* Dropdown Filters & Counter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        <select className={sel} value={m} onChange={(e) => setM(e.target.value)}>
          {['Any mode', 'Online', 'Offline', 'Hybrid'].map((x) => (
            <option key={x} value={x.startsWith('Any') ? 'Any' : x} className="bg-white dark:bg-[#162B45] text-[#0e1b33] dark:text-white">
              {x}
            </option>
          ))}
        </select>

        <select className={sel} value={d} onChange={(e) => setD(e.target.value)}>
          <option value="Any" className="bg-white dark:bg-[#162B45] text-[#0e1b33] dark:text-white">Any deadline</option>
          <option value="10" className="bg-white dark:bg-[#162B45] text-[#0e1b33] dark:text-white">Closing in 10 days</option>
          <option value="30" className="bg-white dark:bg-[#162B45] text-[#0e1b33] dark:text-white">Closing in 30 days</option>
        </select>

        <select className={sel} value={s} onChange={(e) => setS(e.target.value)}>
          <option value="deadline" className="bg-white dark:bg-[#162B45] text-[#0e1b33] dark:text-white">Sort: Closing soon</option>
          <option value="new" className="bg-white dark:bg-[#162B45] text-[#0e1b33] dark:text-white">Sort: Newest</option>
        </select>

        <span className="shrink-0 sm:ml-auto self-center text-xs font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap pl-2">
          <b className="text-blue-600 dark:text-sky-400 font-extrabold">{totalCount}</b> opportunities available
        </span>
      </div>

      {/* Grid List */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {list.map((o, index) => (
              <Fragment key={o.id}>
                <OppCard o={o} />
                {!isSavedFilter && index === 7 && <Advertisement placement="listing" />}
              </Fragment>
            ))}
          </div>
          <Pagination
            currentPage={currentPage}
            totalPages={Math.ceil(totalCount / PAGE_SIZE)}
            totalItems={totalCount}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
          />

          {/* Bookmarked Feed Community Posts Section */}
          {isSavedFilter && savedPosts.length > 0 && (
            <div className="pt-6 border-t border-slate-200/70 dark:border-slate-800/70 space-y-4">
              <div className="flex items-center gap-2">
                <Bookmark className="text-blue-600 dark:text-sky-400" size={18} />
                <h3 className="font-['Outfit',sans-serif] text-base font-bold text-slate-900 dark:text-white">
                  Saved Community Posts ({savedPosts.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedPosts.map((p) => (
                  <PostCard key={p.id} p={p} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!list.length && (!isSavedFilter || !savedPosts.length) && !loading && (
        <Card className="py-16 text-center pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
          {isSavedFilter ? (
            <div className="space-y-3">
              <Bookmark size={40} className="mx-auto text-sky-500/60" />
              <p className="font-['Outfit',sans-serif] text-base font-bold text-[#16171D]">No bookmarked opportunities yet</p>
              <p className="text-xs text-[#7D756C] max-w-sm mx-auto">
                Click the bookmark ribbon on any hackathon, internship, or competition card to save it here for quick reference.
              </p>
              <button
                onClick={() => setSp((prev) => { prev.delete('saved'); return prev; })}
                className="mt-3 inline-block px-5 py-2.5 rounded-full bg-[#112240] text-xs font-bold text-white hover:bg-[#1a335e] transition cursor-pointer shadow-xs"
              >
                Browse All Opportunities
              </button>
            </div>
          ) : (
            <div>
              <p className="font-['Outfit',sans-serif] text-base font-bold text-[#16171D] dark:text-white">No opportunities matched your criteria</p>
              <p className="text-xs text-[#7D756C] dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {q
                  ? `No active opportunities found matching "${q}". Try one of the popular categories below or reset your filters:`
                  : 'Try resetting your filters or submit an opportunity you know!'}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 max-w-md mx-auto">
                {['Hackathons', 'Internships', 'Fellowships', 'Competitions', 'AI', 'React'].map((kw) => (
                  <button
                    key={kw}
                    onClick={() => {
                      setQ(kw);
                      setSp((prev) => {
                        prev.set('q', kw);
                        return prev;
                      });
                    }}
                    className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-900/40 hover:text-blue-600 transition cursor-pointer"
                  >
                    {kw}
                  </button>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                {q && (
                  <button
                    onClick={() => {
                      setQ('');
                      setSp((prev) => {
                        prev.delete('q');
                        return prev;
                      });
                    }}
                    className="px-4 py-2 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162B45] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition shadow-xs cursor-pointer"
                  >
                    Clear Search
                  </button>
                )}
                <button
                  onClick={() => {
                    setQ('');
                    setCat('All');
                    setM('Any');
                    setD('Any');
                    setSp(new URLSearchParams());
                  }}
                  className="px-4 py-2 rounded-full bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 transition shadow-xs cursor-pointer"
                >
                  Reset All Filters
                </button>
                <Link to="/submit" className="inline-block">
                  <Btn className="!text-xs !py-2 !px-4">Share an Opportunity</Btn>
                </Link>
              </div>
            </div>
          )}
        </Card>
      )}
    </W>
  );
}

// ==========================================
// OPPORTUNITY DETAILS PAGE
// ==========================================
export function OppDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const viewerId = user?.uid;
  const [application, setApplication] = useState<UserApplication>();
  useEffect(() => {
    if (!viewerId || !id) return;
    let active = true;
    getApplication(viewerId, id).then(app => { if (active && app) setApplication(app); }).catch(() => {});
    return () => { active = false; };
  }, [viewerId, id]);
  const tracked = application && application.userId === user?.uid && application.opportunityId === id ? application : undefined;
  const defaultOpp = initialOpps.find((x) => String(x.id) === String(id));
  const [firestoreOpp, setFirestoreOpp] = useState<Opp | null>(null);
  const [loadedId, setLoadedId] = useState<string>();
  const loading = !defaultOpp && loadedId !== id;
  const [showReportModal, setShowReportModal] = useState(false);
  const { saved, toggle, link, copy, trackApplication, code, say } = useApp();
  const pool = useRecommendationPool(saved);

  useEffect(() => {
    let active = true;
    if (!id) return;
    getOpportunityById(id).then(item => {
      if (!active) return;
      setFirestoreOpp(item ? toCard(item) : null);
      if (item) incrementOpportunityViews(id);
    }).finally(() => { if (active) setLoadedId(id); });
    return () => { active = false; };
  }, [id]);

  const [selectedImgIdx, setSelectedImgIdx] = useState(0);

  const o = firestoreOpp && String(firestoreOpp.id) === id ? firestoreOpp : defaultOpp;
  const related = useMemo(() => {
    if (!o || !pool) return [];
    const ids = new Set(saved);
    return rankRecommendations(pool, {
      current: { id: String(o.id), title: o.title, category: o.cat, skills: o.skills,
        mode: o.mode.toLowerCase() as Opportunity['mode'] },
      savedOpportunities: pool.filter(row => ids.has(row.id)),
      profile: userProfile, limit: 3
    }).map(toCard);
  }, [o, pool, saved, userProfile]);

  useEffect(() => {
    if (o) {
      applySeoMetadata(buildOpportunitySeo(o));
    }
  }, [o]);

  if (loading) {
    return (
      <div className="grid gap-5 py-6 sm:grid-cols-2"><CardSkeleton /><CardSkeleton /></div>
    );
  }

  if (!o) {
    return <Navigate to="/404" state={{ attemptedPath: `/opportunities/${id}` }} replace />;
  }

  const catMeta = getCategoryMeta(o.cat);
  const Ic = catMeta.Icon;
  const isSaved = saved.includes(String(o.id));

  const ref = link('/opportunities/' + o.id);
  const images = parseOpportunityImages(o.imageUrl);

  const handleApply = () => {
    if (!user) {
      sessionStorage.setItem('pm_auth_redirect', `/opportunities/${o.id}`);
      navigate('/login');
      say('Please sign in or register to apply for opportunities.');
      return;
    }
    if (id) incrementApplyClicks(id);
    void trackApplication({
      id: o.id,
      title: o.title,
      organizer: o.org,
      category: o.cat,
      mode: o.mode,
      deadline: o.deadline,
      officialUrl: o.officialUrl
    }).then(app => { if (app) setApplication(app); });
    const targetUrl = o.officialUrl || `https://www.google.com/search?q=${encodeURIComponent(o.title + ' ' + o.org + ' apply')}`;
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <W className="py-6 space-y-7">
      {/* Back Button */}
      <div>
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full pm-glass-control text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 transition cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back</span>
        </button>
      </div>

      {/* Banner Header - Celestial Dark Glass */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#112240] via-[#1d3557] to-[#1e40af] p-7 text-white sm:p-10 shadow-xl border border-blue-400/30">
        {/* Subtle warm celestial glow and orbital arc */}
        <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-sky-500/15 blur-3xl" />
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -bottom-10 h-72 w-72 text-sky-400/15"
          viewBox="0 0 200 200"
          fill="none"
        >
          <circle cx="100" cy="100" r="90" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 3" />
          <circle cx="100" cy="100" r="60" stroke="currentColor" strokeWidth="1" />
          <path d="M10 100 Q 100 20 190 100" stroke="currentColor" strokeWidth="0.8" opacity="0.6" />
        </svg>

        <div className="relative z-10 flex flex-wrap items-center gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md px-3.5 py-1 text-xs font-bold text-[#DFB76C] border border-white/15 shadow-xs">
            <Ic size={13} className="text-[#DFB76C]" />
            {o.cat}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/5 backdrop-blur-md px-3 py-1 text-xs font-semibold text-white/70 border border-white/10">
            <MapPin size={11} className="text-sky-300" />
            {o.location ? `${o.mode} (${o.location})` : o.mode}
          </span>
        </div>

        <h1 className="relative z-10 font-['Outfit',sans-serif] text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl text-white">
          {o.title}
        </h1>
        <p className="relative z-10 mt-2 text-sm sm:text-base font-medium text-white/75">
          Organized by <span className="text-sky-300 font-semibold">{o.org}</span>
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main Details */}
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [Calendar, 'Deadline', !Number.isFinite(o.days) ? 'Rolling' : o.isExpired || o.days <= 0 ? `${o.deadline} · Closed` : `${o.deadline} · ${o.days === 1 ? '1d left' : `${o.days}d left`}`],
              [MapPin, 'Mode / Location', o.location ? `${o.mode} (${o.location})` : o.mode],
              [Trophy, 'Reward / Prize', o.prize || (o.stipend ? `Stipend: ${o.stipend}` : 'Not specified')],
              [Layers, 'Category', o.cat]
            ].map(([I, l, v]: any) => (
              <Card key={l} className="min-w-0 [overflow-wrap:anywhere] p-3 sm:p-4 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                <div className="flex items-center justify-between">
                  <I size={17} className="text-sky-500" />
                </div>
                <p className="mt-3 text-[10px] font-bold text-[#8C827A] uppercase tracking-wider">{l}</p>
                <p className="text-xs font-extrabold text-[#16171D] mt-0.5 whitespace-normal leading-relaxed">{v}</p>
              </Card>
            ))}
          </div>

          {/* Banner Media if uploaded */}
          {images.length > 0 && (
            <div className="space-y-3">
              <div className="rounded-3xl overflow-hidden border border-black/10 shadow-sm max-h-96 bg-slate-100">
                <img src={images[selectedImgIdx] || images[0]} alt={o.title} loading="lazy" decoding="async" className="w-full max-h-96 object-cover transition-all duration-300" />
              </div>
              {images.length > 1 && (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {images.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedImgIdx(idx)}
                      className={`relative w-20 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                        selectedImgIdx === idx ? 'border-sky-500 shadow-md ring-2 ring-sky-500/30' : 'border-black/10 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={imgUrl} alt={`Thumbnail ${idx + 1}`} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <Card className="p-6 sm:p-7 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33] space-y-6">
            <div>
              <h2 className="font-['Outfit',sans-serif] text-lg font-bold text-[#16171D]">About the Opportunity</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4A453F] whitespace-pre-line [overflow-wrap:anywhere]">
                {renderWithHashtags(
                  o.description ||
                    `${o.title}, organized by ${o.org}, is a verified ${o.mode.toLowerCase()} program tailored for ambitious developers and students. Applications close on ${o.deadline}. Register early to secure your spot.`
                )}
              </p>
            </div>

            {/* Additional specifications */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-black/8 pt-5 text-xs">
              {o.stipend && (
                <div className="p-3 rounded-2xl bg-black/[0.03] border border-black/5">
                  <span className="font-semibold text-[#8C827A] block">Stipend / Grant:</span>
                  <span className="font-bold text-[#16171D] text-sm mt-0.5 block">{o.stipend}</span>
                </div>
              )}
              {o.teamSize && (
                <div className="p-3 rounded-2xl bg-black/[0.03] border border-black/5">
                  <span className="font-semibold text-[#8C827A] block">Team Size:</span>
                  <span className="font-bold text-[#16171D] text-sm mt-0.5 block">{o.teamSize}</span>
                </div>
              )}
              {o.eligibility && (
                <div className="sm:col-span-2 p-3 rounded-2xl bg-black/[0.03] border border-black/5">
                  <span className="font-semibold text-[#8C827A] block">Eligibility Criteria:</span>
                  <span className="font-bold text-[#16171D] mt-0.5 block">{o.eligibility}</span>
                </div>
              )}
              {o.additionalInfo && (
                <div className="sm:col-span-2 p-3 rounded-2xl bg-black/[0.03] border border-black/5">
                  <span className="font-semibold text-[#8C827A] block">Additional Instructions:</span>
                  <span className="text-[#4A453F] whitespace-pre-line mt-0.5 block [overflow-wrap:anywhere]">{renderWithHashtags(o.additionalInfo)}</span>
                </div>
              )}
            </div>

            <div className="border-t border-black/8 pt-5">
              <h2 className="font-['Outfit',sans-serif] text-sm font-bold uppercase tracking-wider text-[#16171D]">Skills &amp; Tech Stack</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {o.skills.map((s) => (
                  <Badge key={s} className="!px-3.5 !py-1 text-xs font-semibold !rounded-full bg-black/[0.05] text-[#2D2A26] border-black/8 hover:border-[#C5A059]/40">
                    {s}
                  </Badge>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* Sidebar Actions */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-3.5 p-5 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
            {o.isExpired || o.days <= 0 ? (
              <div className="space-y-2">
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-3.5 text-center">
                  <span className="text-xs font-bold text-amber-700 block">Applications Closed</span>
                  <span className="text-[11px] text-amber-600/80 block mt-0.5">The deadline for this opportunity has passed ({o.deadline}).</span>
                </div>
                {o.officialUrl && (
                  <button
                    type="button"
                    onClick={() => window.open(o.officialUrl, '_blank', 'noopener,noreferrer')}
                    className="w-full py-2.5 rounded-full border border-slate-200 bg-white/70 hover:bg-white text-slate-600 hover:text-[#0e1b33] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    View Official Archive
                    <ExternalLink size={13} />
                  </button>
                )}
              </div>
            ) : (
              <Btn onClick={handleApply} className="w-full !py-3 !rounded-full">
                {tracked ? 'Reopen official site' : 'Apply on Official Site'}
                <ExternalLink size={15} />
              </Btn>
            )}
            {tracked && (
              <Link to="/applications" className="block text-center text-xs font-bold text-blue-700 dark:text-sky-300">
                {tracked.status === 'confirmed' ? 'Registration confirmed' :
                  <RegistrationTimer appliedAt={tracked.appliedAt}>Confirm registration →</RegistrationTimer>}
                <span className="block mt-1">My Applications</span>
              </Link>
            )}

            <ReferBtn title={o.title} path={'/opportunities/' + o.id} className="w-full !py-3 !rounded-full" />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => toggle(String(o.id))}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-slate-200/90 dark:border-white/10 bg-white/80 hover:bg-white text-slate-700 hover:text-[#0e1b33] px-3.5 py-2.5 text-xs font-bold transition shadow-xs cursor-pointer select-none active:scale-[0.98] truncate"
              >
                <Bookmark size={14} fill={isSaved ? '#38BDF8' : 'none'} className={`shrink-0 ${isSaved ? 'text-sky-400' : 'text-slate-400'}`} />
                <span className="truncate">{isSaved ? 'Saved' : 'Save Bookmark'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowReportModal(true)}
                title="Report Opportunity"
                className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 py-2.5 rounded-full border border-slate-200/90 dark:border-white/10 bg-white/80 hover:bg-rose-50 hover:border-rose-300 text-slate-600 hover:text-rose-600 transition text-xs font-bold cursor-pointer shrink-0 shadow-xs select-none active:scale-[0.98] truncate"
              >
                <Flag size={14} className="shrink-0" />
                <span>Report</span>
              </button>
            </div>
          </Card>

          <Card className="p-5 pm-glass-card bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-sm text-slate-900 dark:text-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Your Referral Link</h3>
              <span className="shrink-0 rounded-full border border-blue-200/80 dark:border-blue-500/30 bg-blue-100/70 dark:bg-blue-500/15 px-2.5 py-1 text-[10px] font-bold text-blue-700 dark:text-blue-300">+<ReferralAmount /> Pixels</span>
            </div>
            {user ? (
              <>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Share code <b className="rounded-md bg-blue-100/80 dark:bg-blue-500/20 px-1.5 py-0.5 font-mono text-blue-900 dark:text-blue-200">{code}</b> with friends. Earn Pixels when they join.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={ref}
                    onFocus={(e) => e.target.select()}
                    aria-label="Your referral link"
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-slate-100 outline-none select-all shadow-2xs focus:border-blue-400 dark:focus:border-sky-500"
                  />
                  <button
                    type="button"
                    aria-label="Copy link"
                    onClick={() => {
                      copy(ref);
                      if (user?.uid && o?.id) {
                        recordOpportunityShare(user.uid, String(o.id));
                      }
                    }}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-95"
                  >
                    <Copy size={14} />
                    <span>Copy</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Sign up to access your referral link and earn +<ReferralAmount /> Pixels when peers register.
                </p>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center w-full min-h-9 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
                >
                  Sign up to access your referral link
                </Link>
              </div>
            )}
          </Card>
        </aside>
      </div>

      {/^hackathons?$/i.test(o.cat) && <HackathonTeams key={o.id} id={String(o.id)} />}
      <Advertisement key={o.id} placement="detail" />

      {/* Related Opportunities */}
      <section className="mt-12 pt-8 border-t border-black/8">
        <SectionTitle t="More Opportunities You Might Like" to="/opportunities" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {!pool && [1,2,3].map(i => <CardSkeleton key={i} />)}
          {pool && !related.length && <p className="text-sm">No other open opportunities right now.</p>}
          {related.map((x) => (
              <OppCard key={x.id} o={x} />
            ))}
        </div>
      </section>

      <ReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        targetType="opportunity"
        targetId={String(o.id)}
        targetTitle={o.title}
        targetContent={`${o.org} · ${o.cat} · ${o.description || ''}`}
      />
    </W>
  );
}

// ==========================================
// FEED PAGE
// ==========================================
export function Feed() {
  const { userProfile, user, refreshProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const userName = userProfile?.displayName || user?.displayName || (user ? 'Pixel Member' : 'Guest Builder');
  const pixels = userProfile?.pixels ?? 0;
  const [globalRank, setGlobalRank] = useState<number | null>(null);

  const hashtagQuery = searchParams.get('tag')?.trim().replace(/^#/, '') || '';
  const [searchFilter, setSearchFilter] = useState<string>(hashtagQuery ? `#${hashtagQuery}` : '');

  // Keep searchFilter in sync when URL search params change
  useEffect(() => {
    const tag = searchParams.get('tag')?.trim().replace(/^#/, '');
    const q = searchParams.get('q')?.trim();
    if (tag) {
      setSearchFilter(`#${tag}`);
    } else if (q) {
      setSearchFilter(q);
    }
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    if (user?.uid) {
      getUserGlobalRank(user.uid).then((res) => {
        if (mounted) setGlobalRank(res.rank);
      }).catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, [user?.uid, pixels]);

  // Always refresh latest profile data upon visiting Feed page to keep pixel count fresh
  useEffect(() => {
    if (user?.uid && refreshProfile) {
      refreshProfile();
    }
  }, [user?.uid]);

  const loadFeed = async () => {
    setRefreshing(true);
    try {
      const data = await getCommunityPosts(false);
      setPosts(data);
    } catch (err) {
      console.error('Failed to load feed:', err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, []);

  const allPosts = posts;

  // Filter posts based on active category and active hashtag/search filter
  const filteredPosts = allPosts.filter((p: any) => {
    const rawText = (p.text || '').toLowerCase();
    const rawTitle = (p.title || '').toLowerCase();
    const rawDesc = (p.description || '').toLowerCase();

    // 1. Hashtag / Keyword filter
    if (searchFilter.trim()) {
      const q = searchFilter.trim().toLowerCase();
      if (q.startsWith('#')) {
        const tagToken = q.slice(1);
        // Match hashtag token accurately (e.g. #React must not match #ReactNative unless requested)
        const hashtagRegex = new RegExp(`(^|\\s)#${tagToken}(\\b|[\\s.,!?])`, 'i');
        const matchesHashtag =
          hashtagRegex.test(rawText) ||
          hashtagRegex.test(rawTitle) ||
          hashtagRegex.test(rawDesc);
        if (!matchesHashtag) return false;
      } else {
        const terms = q.split(/\s+/).filter(Boolean);
        const corpus = `${rawTitle} ${rawDesc} ${rawText} ${(p.user || '').toLowerCase()} ${(p.category || '').toLowerCase()}`;
        const matchesSearch = terms.every((t) => corpus.includes(t));
        if (!matchesSearch) return false;
      }
    }

    // 2. Category filter
    if (filterCategory !== 'All') {
      const cat = (p.category || '').toLowerCase();
      const txt = typeof p.text === 'string' ? p.text.toLowerCase() : '';

      if (filterCategory === 'Upcoming Hackathons') {
        const isHack =
          cat === 'upcoming hackathon' ||
          cat === 'hackathon' ||
          cat === 'hackathons' ||
           txt.includes('upcoming hackathon:');
        if (!isHack) return false;
      } else if (filterCategory === 'Announcements') {
        const isAnnouncement =
          cat === 'announcement' ||
          cat === 'announcements' ||
          p.source === 'admin' ||
          txt.includes('[announcement]') ||
          txt.includes('announcement:');
        if (!isAnnouncement) return false;
      } else if (filterCategory === 'Events') {
        const isEvent = cat === 'event' || cat === 'events';
        if (!isEvent) return false;
      } else if (filterCategory === 'Internships') {
        const isInternship = cat === 'internship' || cat === 'internships';
        if (!isInternship) return false;
      } else if (filterCategory === 'Jobs') {
        const isJob = cat === 'job' || cat === 'jobs';
        if (!isJob) return false;
      } else if (filterCategory === 'Workshops') {
        const isWorkshop = cat === 'workshop' || cat === 'workshops';
        if (!isWorkshop) return false;
      } else if (filterCategory === 'Competitions') {
        const isCompetition = cat === 'competition' || cat === 'competitions';
        if (!isCompetition) return false;
      } else if (filterCategory === 'Conferences') {
        const isConference = cat === 'conference' || cat === 'conferences';
        if (!isConference) return false;
      } else if (filterCategory === 'Experiences' && cat !== 'experience' && cat !== 'experiences') {
        return false;
      } else if (filterCategory === 'Achievements' && cat !== 'achievement' && cat !== 'achievements') {
        return false;
      } else if (filterCategory === 'Ideas' && cat !== 'idea' && cat !== 'ideas') {
        return false;
      } else if (filterCategory === 'Learnings' && cat !== 'learning' && cat !== 'learnings') {
        return false;
      } else if (filterCategory === 'Other' && !['experience', 'achievement', 'idea', 'learning', 'upcoming hackathon', 'hackathon', 'announcement', 'event', 'internship', 'job', 'workshop', 'competition', 'conference'].includes(cat)) {
        return true;
      }
    }

    return true;
  });

  const UserProfileWidget = () => (
    <Card className="overflow-hidden pm-glass-card bg-white/45 backdrop-blur-2xl border border-white/60 shadow-[0_12px_36px_rgba(14,50,120,0.08)] text-[#0e1b33]">
      <div className="h-18 bg-gradient-to-r from-blue-600 to-indigo-600 relative overflow-hidden">
        <div className="absolute inset-0 bg-white/10" />
        <svg
          aria-hidden="true"
          className="absolute -right-4 -bottom-4 h-24 w-24 text-white/20"
          viewBox="0 0 100 100"
          fill="none"
        >
          <circle cx="50" cy="50" r="40" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="50" cy="50" r="25" stroke="currentColor" strokeWidth="1" />
        </svg>
      </div>
      <div className="relative z-10 -mt-8 px-4 pb-4">
        <div className="rounded-full ring-3 ring-white w-fit shadow-md">
          <Avatar
            name={userName}
            photoURL={userProfile?.photoURL || user?.photoURL || undefined}
            size={56}
          />
        </div>
        <p className="mt-2.5 font-['Outfit',sans-serif] font-bold text-[#0e1b33] text-sm">{userName}</p>
        {userProfile?.username && (
          <p className="text-[11px] font-semibold text-blue-600">@{userProfile.username}</p>
        )}
        <p className="text-xs text-blue-600 font-bold flex items-center gap-1.5 mt-0.5">
          <IconBadge size={13} className="text-blue-500" />
          {rankOf(pixels)}
        </p>

        <div className="mt-4 flex justify-between border-t border-slate-200/60 pt-3 text-xs">
          <span className="text-[#0e1b33] font-medium">Pixel Balance</span>
          <b className="text-blue-600 font-bold">{pixels} Pixels</b>
        </div>
        <div className="mt-2 flex justify-between text-xs">
          <span className="text-[#0e1b33] font-medium">Global Rank</span>
          <b className="text-[#0e1b33] font-bold">{globalRank ? `#${globalRank}` : (user ? 'Not ranked yet' : '—')}</b>
        </div>
      </div>
    </Card>
  );

  const QuickNavWidget = () => (
    <Card className="p-2 text-xs font-bold text-[#0e1b33] pm-glass-card bg-white/45 backdrop-blur-2xl border border-white/60 shadow-[0_8px_30px_rgba(14,50,120,0.06)]">
      <Link to="/opportunities" className="block rounded-xl px-3.5 py-2.5 hover:bg-blue-50/70 hover:text-blue-600 transition">
        Explore Opportunities
      </Link>
      <Link to="/leaderboard" className="block rounded-xl px-3.5 py-2.5 hover:bg-blue-50/70 hover:text-blue-600 transition">
        Leaderboard &amp; Badges
      </Link>
      <Link to="/profile" className="block rounded-xl px-3.5 py-2.5 hover:bg-blue-50/70 hover:text-blue-600 transition">
        My Submissions &amp; Activity
      </Link>
    </Card>
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto py-2 sm:py-4">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[240px_minmax(0,1fr)_290px] gap-5 items-start">
        {/* Left Sidebar: User Card (Visible on XL displays, stays sticky) */}
        <aside className="hidden xl:block space-y-4 sticky top-6">
          <UserProfileWidget />
          <QuickNavWidget />
        </aside>

        {/* Center Main Feed Column (min-w-0 guarantees responsiveness and prevents blowouts) */}
        <section className="space-y-4 min-w-0">
          <Link
            to="/find-team"
            aria-label="Find Teammates"
            className="feed-squad-link lg:hidden flex items-center gap-3 rounded-[22px] py-3 pl-3.5 pr-4 transition active:scale-[0.99]"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white shadow-md shadow-blue-600/20">
              <U size={23} />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-lg font-bold leading-tight tracking-tight">Find Teammates</span>
              <span className="block mt-0.5 text-xs text-slate-600">Team up for your next hackathon</span>
            </span>
            <span className="ml-auto grid size-9 shrink-0 place-items-center rounded-full pm-glass-control text-blue-600">
              <ArrowRight size={18} />
            </span>
          </Link>
          {/* Category Filters Bar */}
          <div className="rounded-3xl pm-glass-card bg-white/35 backdrop-blur-2xl border border-white/50 p-3 sm:p-4 text-[#0e1b33] dark:text-white shadow-[0_12px_36px_rgba(14,50,120,0.08)] flex flex-wrap items-center justify-between gap-3 lg:block lg:space-y-3">
            <div className="flex min-w-0 items-center justify-between gap-3">
              <span className="shrink-0 font-display font-bold text-sm text-[#0e1b33] dark:text-white">Community Feed</span>
              {/* Active Search / Hashtag / Category Filter Badge */}
              {(searchFilter || filterCategory !== 'All') && (
                <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-sky-400 bg-blue-50 dark:bg-sky-950/50 px-2.5 py-1 rounded-full border border-blue-200 dark:border-sky-800 font-bold truncate">
                  <span>Filtering: {searchFilter || filterCategory}</span>
                  <button
                    onClick={() => {
                      setSearchFilter('');
                      setFilterCategory('All');
                      setSearchParams((prev) => {
                        const copy = new URLSearchParams(prev);
                        copy.delete('tag');
                        copy.delete('q');
                        copy.delete('category');
                        return copy;
                      });
                    }}
                    className="hover:text-rose-500 cursor-pointer ml-1 font-bold text-sm leading-none"
                    title="Clear filter"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <label className="sr-only" htmlFor="feed-category-filter">Filter community posts by category</label>
              <select
                id="feed-category-filter"
                value={filterCategory}
                onChange={(event) => setFilterCategory(event.target.value)}
                className="max-w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="All">All Updates</option>
                <option value="Announcements">Announcements</option>
                <option value="Upcoming Hackathons">Hackathons</option>
                <option value="Events">Events</option>
                <option value="Internships">Internships</option>
                <option value="Jobs">Jobs</option>
                <option value="Workshops">Workshops</option>
                <option value="Experiences">Experiences</option>
                <option value="Achievements">Achievements</option>
                <option value="Ideas">Ideas</option>
                <option value="Learnings">Learnings</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Simple and small Create a Post trigger */}
          <div className="rounded-2xl pm-glass-card p-2.5 sm:p-3 flex items-center gap-2.5 shadow-xs">
            <Avatar
              name={userName}
              photoURL={userProfile?.photoURL || user?.photoURL || undefined}
              size={34}
            />
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="flex-1 text-left px-3.5 py-2 rounded-full bg-white/80 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-xs text-[#0e1b33] dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer shadow-2xs truncate font-medium"
            >
              Share an experience, idea, or upcoming hackathon...
            </button>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition cursor-pointer shrink-0 shadow-xs"
            >
              + Post
            </button>
          </div>

          {filteredPosts.length > 0 ? (
            filteredPosts.map((p: any) => (
              <PostCard
                key={p.id}
                p={p}
                onPostDeleted={(id) => setPosts(prev => prev.filter(item => String(item.id) !== String(id)))}
                onPostCreated={(newPost) => setPosts(prev => [newPost, ...prev])}
              />
            ))
          ) : (
            <Card className="text-center py-12 text-[#0e1b33] dark:text-slate-200 text-xs pm-glass-card bg-white/50 backdrop-blur-2xl border border-white/60 shadow-[0_12px_36px_rgba(14,50,120,0.08)]">
              <p className="font-bold text-sm text-[#0e1b33] dark:text-white mb-1">No posts in this category yet</p>
              <p className="mb-4 text-[#0e1b33] dark:text-slate-200 font-medium">Be the first to share an update, or browse all community updates.</p>
              <button
                onClick={() => setFilterCategory('All')}
                className="px-4 py-2 rounded-full bg-[#112240] hover:bg-[#1a335e] text-xs font-bold text-white transition cursor-pointer shadow-xs"
              >
                View All Posts
              </button>
            </Card>
          )}
        </section>

        {/* Right Sidebar: Deadlines & Trending (Always fully visible on LG and XL) */}
        <aside className="hidden lg:block space-y-4 sticky top-6">
          {/* On LG displays (when left column is hidden), show User Profile here so it is never lost */}
          <div className="xl:hidden space-y-4">
            <UserProfileWidget />
            <QuickNavWidget />
          </div>

          <Card className="p-4 sm:p-5 pm-glass-card bg-white/45 backdrop-blur-2xl border border-white/60 shadow-[0_12px_36px_rgba(14,50,120,0.08)] text-[#0e1b33]">
            <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-slate-200/50">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0e1b33] flex items-center gap-1.5">
                <IconClock size={14} className="text-blue-600" />
                <span>Closing Soon</span>
              </h3>
              <button
                onClick={loadFeed}
                disabled={refreshing}
                className="text-[11px] text-blue-600 hover:text-blue-700 hover:underline font-bold cursor-pointer disabled:opacity-50"
              >
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
            <div className="space-y-2">
              {[...initialOpps]
                .filter((o) => !o.isExpired && o.days > 0)
                .sort((a, b) => a.days - b.days)
                .slice(0, 3)
                .map((o) => (
                  <Link
                    key={o.id}
                    to={'/opportunities/' + o.id}
                    className="flex justify-between items-center text-xs group p-2 rounded-xl hover:bg-blue-50/50 border border-transparent hover:border-blue-100 transition"
                  >
                    <span className="truncate pr-2 font-bold text-[#0e1b33] group-hover:text-blue-600 transition">
                      {o.title}
                    </span>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[10px] border border-blue-200/60 shadow-2xs">
                      {o.days}d
                    </span>
                  </Link>
                ))}
            </div>
          </Card>

          <Mini />
        </aside>
      </div>

      {/* Create Post Dialog Modal */}
      {isCreateModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCreateModalOpen(false);
          }}
        >
          <div 
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl pm-glass-card bg-white/95 dark:bg-slate-900/95 p-5 sm:p-6 shadow-2xl border border-white/80 dark:border-slate-700 pm-scrollbar"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/60 dark:border-slate-800/60">
              <h2 className="text-sm font-bold text-[#0e1b33] dark:text-white font-['Outfit',sans-serif]">
                Create Community Post
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Close"
              >
                <X size={16} />
              </button>
            </div>

            <Composer
              isModal={true}
              onPostCreated={(newPost) => {
                setPosts(prev => [newPost, ...prev]);
                setIsCreateModalOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// PROFILE PAGE
// ==========================================
import { ReferralPanel as RP } from './pixels';

export function Profile() {
  const { userProfile, user, refreshProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState('Posts');
  const [userSubs, setUserSubs] = useState<Opp[]>([]);
  const [rawSubmissions, setRawSubmissions] = useState<Opportunity[]>([]);
  const [editing, setEditing] = useState(false);
  const [bioInput, setBioInput] = useState(userProfile?.bio ?? '');
  const [savingBio, setSavingBio] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const { say } = useApp();

  // Always refresh latest profile data upon visiting Profile page
  useEffect(() => {
    if (user?.uid && refreshProfile) {
      refreshProfile();
    }
  }, [user?.uid]);

  const [userApplications, setUserApplications] = useState<UserApplication[]>([]);

  const loadApplications = () => {
    if (user?.uid) {
      getUserApplications(user.uid).then(setUserApplications).catch(() => {});
    }
  };

  useEffect(() => {
    if (user?.uid) {
      loadApplications();
    }
  }, [user]);

  // URL query parameter tab syncing (e.g. from notification links or sidebar)
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) {
      const lower = tabParam.toLowerCase();
      if (lower === 'submissions' || lower === 'mysubmissions' || lower === 'my submissions' || lower === 'applications' || lower === 'myapplications' || lower === 'my applications') {
        navigate('/applications' + (lower.includes('submission') ? '?tab=submissions' : ''));
      } else {
        setTab(tabParam);
      }
    }
  }, [searchParams, navigate]);

  // Target User check for viewing other user's public profile
  const targetUid = searchParams.get('uid');
  const targetName = searchParams.get('name');
  const targetUsername = searchParams.get('u') || searchParams.get('username');
  const isViewingOtherUser = Boolean(
    (targetUid && (!user || targetUid !== user.uid)) ||
    (targetUsername && (!userProfile?.username || targetUsername.toLowerCase() !== userProfile.username.toLowerCase()))
  );

  const [otherUser, setOtherUser] = useState<UserType | null>(null);
  const [otherUserPosts, setOtherUserPosts] = useState<CommunityPost[]>([]);
  const [loadingOtherUser, setLoadingOtherUser] = useState(false);
  const [otherUserNotFound, setOtherUserNotFound] = useState(false);
  const [showReportUserModal, setShowReportUserModal] = useState(false);

  useEffect(() => {
    if (isViewingOtherUser) {
      let cancelled = false;
      setOtherUser(null);
      setOtherUserPosts([]);
      setLoadingOtherUser(true);
      setOtherUserNotFound(false);

      const resolveProfile = async () => {
        try {
          let profile: UserType | null = null;
          if (targetUsername) {
            profile = await getUserProfileByUsername(targetUsername);
          } else if (targetUid) {
            profile = await getUserProfile(targetUid);
          }

          if (cancelled) return;
          // Never render a stale or mismatched profile for the selected search result.
          if (targetUid && profile?.id !== targetUid) profile = null;
          if (targetUsername && profile?.username?.toLowerCase() !== targetUsername.replace(/^@/, '').toLowerCase()) profile = null;

          if (!profile) {
            setOtherUser(null);
            setOtherUserPosts([]);
            setOtherUserNotFound(true);
            return;
          }

          setOtherUser(profile);
          const posts = await getUserCommunityPosts(profile.id);
          if (!cancelled) setOtherUserPosts(posts || []);
        } catch (err) {
          if (cancelled) return;
          console.error('Failed to load user profile or posts:', err);
          setOtherUser(null);
          setOtherUserPosts([]);
          setOtherUserNotFound(true);
        } finally {
          if (!cancelled) setLoadingOtherUser(false);
        }
      };

      resolveProfile();
      return () => { cancelled = true; };
    }
  }, [isViewingOtherUser, targetUid, targetUsername, targetName]);

  // Sync inputs when userProfile loads
  useEffect(() => {
    if (userProfile && !editing) {
      setBioInput(userProfile.bio ?? '');
    }
  }, [userProfile, editing]);

  const userName = userProfile?.displayName || user?.displayName || 'Pixel Member';
  const userPixels = userProfile?.pixels ?? 0;

  const [userPosts, setUserPosts] = useState<CommunityPost[]>([]);
  const [userTransactions, setUserTransactions] = useState<PixelTransaction[]>([]);
  const [sharedOpps, setSharedOpps] = useState<Opp[]>([]);
  const [globalRank, setGlobalRank] = useState<number | null>(null);
  const [rankLoading, setRankLoading] = useState(true);

  useEffect(() => {
    if (user?.uid) {
      getUserGlobalRank(user.uid).then((res) => {
        setGlobalRank(res.rank);
        setRankLoading(false);
      }).catch(() => {
        setRankLoading(false);
      });

      getUserSubmissions(user.uid).then((subs) => {
        setRawSubmissions(subs);
        const mapped: Opp[] = subs.map((s) => {
          const dInfo = getOpportunityDeadlineInfo(s.deadline);
          return {
            id: s.id,
            title: s.title,
            org: s.organizer,
            cat: s.category,
            mode: s.mode ? s.mode.charAt(0).toUpperCase() + s.mode.slice(1) : 'Online',
            deadline: dInfo.formattedDeadline,
            days: dInfo.daysRemaining,
            rawDeadline: s.deadline,
            isExpired: dInfo.isExpired,
            prize: s.prize || '',
            skills: s.skills || ['Tech'],
            description: s.description,
            officialUrl: s.officialUrl
          };
        });
        setUserSubs(mapped);
      });

      getUserCommunityPosts(user.uid).then((posts) => {
        setUserPosts(posts);
      }).catch(() => {});

      getPixelTransactions(user.uid).then((txs) => {
        setUserTransactions(txs);
      }).catch(() => {});

      getSharedOpportunities(user.uid).then((shared) => {
        const mapped: Opp[] = shared.map((o) => {
          const dInfo = getOpportunityDeadlineInfo(o.deadline);
          return {
            id: o.id,
            title: o.title,
            org: o.organizer,
            cat: o.category,
            mode: o.mode ? o.mode.charAt(0).toUpperCase() + o.mode.slice(1) : 'Online',
            deadline: dInfo.formattedDeadline,
            days: dInfo.daysRemaining,
            rawDeadline: o.deadline,
            isExpired: dInfo.isExpired,
            prize: o.prize || '',
            skills: o.skills || ['Tech'],
            description: o.description,
            officialUrl: o.officialUrl,
            imageUrl: o.imageUrl
          };
        });
        setSharedOpps(mapped);
      }).catch(() => {});
    }
  }, [user, searchParams]);

  // Re-fetch transactions whenever the Transactions tab is selected
  useEffect(() => {
    if (user?.uid && tab === 'Transactions') {
      getPixelTransactions(user.uid)
        .then((txs) => {
          setUserTransactions(txs);
        })
        .catch(() => {});
    }
  }, [user?.uid, tab]);

  const handleSaveBio = async () => {
    if (!user?.uid) return;
    setSavingBio(true);
    try {
      const trimmedBio = bioInput.trim();
      await updateUserProfile(user.uid, { bio: trimmedBio });
      if (refreshProfile) await refreshProfile();
      setBioInput(trimmedBio);
      say('Profile bio updated');
      setEditing(false);
    } catch (err: any) {
      say(err?.message || 'Failed to update profile');
    } finally {
      setSavingBio(false);
    }
  };

  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.uid) return;

    const validation = validateOpportunityImageFile(file, ALLOWED_BANNER_TYPES);
    if (!validation.valid) {
      const msg = validation.error || 'Invalid banner image.';
      setBannerError(msg);
      say(msg);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
      return;
    }

    if (containsProfanity(file.name)) {
      const msg = 'Image filename contains inappropriate language. Please rename the file and try again.';
      setBannerError(msg);
      say(msg);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setBannerPreview(previewUrl);
    setUploadingBanner(true);
    setBannerError(null);

    const previousBannerUrl = userProfile?.bannerUrl || '';
    try {
      const uploadedUrl = await uploadProfileBanner(file, user.uid);
      await updateUserProfile(user.uid, { bannerUrl: uploadedUrl });
      if (previousBannerUrl && previousBannerUrl !== uploadedUrl) {
        deleteStorageFile(previousBannerUrl).catch(() => {});
      }
      if (refreshProfile) await refreshProfile();
      say('Profile banner updated');
    } catch (err: any) {
      const msg = err?.message || 'Failed to upload profile banner.';
      setBannerError(msg);
      say(msg);
    } finally {
      setUploadingBanner(false);
      setBannerPreview(null);
      URL.revokeObjectURL(previewUrl);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
    }
  };

  const handleRemoveBanner = async () => {
    if (!user?.uid || !userProfile?.bannerUrl || uploadingBanner) return;
    const previousBannerUrl = userProfile.bannerUrl;
    setUploadingBanner(true);
    setBannerError(null);
    try {
      await updateUserProfile(user.uid, { bannerUrl: '' });
      deleteStorageFile(previousBannerUrl).catch(() => {});
      if (refreshProfile) await refreshProfile();
      say('Profile banner removed');
    } catch (err: any) {
      const msg = err?.message || 'Failed to remove profile banner.';
      setBannerError(msg);
      say(msg);
    } finally {
      setUploadingBanner(false);
    }
  };

  if (isViewingOtherUser) {
    if (otherUserNotFound) {
      return (
        <W className="max-w-4xl py-12 space-y-6">
          <div className="flex items-center justify-start">
            <Link
              to="/feed"
              className="inline-flex items-center gap-2 rounded-xl bg-black/[0.04] hover:bg-black/[0.08] px-4 py-2 text-xs font-bold text-[#16171D] transition"
            >
              <ArrowLeft size={14} />
              <span>Back to Community Feed</span>
            </Link>
          </div>
          <Card className="p-12 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-center space-y-3">
            <div className="h-14 w-14 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <AlertCircle size={28} />
            </div>
            <h2 className="text-xl font-bold text-[#16171D] font-['Outfit',sans-serif]">User Not Found</h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              The user profile ({targetUsername ? `@${targetUsername}` : 'this member'}) does not exist or has been suspended.
            </p>
          </Card>
        </W>
      );
    }

    const profileName = otherUser?.displayName || targetName || 'Community Member';
    const profileRole = otherUser?.role === 'admin' ? 'Community Admin' : 'Pixel Member';
    const profileBio = otherUser?.bio || '';
    const profilePixels = otherUser?.pixels ?? 0;
    const publicLinks = (otherUser?.profileLinks || [])
      .map((l) => ({ label: l.label?.trim(), href: safeUrl(l.url) }))
      .filter((l): l is { label: string; href: string } => Boolean(l.label && l.href));

    return (
      <W className="max-w-4xl py-8 space-y-6">
        {/* Navigation Back Link */}
        <div className="flex items-center justify-between">
          <Link
            to="/feed"
            className="inline-flex items-center gap-2 rounded-xl bg-black/[0.04] dark:bg-white/10 hover:bg-black/[0.08] dark:hover:bg-white/15 px-4 py-2 text-xs font-bold text-[#16171D] dark:text-white transition"
          >
            <ArrowLeft size={14} />
            <span>Back to Community Feed</span>
          </Link>
          <span className="text-xs text-[#7D756C] dark:text-slate-400 font-semibold">Community Member Profile</span>
        </div>

        {/* Public Profile Card */}
        <Card className="overflow-hidden pm-glass-card bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-white/90 dark:border-slate-800 shadow-sm text-[#0e1b33] dark:text-slate-100">
          <div className="h-36 bg-gradient-to-r from-[#0B1628] via-[#11243D] to-[#162B45] relative overflow-hidden">
            {otherUser?.bannerUrl ? (
              <>
                <img
                  src={otherUser.bannerUrl}
                  alt={`${profileName} banner`}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />
              </>
            ) : (
              <>
                <div className="absolute inset-0 bg-blue-500/10" />
                <svg
                  aria-hidden="true"
                  className="absolute -right-8 -top-8 h-48 w-48 text-sky-400/20"
                  viewBox="0 0 100 100"
                  fill="none"
                >
                  <circle cx="50" cy="50" r="45" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 2" />
                  <circle cx="50" cy="50" r="30" stroke="currentColor" strokeWidth="1" />
                  <path d="M5 50 Q 50 10 95 50" stroke="currentColor" strokeWidth="0.8" />
                </svg>
              </>
            )}
          </div>

          <div className="relative z-10 px-6 pb-6">
            <div className="-mt-14 w-fit rounded-full ring-4 ring-white dark:ring-slate-900 shadow-xl">
              <Avatar
                name={profileName}
                photoURL={otherUser?.photoURL || undefined}
                size={84}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="font-['Outfit',sans-serif] text-2xl font-extrabold text-[#16171D] dark:text-white sm:text-3xl">
                    {profileName}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#16171D] dark:bg-slate-800 text-[#DFB76C] text-xs font-bold border border-[#C5A059]/30">
                    {profileRole}
                  </span>
                </div>
                {otherUser?.username && (
                  <p className="text-xs font-bold text-sky-600 dark:text-sky-400 mt-1">@{otherUser.username}</p>
                )}
                {profileBio ? (
                  <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#5D574F] dark:text-slate-300">
                    {profileBio}
                  </p>
                ) : (
                  <p className="mt-1.5 max-w-xl text-xs italic text-[#8C827A] dark:text-slate-400">
                    No bio added yet.
                  </p>
                )}

                {(otherUser?.college || otherUser?.course || otherUser?.branch) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#4A453F] dark:text-slate-300">
                    {otherUser.college && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/10 text-[#2D2A26] dark:text-slate-200 font-medium border border-black/6 dark:border-white/10">
                        <Building2 size={12} className="text-[#C5A059]" />
                        {otherUser.college}
                      </span>
                    )}
                    {(otherUser.course || otherUser.branch) && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/10 text-[#2D2A26] dark:text-slate-200 font-medium border border-black/6 dark:border-white/10">
                        <GraduationCap size={12} className="text-[#C5A059]" />
                        {[otherUser.course, otherUser.branch].filter(Boolean).join(' - ')}
                      </span>
                    )}
                  </div>
                )}

                {publicLinks.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {publicLinks.map((link, idx) => (
                      <a
                        key={`${link.href}-${idx}`}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-w-0 max-w-full items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50/90 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 text-sky-800 dark:text-sky-300 text-xs font-semibold border border-sky-200/70 dark:border-sky-800/60 transition"
                      >
                        <Globe size={12} />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{link.label}</span>
                        <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/10 text-[#16171D] dark:text-white text-xs font-bold border border-black/6 dark:border-white/10">
                  <Award size={12} className="text-[#C5A059]" />
                  {rankOf(profilePixels)}
                </span>
                {otherUser?.id && (
                  <button
                    type="button"
                    onClick={() => setShowReportUserModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50/90 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold border border-rose-200/70 dark:border-rose-800/60 transition cursor-pointer"
                    title="Report user"
                  >
                    <Flag size={12} />
                    <span>Report</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-white/70 dark:bg-slate-800/70 p-3.5 border border-black/6 dark:border-white/10 shadow-xs">
                <p className="text-[10px] font-bold text-[#8C827A] dark:text-slate-400 uppercase tracking-wider">Pixel Balance</p>
                <p className="font-['Outfit',sans-serif] font-extrabold text-[#C5A059] text-lg mt-0.5">{profilePixels} Pixels</p>
              </div>
              <div className="rounded-2xl bg-white/70 dark:bg-slate-800/70 p-3.5 border border-black/6 dark:border-white/10 shadow-xs">
                <p className="text-[10px] font-bold text-[#8C827A] dark:text-slate-400 uppercase tracking-wider">Posts Shared</p>
                <p className="font-['Outfit',sans-serif] font-extrabold text-[#16171D] dark:text-white text-lg mt-0.5">{otherUserPosts.length}</p>
              </div>
              <div className="rounded-2xl bg-white/70 dark:bg-slate-800/70 p-3.5 border border-black/6 dark:border-white/10 shadow-xs">
                <p className="text-[10px] font-bold text-[#8C827A] dark:text-slate-400 uppercase tracking-wider">Community Standing</p>
                <p className="font-['Outfit',sans-serif] font-extrabold text-[#16171D] dark:text-white text-lg mt-0.5">Verified Builder</p>
              </div>
            </div>
          </div>
        </Card>

        {/* User's Posts Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-black/8 dark:border-white/10">
            <h2 className="font-['Outfit',sans-serif] text-lg font-bold text-[#16171D] dark:text-white flex items-center gap-2">
              <span>Posts by {profileName}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/10 text-[#5D574F] dark:text-slate-300 font-semibold">
                {otherUserPosts.length}
              </span>
            </h2>
          </div>

          {loadingOtherUser ? (
            <Card className="text-center py-12 text-[#8C827A] dark:text-slate-400 text-xs pm-glass-card bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-white/90 dark:border-slate-800 shadow-sm">
              Loading posts...
            </Card>
          ) : otherUserPosts.length > 0 ? (
            otherUserPosts.map((p) => (
              <PostCard
                key={p.id}
                p={p}
                onPostDeleted={(id) => setOtherUserPosts((prev) => prev.filter((item) => String(item.id) !== String(id)))}
              />
            ))
          ) : (
            <Card className="text-center py-12 text-[#8C827A] dark:text-slate-400 text-xs pm-glass-card bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-white/90 dark:border-slate-800 shadow-sm">
              <p className="font-semibold text-sm text-[#16171D] dark:text-white mb-1">No posts shared yet</p>
              <p>This user hasn't published any updates or hackathons to the community feed yet.</p>
            </Card>
          )}
        </div>
        {otherUser?.id && (
          <ReportModal
            isOpen={showReportUserModal}
            onClose={() => setShowReportUserModal(false)}
            targetType="user"
            targetId={otherUser.id}
            targetTitle={otherUser.username ? `@${otherUser.username}` : profileName}
            targetContent={profileBio || undefined}
          />
        )}
      </W>
    );
  }

  if (!user && !isViewingOtherUser) {
    return (
      <W className="max-w-md py-16 text-center space-y-4">
        <Card className="p-8 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
          <div className="w-16 h-16 rounded-full bg-[#16171D] text-[#DFB76C] grid place-items-center mx-auto mb-4 shadow-md">
            <Award size={28} />
          </div>
          <h2 className="font-['Outfit',sans-serif] text-xl font-bold text-[#16171D]">Sign in to View Your Profile</h2>
          <p className="text-xs text-[#7D756C] mt-1 mb-6 leading-relaxed">
            Sign in to track your opportunity submissions, review feedback, earn Pixels, and view your community contributions.
          </p>
          <BtnLink to="/login" v="gold" className="w-full">Sign In to Pixel Minds</BtnLink>
        </Card>
      </W>
    );
  }

  const activeBannerUrl = bannerPreview || userProfile?.bannerUrl || '';
  const ownerLinks = (userProfile?.profileLinks || [])
    .map((l) => ({ label: l.label?.trim(), href: safeUrl(l.url) }))
    .filter((l): l is { label: string; href: string } => Boolean(l.label && l.href));

  return (
    <W className="max-w-4xl py-8 space-y-7">
      <Card className="overflow-hidden pm-glass-card bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-white/90 dark:border-slate-800 shadow-sm text-[#0e1b33] dark:text-slate-100">
        <div className="h-36 bg-gradient-to-r from-[#0B1628] via-[#11243D] to-[#162B45] relative overflow-hidden">
          {activeBannerUrl ? (
            <>
              <img
                src={activeBannerUrl}
                alt="Profile banner"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-blue-500/10" />
              <svg
                aria-hidden="true"
                className="absolute -right-8 -top-8 h-48 w-48 text-sky-400/20"
                viewBox="0 0 100 100"
                fill="none"
              >
                <circle cx="50" cy="50" r="45" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 2" />
                <circle cx="50" cy="50" r="30" stroke="currentColor" strokeWidth="1" />
                <path d="M5 50 Q 50 10 95 50" stroke="currentColor" strokeWidth="0.8" />
              </svg>
            </>
          )}

          <input
            ref={bannerInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleBannerFileChange}
          />

          <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
            <button
              type="button"
              disabled={uploadingBanner}
              onClick={() => bannerInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md border border-white/20 transition cursor-pointer disabled:opacity-60"
            >
              <Upload size={12} />
              <span>{uploadingBanner ? 'Uploading...' : (userProfile?.bannerUrl ? 'Replace Banner' : 'Upload Banner')}</span>
            </button>
            {userProfile?.bannerUrl && !uploadingBanner && (
              <button
                type="button"
                onClick={handleRemoveBanner}
                aria-label="Remove profile banner"
                title="Remove banner"
                className="inline-flex items-center justify-center rounded-full bg-black/55 hover:bg-rose-600/85 text-white p-1.5 backdrop-blur-md border border-white/20 transition cursor-pointer"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        </div>
        {bannerError && (
          <div className="px-6 pt-2 text-[11px] font-medium text-rose-600">
            {bannerError}
          </div>
        )}
        <div className="relative z-10 px-6 pb-6">
          <div className="-mt-14 w-fit rounded-full ring-4 ring-white dark:ring-slate-900 shadow-xl">
            <Avatar
              name={userName}
              photoURL={userProfile?.photoURL || user?.photoURL || undefined}
              size={84}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-['Outfit',sans-serif] text-2xl font-extrabold text-[#16171D] dark:text-white sm:text-3xl">{userName}</h1>
                {userProfile?.username && (
                  <span className="text-xs font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 px-2.5 py-0.5 rounded-full border border-sky-200/60 dark:border-sky-800/60">
                    @{userProfile.username}
                  </span>
                )}
              </div>
              {editing ? (
                <div className="mt-2.5 flex gap-2 max-w-md">
                  <input
                    value={bioInput}
                    onChange={(e) => setBioInput(e.target.value)}
                    className="w-full rounded-xl border border-black/10 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs text-[#16171D] dark:text-white outline-none focus:border-[#C5A059]"
                  />
                  <Btn onClick={handleSaveBio} disabled={savingBio} className="!min-h-8 !px-3.5 !py-1 !text-xs !rounded-xl">
                    Save
                  </Btn>
                  <Btn v="ghost" onClick={() => setEditing(false)} className="!min-h-8 !px-2.5 !py-1 !text-xs !rounded-xl">
                    Cancel
                  </Btn>
                </div>
              ) : (
                <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-[#5D574F] dark:text-slate-300">
                  {userProfile?.bio ? userProfile.bio : <span className="italic text-[#8C827A] dark:text-slate-400">No bio added yet.</span>}
                </p>
              )}

              {/* Academic Tags */}
              {(userProfile?.college || userProfile?.course || userProfile?.branch || userProfile?.yearOfStudy) && (
                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-[#4A453F] dark:text-slate-300">
                  {userProfile.college && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/10 text-[#2D2A26] dark:text-slate-200 font-medium border border-black/6 dark:border-white/10">
                      <Building2 size={12} className="text-[#C5A059]" />
                      {userProfile.college}
                    </span>
                  )}
                  {(userProfile.course || userProfile.branch) && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/10 text-[#2D2A26] dark:text-slate-200 font-medium border border-black/6 dark:border-white/10">
                      <GraduationCap size={12} className="text-[#C5A059]" />
                      {[userProfile.course, userProfile.branch].filter(Boolean).join(' - ')}
                    </span>
                  )}
                  {userProfile.yearOfStudy && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#16171D] dark:bg-slate-800 text-[#DFB76C] font-semibold text-[11px] border border-[#C5A059]/30">
                      {userProfile.yearOfStudy}
                    </span>
                  )}
                </div>
              )}

              {ownerLinks.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {ownerLinks.map((link, idx) => (
                    <a
                      key={`${link.href}-${idx}`}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 max-w-full items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50/90 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 text-sky-800 dark:text-sky-300 text-xs font-semibold border border-sky-200/70 dark:border-sky-800/60 transition"
                    >
                      <Globe size={12} />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{link.label}</span>
                      <ExternalLink size={11} />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!editing && (
                <Btn v="outline" onClick={() => setEditing(true)} className="!min-h-9 !py-1.5 !px-3.5 !text-xs !rounded-full">
                  <Edit3 size={13} />
                  Edit Bio
                </Btn>
              )}
              <Link to="/settings">
                <Btn v="ghost" className="!min-h-9 !py-1.5 !text-xs text-[#5D574F] dark:text-slate-300 !rounded-full">
                  Settings
                </Btn>
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Pixels Balance', `${userPixels} Pixels`],
              ['Global Rank', rankLoading ? '...' : (globalRank ? `#${globalRank}` : 'Not ranked yet')],
              ['Contributions', rawSubmissions.length || userSubs.length || 0],
              ['Builder Level', rankOf(userPixels)]
            ].map(([l, v]) => (
              <div key={l as string} className="rounded-2xl bg-white/70 dark:bg-slate-800/70 p-3.5 border border-black/6 dark:border-white/10 shadow-xs">
                <p className="text-[10px] font-bold text-[#8C827A] dark:text-slate-400 uppercase tracking-wider">{l}</p>
                <p className="font-['Outfit',sans-serif] font-extrabold text-[#0e1b33] dark:text-white text-lg mt-0.5">{v}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 scrollbar-hide">
        {['Posts', 'My Applications', 'Shared Opportunities', 'Pixel History', 'Referrals', 'Achievements'].map((t) => {
          const isActive = tab === t;
          return (
            <button
              key={t}
              onClick={() => {
                if (t === 'My Applications') {
                  navigate('/applications');
                  return;
                }
                setTab(t);
              }}
              className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-[#16171D] text-[#DFB76C] shadow-md shadow-black/15 ring-1 ring-[#C5A059]/30'
                  : 'bg-white/70 text-[#5D574F] border border-black/6 hover:bg-white hover:text-[#16171D]'
              }`}
            >
              <span>{t}</span>
              {t === 'My Applications' && userApplications.length > 0 && (
                <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'
                }`}>
                  {userApplications.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div>
        {tab === 'Posts' && (
          <div className="space-y-4">
            {userPosts.length > 0 ? (
              userPosts.map((p) => (
                <PostCard
                  key={p.id}
                  p={p}
                  onPostDeleted={(id) => setUserPosts((prev) => prev.filter((item) => String(item.id) !== String(id)))}
                />
              ))
            ) : (
              <Card className="text-center py-12 text-[#8C827A] text-xs pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                No posts shared yet. Share an update on the Community Feed!
              </Card>
            )}
          </div>
        )}

        {tab === 'Shared Opportunities' && (
          <div>
            {sharedOpps.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {sharedOpps.map((o) => (
                  <OppCard key={o.id} o={o} />
                ))}
              </div>
            ) : (
              <Card className="p-10 text-center pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600 mb-3">
                  <Share2 size={22} />
                </div>
                <h3 className="text-sm font-bold text-[#16171D]">No Shared Opportunities Yet</h3>
                <p className="mt-1 text-xs text-[#7D756C] max-w-sm mx-auto leading-relaxed">
                  You haven&apos;t shared any opportunities yet. Share hackathons, internships, or events with your friends to earn Pixels when they join!
                </p>
                <div className="mt-4">
                  <BtnLink to="/opportunities" className="!text-xs !rounded-full !px-5">
                    Browse Opportunities
                  </BtnLink>
                </div>
              </Card>
            )}
          </div>
        )}

        {tab === 'Pixel History' && (
          <Card className="overflow-hidden pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
            <div className="border-b border-black/8 p-4 font-bold text-sm text-[#16171D] flex justify-between items-center">
              <span>Pixel Transaction Ledger</span>
              <span className="text-xs font-bold text-[#C5A059]">Current Balance: {userPixels} Pixels</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-xs">
                <thead className="bg-black/[0.02] text-[#8C827A] font-bold uppercase tracking-wider border-b border-black/8">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Reason / Description</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/6">
                  {userTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-black/[0.02] transition">
                      <td className="px-4 py-3.5 text-[#7D756C]">
                        {new Date(tx.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#16171D]">{tx.reason}</td>
                      <td className="px-4 py-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                          tx.type === 'earn' ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20' :
                          tx.type === 'spend' ? 'bg-rose-500/10 text-rose-700 border-rose-500/20' :
                          'bg-sky-500/10 text-sky-700 border-sky-500/20'
                        }`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className={`px-4 py-3.5 text-right font-extrabold ${tx.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} Pixels
                      </td>
                    </tr>
                  ))}
                  {userTransactions.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#8C827A]">
                        No transactions recorded yet in ledger.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {tab === 'Referrals' && <RP />}

        {tab === 'Achievements' && (
          <div className="grid gap-3.5 sm:grid-cols-3">
            {[
              'First Opportunity Shared',
              '10 Verified Submissions',
              'Hackathon Hunter',
              'Top 10 Monthly Leaderboard',
              '7-Day Streak Active',
              'Pixel Master Tier'
            ].map((a) => (
              <Card key={a} className="flex items-center gap-3.5 p-4 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#16171D] text-[#DFB76C] shadow-sm">
                  <Award size={19} />
                </div>
                <span className="text-xs font-bold text-[#16171D]">{a}</span>
              </Card>
            ))}
          </div>
        )}
      </div>
    </W>
  );
}

// Leaderboard and Referral Exports
export { Leaderboard } from './pixels';

// FAQ & Support Page Exports
export function FAQ() {
  const navigate = useNavigate();
  return (
    <div className="py-4 space-y-4 max-w-4xl mx-auto px-4">
      <div>
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full pm-glass-control text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 transition cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back</span>
        </button>
      </div>
      <FAQSection />
    </div>
  );
}

export function Support() {
  const navigate = useNavigate();
  return (
    <div className="py-4 space-y-4 max-w-4xl mx-auto px-4">
      <div>
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full pm-glass-control text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 transition cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back</span>
        </button>
      </div>
      <FAQSection />
    </div>
  );
}
export { FAQSection } from './components/FAQSection';
