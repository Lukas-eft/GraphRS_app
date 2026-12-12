import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchAdminUserReports,
  fetchAdminUsers,
  resolveAdminUserReport,
  setAdminUserBan,
  updateAdminUserRoles,
  warnAdminUser,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import type { AdminManagedUser, AdminUserReport } from '../../types/database';

interface AdminUsersManagerProps {
  currentUserId: string;
  onShowToast: (msg: string) => void;
}

export const AdminUsersManager: React.FC<AdminUsersManagerProps> = ({
  currentUserId,
  onShowToast,
}) => {
  const { lang } = useI18n();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<AdminManagedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [banningUser, setBanningUser] = useState<AdminManagedUser | null>(null);
  const [banReason, setBanReason] = useState('');
  const [warningUser, setWarningUser] = useState<AdminManagedUser | null>(null);
  const [warningMessage, setWarningMessage] = useState('');
  const [reports, setReports] = useState<AdminUserReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const list = await fetchAdminUserReports('open');
      setReports(list);
    } catch {
      // ignore if migration not yet applied
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleResolveReport = async (reportId: string, status: 'resolved' | 'dismissed') => {
    setBusyReportId(reportId);
    try {
      await resolveAdminUserReport(reportId, status);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      onShowToast(
        status === 'resolved'
          ? lang === 'en'
            ? 'Report marked as resolved.'
            : 'Meldung als erledigt markiert.'
          : lang === 'en'
          ? 'Report dismissed.'
          : 'Meldung verworfen.'
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Fehler beim Aktualisieren.');
    } finally {
      setBusyReportId(null);
    }
  };

  const loadUsers = useCallback(
    async (search: string) => {
      const cleaned = search.replace(/^@+/, '').trim();
      if (cleaned.length < 1) {
        setUsers([]);
        setHasSearched(false);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const list = await fetchAdminUsers(cleaned);
        setUsers(list);
        setHasSearched(true);
      } catch (err) {
        onShowToast(err instanceof Error ? err.message : 'Nutzer konnten nicht geladen werden.');
      } finally {
        setLoading(false);
      }
    },
    [onShowToast]
  );

  useEffect(() => {
    const cleaned = query.replace(/^@+/, '').trim();
    if (cleaned.length < 1) {
      setUsers([]);
      setHasSearched(false);
      setLoading(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void loadUsers(cleaned);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, loadUsers]);

  const handleSetRoles = async (
    u: AdminManagedUser,
    next: { isTeacher: boolean; isAdmin: boolean; isDeveloper: boolean }
  ) => {
    setBusyUserId(u.id);
    try {
      await updateAdminUserRoles({
        targetUserId: u.id,
        isTeacher: next.isTeacher,
        isAdmin: next.isAdmin,
        isDeveloper: next.isDeveloper,
      });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === u.id
            ? {
                ...item,
                is_teacher: next.isTeacher,
                is_admin: next.isAdmin,
                is_developer: next.isDeveloper,
              }
            : item
        )
      );
      onShowToast(
        lang === 'en'
          ? `Roles updated for @${u.username || u.full_name}.`
          : lang === 'ru'
          ? `Роли обновлены для @${u.username || u.full_name}.`
          : `Rollen für @${u.username || u.full_name} aktualisiert.`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Rollen konnten nicht geändert werden.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleBan = async (u: AdminManagedUser, banned: boolean, reason?: string) => {
    setBusyUserId(u.id);
    try {
      await setAdminUserBan({
        targetUserId: u.id,
        banned,
        reason,
      });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === u.id
            ? {
                ...item,
                is_banned: banned,
                ban_reason: banned ? reason?.trim() || null : null,
                banned_at: banned ? new Date().toISOString() : null,
              }
            : item
        )
      );
      setBanningUser(null);
      setBanReason('');
      onShowToast(
        banned
          ? lang === 'en'
            ? `@${u.username || u.full_name} has been banned.`
            : lang === 'ru'
            ? `@${u.username || u.full_name} заблокирован.`
            : `@${u.username || u.full_name} wurde gebannt.`
          : lang === 'en'
          ? `@${u.username || u.full_name} has been unbanned.`
          : lang === 'ru'
          ? `@${u.username || u.full_name} разблокирован.`
          : `@${u.username || u.full_name} wurde entbannt.`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Ban-Status konnte nicht geändert werden.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSendWarning = async (u: AdminManagedUser, message: string) => {
    const trimmed = message.trim();
    if (trimmed.length < 2) return;
    setBusyUserId(u.id);
    try {
      const nextCount = await warnAdminUser({
        targetUserId: u.id,
        message: trimmed,
      });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === u.id ? { ...item, warning_count: nextCount } : item
        )
      );
      setWarningUser(null);
      setWarningMessage('');
      onShowToast(
        lang === 'en'
          ? `Warning sent to @${u.username || u.full_name}.`
          : lang === 'ru'
          ? `Предупреждение отправлено @${u.username || u.full_name}.`
          : `Verwarnung an @${u.username || u.full_name} gesendet.`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Verwarnung fehlgeschlagen.');
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="h-full flex flex-col gap-3 min-h-0 max-w-3xl mx-auto w-full">
      {/* Search Bar (matching Members @username search) */}
      <div className="shrink-0 flex items-center gap-2">
        <div className="relative flex-1 flex items-center">
          <span
            style={{ fontFamily: "'Roboto', sans-serif" }}
            className="pointer-events-none absolute left-3 text-[13.5px] font-normal text-[#71717a] leading-none"
          >
            @
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Search username, name, or email...'
                : lang === 'ru'
                ? 'Поиск по username, имени или email...'
                : 'Username, Name oder E-Mail suchen...'
            }
            className="w-full rounded-xl border border-[#27272a] bg-[#141416] pl-8 pr-8 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#71717a] focus:outline-none focus:border-[#3f3f46]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 text-[#71717a] hover:text-[#fafafa] text-[13px] cursor-pointer"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Users List (search-only, never dumps all users by default) + Open Reports */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-3 pb-6">
        {!hasSearched && !loadingReports && reports.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#dc2626]">
                {lang === 'en' ? 'Reported Users' : 'Gemeldete Nutzer'} ({reports.length})
              </p>
              <button
                type="button"
                onClick={() => void loadReports()}
                className="text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
              >
                ↻
              </button>
            </div>

            {reports.map((rep) => {
              const isReportBusy = busyReportId === rep.id;
              const targetAsUser: AdminManagedUser = {
                id: rep.reported_user_id,
                full_name: rep.reported_name || rep.reported_username || 'User',
                username: rep.reported_username || '',
                email: null,
                total_xp: 0,
                streak_days: 0,
                is_teacher: false,
                is_admin: rep.reported_is_admin,
                is_developer: false,
                is_banned: rep.reported_is_banned,
                ban_reason: null,
                banned_at: null,
                warning_count: rep.reported_warning_count,
                created_at: rep.created_at,
              };

              return (
                <div
                  key={rep.id}
                  className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-[13.5px] font-semibold text-[#fafafa] truncate">
                          {rep.reported_name || rep.reported_username || 'User'}
                        </p>
                        {rep.reported_username && (
                          <button
                            type="button"
                            onClick={() => setQuery(rep.reported_username || '')}
                            className="text-[11.5px] text-[#a1a1aa] hover:text-[#fafafa] underline-offset-2 hover:underline cursor-pointer"
                          >
                            <span style={{ fontFamily: "'Roboto', sans-serif" }}>@</span>
                            {rep.reported_username}
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-[#71717a] mt-0.5">
                        {lang === 'en' ? 'Reported by' : 'Gemeldet von'}{' '}
                        <span style={{ fontFamily: "'Roboto', sans-serif" }}>@</span>
                        {rep.reporter_username || rep.reporter_name || 'User'} ·{' '}
                        <span className="text-[#dc2626] font-medium">{rep.reason}</span>
                      </p>
                      {rep.details && (
                        <p className="text-[11.5px] text-[#d4d4d8] mt-1.5 rounded-xl border border-[#27272a] bg-[#0e0e10] px-2.5 py-1.5 leading-snug">
                          {rep.details}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {rep.reported_user_id !== currentUserId && (
                        <>
                          <button
                            type="button"
                            title={lang === 'en' ? 'Warn user' : 'Nutzer verwarnen'}
                            onClick={() => {
                              setWarningUser(targetAsUser);
                              setWarningMessage('');
                            }}
                            className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:border-[#f59e0b]/50 hover:text-[#fbbf24] flex items-center justify-center text-[#a1a1aa] transition-colors cursor-pointer"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
                              <path d="M12 9v4" />
                              <path d="M12 17h.01" />
                            </svg>
                          </button>

                          {!rep.reported_is_banned && (
                            <button
                              type="button"
                              title={lang === 'en' ? 'Ban user' : 'Nutzer bannen'}
                              onClick={() => {
                                if (rep.reported_is_admin) {
                                  onShowToast(
                                    lang === 'en'
                                      ? 'Remove Admin role first before banning this account.'
                                      : 'Entferne zuerst die Admin-Rolle, um diesen Account zu bannen.'
                                  );
                                  return;
                                }
                                setBanningUser(targetAsUser);
                                setBanReason(rep.reason);
                              }}
                              className="w-8 h-8 rounded-lg border border-[#dc2626]/40 bg-[#dc2626]/10 text-[#dc2626] hover:bg-[#dc2626]/20 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" />
                                <path d="m16 16 6-6" />
                                <path d="m8 8 6-6" />
                                <path d="m9 7 8 8" />
                                <path d="m21 11-8-8" />
                              </svg>
                            </button>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        disabled={isReportBusy}
                        title={lang === 'en' ? 'Dismiss / Resolve' : 'Erledigen'}
                        onClick={() => void handleResolveReport(rep.id, 'resolved')}
                        className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                      >
                        {isReportBusy ? (
                          <span className="w-3.5 h-3.5 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-5 h-5 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
          </div>
        ) : !hasSearched ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-6 text-center space-y-1">
            <p className="text-[13px] font-medium text-[#fafafa]">
              {lang === 'en'
                ? 'Search for a user'
                : lang === 'ru'
                ? 'Найди пользователя'
                : 'Nach einem Nutzer suchen'}
            </p>
            <p className="text-[11.5px] text-[#a1a1aa]">
              {lang === 'en'
                ? 'Enter a username, name, or email above to manage roles or bans.'
                : lang === 'ru'
                ? 'Введи username, имя или email выше, чтобы управлять ролями и банами.'
                : 'Gib oben einen Username, Namen oder eine E-Mail ein, um Rollen oder Bans zu verwalten.'}
            </p>
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-6 text-center text-[12.5px] text-[#a1a1aa]">
            {lang === 'en' ? 'No users found.' : lang === 'ru' ? 'Пользователи не найдены.' : 'Keine Nutzer gefunden.'}
          </div>
        ) : (
          users.map((u) => {
            const isSelf = u.id === currentUserId;
            const isStudentOnly = !u.is_teacher && !u.is_admin && !u.is_developer;
            const isBusy = busyUserId === u.id;

            return (
              <div
                key={u.id}
                className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 space-y-2.5 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-[13.5px] font-semibold text-[#fafafa] truncate">
                        {u.full_name || u.username || 'User'}
                      </p>
                      {u.username && (
                        <span className="text-[11.5px] text-[#a1a1aa] truncate">
                          <span style={{ fontFamily: 'Roboto, sans-serif' }}>@</span>
                          {u.username}
                        </span>
                      )}
                      {isSelf && (
                        <span className="rounded-md border border-[#3f3f46] bg-[#18181b] px-1.5 py-0 text-[9.5px] font-semibold text-[#a1a1aa]">
                          {lang === 'en' ? 'You' : lang === 'ru' ? 'Ты' : 'Du'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#71717a] truncate mt-0.5">
                      {u.email || u.id} · {u.total_xp} XP · {u.streak_days}d Streak
                    </p>
                    {(u.warning_count > 0 || u.is_banned) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2">
                        {u.warning_count > 0 && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#fbbf24] leading-none">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="shrink-0"
                            >
                              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
                              <path d="M12 9v4" />
                              <path d="M12 17h.01" />
                            </svg>
                            <span>
                              {u.warning_count}{' '}
                              {lang === 'en'
                                ? u.warning_count === 1
                                  ? 'warning'
                                  : 'warnings'
                                : u.warning_count === 1
                                ? 'Verwarnung'
                                : 'Verwarnungen'}
                            </span>
                          </span>
                        )}
                        {u.is_banned && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#dc2626] leading-none">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="shrink-0"
                            >
                              <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" />
                              <path d="m16 16 6-6" />
                              <path d="m8 8 6-6" />
                              <path d="m9 7 8 8" />
                              <path d="m21 11-8-8" />
                            </svg>
                            <span>
                              {lang === 'en' ? 'Banned' : lang === 'ru' ? 'Забанен' : 'Gebannt'}
                              {u.ban_reason ? ` · ${u.ban_reason}` : ''}
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Warn (triangle icon) & Ban / Unban (gavel/ban hammer icon) */}
                  {!isSelf && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        title={lang === 'en' ? 'Warn user' : 'Nutzer verwarnen'}
                        aria-label={lang === 'en' ? 'Warn user' : 'Nutzer verwarnen'}
                        onClick={() => {
                          setWarningUser(u);
                          setWarningMessage('');
                        }}
                        className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:border-[#f59e0b]/50 hover:text-[#fbbf24] flex items-center justify-center text-[#a1a1aa] transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
                          <path d="M12 9v4" />
                          <path d="M12 17h.01" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        title={
                          u.is_banned
                            ? lang === 'en'
                              ? 'Unban user'
                              : 'Nutzer entbannen'
                            : lang === 'en'
                            ? 'Ban user'
                            : 'Nutzer bannen'
                        }
                        aria-label={
                          u.is_banned
                            ? lang === 'en'
                              ? 'Unban user'
                              : 'Nutzer entbannen'
                            : lang === 'en'
                            ? 'Ban user'
                            : 'Nutzer bannen'
                        }
                        onClick={() => {
                          if (u.is_banned) {
                            void handleToggleBan(u, false);
                            return;
                          }
                          if (u.is_admin) {
                            onShowToast(
                              lang === 'en'
                                ? 'Remove Admin role first before banning this account.'
                                : 'Entferne zuerst die Admin-Rolle, um diesen Account zu bannen.'
                            );
                            return;
                          }
                          setBanningUser(u);
                          setBanReason('');
                        }}
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                          u.is_banned
                            ? 'border-[#3f3f46] bg-[#18181b] text-[#fafafa] hover:bg-[#27272a]'
                            : 'border-[#dc2626]/40 bg-[#dc2626]/10 text-[#dc2626] hover:bg-[#dc2626]/20'
                        }`}
                      >
                        {u.is_banned ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                            <path d="M3 3v5h5" />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" />
                            <path d="m16 16 6-6" />
                            <path d="m8 8 6-6" />
                            <path d="m9 7 8 8" />
                            <path d="m21 11-8-8" />
                          </svg>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Role Chips (Student, Teacher, Admin, Developer) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy || isSelf}
                    onClick={() =>
                      void handleSetRoles(u, {
                        isTeacher: false,
                        isAdmin: false,
                        isDeveloper: false,
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default ${
                      isStudentOnly
                        ? 'keep-dark-btn border-[#fafafa] bg-[#fafafa] text-[#18181b]'
                        : 'border-[#27272a] bg-[#0e0e10] text-[#a1a1aa] hover:text-[#fafafa]'
                    }`}
                  >
                    Student
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void handleSetRoles(u, {
                        isTeacher: !u.is_teacher,
                        isAdmin: u.is_admin,
                        isDeveloper: u.is_developer,
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                      u.is_teacher
                        ? 'keep-dark-btn border-[#fafafa] bg-[#fafafa] text-[#18181b]'
                        : 'border-[#27272a] bg-[#0e0e10] text-[#a1a1aa] hover:text-[#fafafa]'
                    }`}
                  >
                    Teacher
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || (isSelf && u.is_admin)}
                    onClick={() =>
                      void handleSetRoles(u, {
                        isTeacher: u.is_teacher,
                        isAdmin: !u.is_admin,
                        isDeveloper: u.is_developer,
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default ${
                      u.is_admin
                        ? 'keep-dark-btn border-[#fafafa] bg-[#fafafa] text-[#18181b]'
                        : 'border-[#27272a] bg-[#0e0e10] text-[#a1a1aa] hover:text-[#fafafa]'
                    }`}
                  >
                    Admin
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void handleSetRoles(u, {
                        isTeacher: u.is_teacher,
                        isAdmin: u.is_admin,
                        isDeveloper: !u.is_developer,
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                      u.is_developer
                        ? 'keep-dark-btn border-[#fafafa] bg-[#fafafa] text-[#18181b]'
                        : 'border-[#27272a] bg-[#0e0e10] text-[#a1a1aa] hover:text-[#fafafa]'
                    }`}
                  >
                    Developer
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Warn User Modal */}
      {warningUser && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !busyUserId) setWarningUser(null);
          }}
          className="fixed inset-0 z-[80] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="animate-modal-enter w-full max-w-[340px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#fbbf24]">
                {lang === 'en' ? 'Account Warning' : 'Verwarnung'}
              </p>
              <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                {lang === 'en'
                  ? `Warn @${warningUser.username || warningUser.full_name}`
                  : `@${warningUser.username || warningUser.full_name} verwarnen`}
              </h4>
              <p className="text-[12px] text-[#a1a1aa] leading-relaxed">
                {lang === 'en'
                  ? 'This message will be shown directly to the user the next time they open the app.'
                  : 'Diese Nachricht wird dem Nutzer beim nächsten Öffnen der App direkt angezeigt.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#a1a1aa]">
                {lang === 'en' ? 'Warning message' : 'Nachricht'}
              </label>
              <textarea
                rows={3}
                value={warningMessage}
                onChange={(e) => setWarningMessage(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Please follow the community guidelines...'
                    : 'Bitte halte dich an die Nutzungsregeln...'
                }
                className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-[#f59e0b]/60 resize-none"
              />
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={Boolean(busyUserId) || warningMessage.trim().length < 2}
                onClick={() => void handleSendWarning(warningUser, warningMessage)}
                className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-40 text-[#18181b] py-2.5 text-[13px] font-semibold flex items-center justify-center transition-colors cursor-pointer"
              >
                {busyUserId ? (
                  <span className="w-4 h-4 rounded-full border-2 border-[#18181b]/30 border-t-[#18181b] animate-spin" />
                ) : lang === 'en' ? (
                  'Send warning'
                ) : (
                  'Verwarnung senden'
                )}
              </button>
              <button
                type="button"
                disabled={Boolean(busyUserId)}
                onClick={() => setWarningUser(null)}
                className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#fafafa] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'Cancel' : 'Abbrechen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ban Confirmation Modal */}
      {banningUser && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !busyUserId) setBanningUser(null);
          }}
          className="fixed inset-0 z-[80] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="animate-modal-enter w-full max-w-[340px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#dc2626]">
                {lang === 'en' ? 'Moderation' : 'Moderation'}
              </p>
              <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                {lang === 'en'
                  ? `Ban @${banningUser.username || banningUser.full_name}?`
                  : `@${banningUser.username || banningUser.full_name} bannen?`}
              </h4>
              <p className="text-[12px] text-[#a1a1aa] leading-relaxed">
                {lang === 'en'
                  ? 'The user will be immediately locked out and cannot sign in until unbanned.'
                  : 'Der Nutzer wird sofort ausgesperrt und kann sich bis zum Entbannen nicht mehr anmelden.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#a1a1aa]">
                {lang === 'en' ? 'Reason (optional)' : 'Grund (optional)'}
              </label>
              <input
                type="text"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. Spam / Abuse' : 'z. B. Spam / Regelverstoß'}
                className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-[#dc2626]/60"
              />
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={Boolean(busyUserId)}
                onClick={() => void handleToggleBan(banningUser, true, banReason)}
                className="w-full rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-40 text-[#fafafa] py-2.5 text-[13px] font-semibold flex items-center justify-center transition-colors cursor-pointer"
              >
                {busyUserId ? (
                  <span className="w-4 h-4 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
                ) : lang === 'en' ? (
                  'Confirm ban'
                ) : (
                  'Nutzer bannen'
                )}
              </button>
              <button
                type="button"
                disabled={Boolean(busyUserId)}
                onClick={() => setBanningUser(null)}
                className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#fafafa] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'Cancel' : 'Abbrechen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
