import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchAdminTeacherRequests,
  reviewTeacherRequestAsAdmin,
  setTeacherUserFlagsAsAdmin,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import type { TeacherRequest, TeacherRequestStatus } from '../../types/database';

interface AdminTeacherRequestsProps {
  onPendingCountChange?: (count: number) => void;
  onShowToast: (msg: string) => void;
}

type FilterMode = 'pending' | 'approved' | 'rejected' | 'blocked' | 'all';

function formatRequestDate(iso: string, lang: 'de' | 'en' | 'ru'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const locale = lang === 'en' ? 'en-US' : lang === 'ru' ? 'ru-RU' : 'de-DE';
  return d.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const AdminTeacherRequests: React.FC<AdminTeacherRequestsProps> = ({
  onPendingCountChange,
  onShowToast,
}) => {
  const { lang, t } = useI18n();
  const [requests, setRequests] = useState<TeacherRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmBlockId, setConfirmBlockId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminTeacherRequests();
      setRequests(list);
      onPendingCountChange?.(list.filter((r) => r.status === 'pending').length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anfragen konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const counts = useMemo(() => {
    const map: Record<TeacherRequestStatus | 'all', number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      blocked: 0,
      all: requests.length,
    };
    requests.forEach((r) => {
      map[r.status] = (map[r.status] || 0) + 1;
    });
    return map;
  }, [requests]);

  const cleanedQuery = searchQuery.replace(/^@+/, '').trim().toLowerCase();
  const needsSearchToShow = filter !== 'pending' && cleanedQuery.length === 0;

  const filtered = useMemo(() => {
    if (needsSearchToShow) return [];
    const base = filter === 'all' ? requests : requests.filter((r) => r.status === filter);
    if (!cleanedQuery) return base;
    return base.filter((r) => {
      const hay = [
        r.applicant_username || '',
        r.applicant_name || '',
        r.applicant_email || '',
        r.school_name || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(cleanedQuery);
    });
  }, [requests, filter, cleanedQuery, needsSearchToShow]);

  const handleReview = async (req: TeacherRequest, action: 'approve' | 'reject' | 'block') => {
    setBusyId(req.id);
    setConfirmBlockId(null);
    try {
      await reviewTeacherRequestAsAdmin(req.id, action);
      onShowToast(
        action === 'approve'
          ? t.admReqApprovedToast
          : action === 'reject'
          ? t.admReqRejectedToast
          : t.admReqBlockedToast
      );
      await loadRequests();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setBusyId(null);
    }
  };

  const handleFlagsUpdate = async (
    req: TeacherRequest,
    isTeacher: boolean,
    blocked: boolean,
    toastMsg: string
  ) => {
    setBusyId(req.id);
    try {
      await setTeacherUserFlagsAsAdmin(req.user_id, isTeacher, blocked);
      onShowToast(toastMsg);
      await loadRequests();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setBusyId(null);
    }
  };

  const statusBadge = (status: TeacherRequestStatus) => {
    if (status === 'approved') {
      return (
        <span className="keep-dark-badge rounded-full border border-[#3f3f46] bg-[#fafafa] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#18181b]">
          {t.admReqStatusApproved}
        </span>
      );
    }
    if (status === 'blocked') {
      return (
        <span className="rounded-full border border-[#dc2626]/40 bg-[#dc2626]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#dc2626]">
          {t.admReqStatusBlocked}
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="rounded-full border border-[#27272a] bg-[#18181b] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#a1a1aa]">
          {t.admReqStatusRejected}
        </span>
      );
    }
    return (
      <span className="rounded-full border border-[#3f3f46] bg-[#18181b] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#fafafa]">
        {t.admReqStatusPending}
      </span>
    );
  };

  const filterTabs: Array<{ id: FilterMode; label: string; count: number }> = [
    { id: 'pending', label: t.admReqFilterPending, count: counts.pending },
    { id: 'approved', label: t.admReqFilterApproved, count: counts.approved },
    { id: 'rejected', label: t.admReqFilterRejected, count: counts.rejected },
    { id: 'blocked', label: t.admReqFilterBlocked, count: counts.blocked },
    { id: 'all', label: t.admReqFilterAll, count: counts.all },
  ];

  return (
    <div className="h-full flex flex-col min-h-0 space-y-3.5 max-w-[920px] mx-auto w-full">
      {/* Search Bar (matching Users & Members @username search) */}
      <div className="shrink-0 relative flex items-center">
        <span
          style={{ fontFamily: "'Roboto', sans-serif" }}
          className="pointer-events-none absolute left-3 text-[13.5px] font-normal text-[#71717a] leading-none"
        >
          @
        </span>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            lang === 'en'
              ? 'Search teacher by username, name, email, or school...'
              : lang === 'ru'
              ? 'Поиск учителя по username, имени, email или школе...'
              : 'Lehrer nach Username, Name, E-Mail oder Schule suchen...'
          }
          className="w-full rounded-xl border border-[#27272a] bg-[#141416] pl-8 pr-8 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#71717a] focus:outline-none focus:border-[#3f3f46]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 text-[#71717a] hover:text-[#fafafa] text-[13px] cursor-pointer"
          >
            ×
          </button>
        )}
      </div>

      {/* Header + Filter Pills */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {filterTabs.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                    : 'border border-[#27272a] bg-[#141416] text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b]'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10.5px] tabular-nums ${
                    active ? 'bg-[#18181b]/15 text-[#18181b]' : 'bg-[#27272a] text-[#e4e4e7]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={loading}
          className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-3 py-1.5 text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer"
        >
          ↻
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-3 pb-4">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2.5">
            <div className="w-6 h-6 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-[#dc2626]/30 bg-[#dc2626]/10 p-5 text-center space-y-3">
            <p className="text-[13px] font-medium text-[#dc2626]">{error}</p>
          </div>
        ) : needsSearchToShow ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-6 text-center space-y-1">
            <p className="text-[13px] font-medium text-[#fafafa]">
              {lang === 'en'
                ? 'Search for a teacher'
                : lang === 'ru'
                ? 'Найди учителя'
                : 'Nach einem Lehrer suchen'}
            </p>
            <p className="text-[11.5px] text-[#a1a1aa]">
              {lang === 'en'
                ? 'Enter a username, name, or school above to view matching entries.'
                : lang === 'ru'
                ? 'Введи username, имя или школу выше, чтобы показать совпадения.'
                : 'Gib oben einen Username, Namen oder eine Schule ein, um Einträge anzuzeigen.'}
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-8 text-center">
            <p className="text-[13.5px] font-medium text-[#a1a1aa]">{t.admReqEmpty}</p>
          </div>
        ) : (
          filtered.map((req) => {
            const isBusy = busyId === req.id;
            const confirmingBlock = confirmBlockId === req.id;

            return (
              <div
                key={req.id}
                className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3"
              >
                {/* Top Identity + Status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full border border-[#3f3f46] bg-[#1e1e22] flex items-center justify-center overflow-hidden shrink-0">
                      {req.avatar_url ? (
                        <img
                          src={req.avatar_url}
                          alt={req.applicant_name || 'User'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-bold text-[#fafafa]">
                          {req.avatar_initials || 'DU'}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-[14.5px] font-semibold text-[#fafafa] truncate">
                          {req.applicant_name || req.applicant_username || 'Nutzer'}
                        </p>
                        {req.applicant_username && (
                          <span className="text-[11.5px] text-[#71717a]">
                            @{req.applicant_username}
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[#a1a1aa] truncate mt-0.5">
                        {req.applicant_email ? `${req.applicant_email} · ` : ''}
                        {formatRequestDate(req.created_at, lang)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">{statusBadge(req.status)}</div>
                </div>

                {/* School + Note */}
                <div className="rounded-xl border border-[#27272a] bg-[#0e0e10] p-3 space-y-1.5 text-[12.5px]">
                  {req.school_name && (
                    <p className="text-[#fafafa]">
                      <span className="text-[#a1a1aa] font-medium">{t.admReqSchool}: </span>
                      {req.school_name}
                    </p>
                  )}
                  <p className={req.note ? 'text-[#e4e4e7] leading-relaxed' : 'text-[#71717a] italic'}>
                    <span className="text-[#a1a1aa] font-medium not-italic">{t.admReqNote}: </span>
                    {req.note || t.admReqNoNote}
                  </p>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {req.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReview(req, 'approve')}
                        className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-50 px-3.5 py-2 text-[12px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                      >
                        {t.admReqApprove}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReview(req, 'reject')}
                        className="rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] disabled:opacity-50 px-3.5 py-2 text-[12px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                      >
                        {t.admReqReject}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          if (!confirmingBlock) {
                            setConfirmBlockId(req.id);
                          } else {
                            void handleReview(req, 'block');
                          }
                        }}
                        className="ml-auto rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 disabled:opacity-50 px-3.5 py-2 text-[12px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
                      >
                        {confirmingBlock ? t.admReqBlockConfirm : t.admReqBlock}
                      </button>
                    </>
                  )}

                  {req.status === 'approved' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleFlagsUpdate(req, false, false, t.admReqRevokedToast)
                      }
                      className="rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 disabled:opacity-50 px-3.5 py-2 text-[12px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
                    >
                      {t.admReqRevoke}
                    </button>
                  )}

                  {req.status === 'rejected' && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReview(req, 'approve')}
                        className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-50 px-3.5 py-2 text-[12px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                      >
                        {t.admReqApprove}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          if (!confirmingBlock) {
                            setConfirmBlockId(req.id);
                          } else {
                            void handleReview(req, 'block');
                          }
                        }}
                        className="ml-auto rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 disabled:opacity-50 px-3.5 py-2 text-[12px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
                      >
                        {confirmingBlock ? t.admReqBlockConfirm : t.admReqBlock}
                      </button>
                    </>
                  )}

                  {req.status === 'blocked' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleFlagsUpdate(req, false, false, t.admReqUnblockedToast)
                      }
                      className="rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] disabled:opacity-50 px-3.5 py-2 text-[12px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                    >
                      {t.admReqUnblock}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
