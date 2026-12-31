import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Clock, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Button, EmptyState, Pagination, Skeleton, StatusPill } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { companyMonogram, formatCurrency, formatDate } from '../../lib/format';
import type { Internship } from '../../types';

export const InternshipsPage: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Internship[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [workMode, setWorkMode] = useState('all');
  const [sort, setSort] = useState('deadline');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '9',
        sort,
      });
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'all') params.set('category', category);
      if (workMode !== 'all') params.set('workMode', workMode);

      const res = await apiRequest<{
        items: Internship[];
        categories: string[];
        totalPages: number;
        total: number;
      }>(`/internships?${params.toString()}`, { auth: Boolean(user) });
      setItems(res.items);
      setCategories(res.categories);
      setTotalPages(res.totalPages);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [page, sort, search, category, workMode, user]);

  useEffect(() => {
    const t = setTimeout(fetchList, 180);
    return () => clearTimeout(t);
  }, [fetchList]);

  const content = (
    <div className={user ? 'space-y-5' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6'}>
      {!user && (
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-royal-600">
            Verified University Directory
          </p>
          <h1 className="text-3xl font-display font-bold text-navy-900 mt-1">
            Internship &amp; Training Opportunities
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse curated roles from verified partner companies. Sign in as a student to check live eligibility and apply.
          </p>
        </div>
      )}

      {/* Search & Filter bar */}
      <div className="enterprise-card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by title, company, skill (e.g. AWS, React, Python)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm outline-none focus:border-royal-600"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-royal-600"
          >
            <option value="all">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={workMode}
            onChange={(e) => { setWorkMode(e.target.value); setPage(1); }}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-royal-600"
          >
            <option value="all">All modes</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">Onsite</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-royal-600"
          >
            <option value="deadline">Deadline: Soonest</option>
            <option value="stipend_desc">Stipend: High to Low</option>
            <option value="stipend_asc">Stipend: Low to High</option>
            <option value="newest">Newest Published</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5" /> Showing <strong className="text-navy-900">{items.length}</strong> of {total} opportunities
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="enterprise-card p-5 space-y-3">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="w-6 h-6" />}
          title="No matching internships found"
          description="Try broadening your search keywords or clearing category and work mode filters."
          action={
            <Button variant="outline" size="sm" onClick={() => { setSearch(''); setCategory('all'); setWorkMode('all'); }}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {items.map((opp) => (
            <div key={opp.id} className="enterprise-card p-5 flex flex-col justify-between enterprise-card-hover">
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="w-11 h-11 rounded-xl bg-navy-900 text-white text-xs font-bold flex items-center justify-center">
                    {companyMonogram(opp.company?.name)}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {user?.role !== 'student' && <StatusPill status={opp.status} />}
                    {user?.role === 'student' && opp.eligibility && (
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          opp.eligibility.eligible
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {opp.eligibility.eligible ? `Eligible · ${opp.eligibility.matchScore}%` : 'Check Criteria'}
                      </span>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-bold text-navy-900 leading-snug">{opp.title}</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {opp.company?.name} · {opp.category}
                </p>
                <p className="text-xs text-slate-600 mt-3 line-clamp-2 leading-relaxed">{opp.description}</p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-3.5">
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{opp.location}</span>
                  <span className="flex items-center gap-1 capitalize"><Clock className="w-3 h-3" />{opp.durationLabel} · {opp.workMode}</span>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {opp.requiredSkills.slice(0, 4).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-emerald-700">{formatCurrency(opp.stipendMonthly)}</p>
                  <p className="text-[11px] text-slate-400">Due {formatDate(opp.deadline)}</p>
                </div>
                <Link to={`/internships/${opp.id}`}>
                  <Button size="sm" variant={opp.hasApplied ? 'outline' : 'secondary'}>
                    {opp.hasApplied ? 'Applied' : 'View Details'}
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  );

  if (!user) return <PublicLayout>{content}</PublicLayout>;

  return (
    <DashboardLayout
      title="Internship Opportunities"
      subtitle="Search, filter, and check eligibility before applying."
    >
      {content}
    </DashboardLayout>
  );
};
