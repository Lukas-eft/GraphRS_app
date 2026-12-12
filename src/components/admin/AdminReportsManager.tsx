import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchAdminUserReports,
  resolveAdminUserReport,
  setAdminUserBan,
  warnAdminUser,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import type { AdminUserReport } from '../../types/database';

interface AdminReportsManagerProps {
  currentUserId: string;
  onOpenCountChange?: (count: number) => void;
  onShowToast: (msg: string) => void;
}

type ReportFilter = 'open' | 'resolved' | 'all';

function formatReportDate(iso: string, lang: 'de' | 'en' | 'ru'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const locale = lang === 'en' ? 'en-US' : lang === 'ru' ? 'ru-RU' : 'de-DE';
  return d.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const AdminReportsManager: React.FC<AdminReportsManagerProps> = ({
  currentUserId,
  onOpenCountChange,
  onShowToast,
}) => {
  const { lang } = useI18n();
  const [filter, setFilter] = useState<ReportFilter>('open');
  const [reports, setReports] = useState<AdminUserReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [warningReport, setWarningReport] = useState<AdminUserReport | null>(null);
  const [warningMessage, setWarningMessage] = useState('');
  const [banningReport, setBanningReport] = useState<AdminUserReport | null>(null);
  const [banReason, setBanReason] = useState('');
  const [modalBusy, setModalBusy] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminUserReports(filter);
      setReports(list);
      if (filter === 'open') {
        onOpenCountChange?.(list.length);
      } else {
        const openList = await fetchAdminUserReports('open').catch(() => []);
        onOpenCountChange?.(openList.length);
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Meldungen konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, [filter, onOpenCountChange, onShowToast]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleResolve = async (rep: AdminUserReport, status: 'resolved' | 'dismissed') => {
    setBusyId(rep.id);
    try {
      await resolveAdminUserReport(rep.id, status);
      onShowToast(
        status === 'resolved'
          ? lang === 'en'
            ? 'Report marked as resolved.'
            : 'Meldung als erledigt markiert.'
          : lang === 'en'
          ? 'Report dismissed.'
          : 'Meldung verworfen.'
      );
      await loadReports();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Aktualisieren fehlgeschlagen.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendWarning = async () => {
    if (!warningReport || warningMessage.trim().length < 2) return;
    setModalBusy(true);
    try {
      await warnAdminUser({
        targetUserId: warningReport.reported_user_id,
        message: warningMessage.trim(),
      });
      await resolveAdminUserReport(warningReport.id, 'resolved');
      setWarningReport(null);
      setWarningMessage('');
      onShowToast(
        lang === 'en'
          ? 'Warning sent and report resolved.'
          : 'Verwarnung gesendet & Meldung erledigt.'
      );
      await loadReports();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Verwarnung fehlgeschlagen.');
    } finally {
      setModalBusy(false);
    }
  };

  const handleConfirmBan = async () => {
    if (!banningReport) return;
    setModalBusy(true);
    try {
      await setAdminUserBan({
        targetUserId: banningReport.reported_user_id,
        banned: true,
        reason: banReason,
      });
      await resolveAdminUserReport(banningReport.id, 'resolved');
      setBanningReport(null);
      setBanReason('');
      onShowToast(
        lang === 'en'
          ? 'User banned and report resolved.'
          : 'Nutzer gebannt & Meldung erledigt.'
      );
      await loadReports();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Bannen fehlgeschlagen.');
    } finally {
      setModalBusy(false);
    }
  };

  const filterPills: Array<{ id: ReportFilter; label: string }> = [
    { id: 'open', label: lang === 'en' ? 'Open' : lang === 'ru' ? 'Открытые' : 'Offen' },
    { id: 'resolved', label: lang === 'en' ? 'Resolved' : lang === 'ru' ? 'Решённые' : 'Erledigt' },
    { id: 'all', label: lang === 'en' ? 'All' : lang === 'ru' ? 'Все' : 'Alle' },
  ];

  return (
    <div className="h-full flex flex-col gap-3 min-h-0 max-w-3xl mx-auto w-full">
      {/* Filter Pills + Refresh */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {filterPills.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                    : 'border border-[#27272a] bg-[#141416] text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void loadReports()}
          disabled={loading}
          className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-3 py-1.5 text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer"
        >
          ↻
        </button>
      </div>

      {/* Reports List */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-2.5 pb-6">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-5 h-5 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-8 text-center space-y-1">
            <p className="text-[13px] font-medium text-[#fafafa]">
              {lang === 'en' ? 'No reports' : lang === 'ru' ? 'Жалоб нет' : 'Keine Meldungen'}
            </p>
            <p className="text-[11.5px] text-[#a1a1aa]">
              {filter === 'open'
                ? lang === 'en'
                  ? 'All user reports have been reviewed.'
                  : 'Alle offenen Meldungen wurden bearbeitet.'
                : lang === 'en'
                ? 'No matching reports found.'
                : 'Keine passenden Meldungen gefunden.'}
            </p>
          </div>
        ) : (
          reports.map((rep) => {
            const isBusy = busyId === rep.id;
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
                        <span className="text-[11.5px] text-[#a1a1aa] truncate">
                          <span style={{ fontFamily: "'Roboto', sans-serif" }}>@</span>
                          {rep.reported_username}
                        </span>
                      )}
                      {rep.status !== 'open' && (
                        <span className="rounded-md border border-[#27272a] bg-[#0e0e10] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#a1a1aa]">
                          {rep.status === 'resolved'
                            ? lang === 'en'
                              ? 'Resolved'
                              : 'Erledigt'
                            : lang === 'en'
                            ? 'Dismissed'
                            : 'Verworfen'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#71717a] mt-0.5">
                      {lang === 'en' ? 'Reported by' : 'Gemeldet von'}{' '}
                      <span style={{ fontFamily: "'Roboto', sans-serif" }}>@</span>
                      {rep.reporter_username || rep.reporter_name || 'User'} ·{' '}
                      {formatReportDate(rep.created_at, lang)}
                    </p>
                    <p className="text-[11.5px] font-medium text-[#dc2626] mt-1.5">{rep.reason}</p>
                    {rep.details && (
                      <p className="text-[11.5px] text-[#d4d4d8] mt-1.5 rounded-xl border border-[#27272a] bg-[#0e0e10] px-2.5 py-1.5 leading-snug">
                        {rep.details}
                      </p>
                    )}
                  </div>

                  {/* Quick Actions: Warn, Ban, Resolve */}
                  {rep.status === 'open' && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {rep.reported_user_id !== currentUserId && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            title={lang === 'en' ? 'Warn user' : 'Nutzer verwarnen'}
                            onClick={() => {
                              setWarningReport(rep);
                              setWarningMessage('');
                            }}
                            className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:border-[#f59e0b]/50 hover:text-[#fbbf24] flex items-center justify-center text-[#a1a1aa] transition-colors cursor-pointer disabled:opacity-40"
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
                              disabled={isBusy}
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
                                setBanningReport(rep);
                                setBanReason(rep.reason);
                              }}
                              className="w-8 h-8 rounded-lg border border-[#dc2626]/40 bg-[#dc2626]/10 text-[#dc2626] hover:bg-[#dc2626]/20 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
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
                        disabled={isBusy}
                        title={lang === 'en' ? 'Mark resolved' : 'Als erledigt markieren'}
                        onClick={() => void handleResolve(rep, 'resolved')}
                        className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                      >
                        {isBusy ? (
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
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Warn Modal */}
      {warningReport && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalBusy) setWarningReport(null);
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
                  ? `Warn @${warningReport.reported_username || warningReport.reported_name}`
                  : `@${warningReport.reported_username || warningReport.reported_name} verwarnen`}
              </h4>
            </div>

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

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={modalBusy || warningMessage.trim().length < 2}
                onClick={() => void handleSendWarning()}
                className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-40 text-[#18181b] py-2.5 text-[13px] font-semibold flex items-center justify-center transition-colors cursor-pointer"
              >
                {modalBusy ? (
                  <span className="w-4 h-4 rounded-full border-2 border-[#18181b]/30 border-t-[#18181b] animate-spin" />
                ) : lang === 'en' ? (
                  'Send warning & resolve'
                ) : (
                  'Verwarnen & erledigen'
                )}
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={() => setWarningReport(null)}
                className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#fafafa] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'Cancel' : 'Abbrechen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ban Modal */}
      {banningReport && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalBusy) setBanningReport(null);
          }}
          className="fixed inset-0 z-[80] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="animate-modal-enter w-full max-w-[340px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#dc2626]">
                Moderation
              </p>
              <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                {lang === 'en'
                  ? `Ban @${banningReport.reported_username || banningReport.reported_name}?`
                  : `@${banningReport.reported_username || banningReport.reported_name} bannen?`}
              </h4>
            </div>

            <input
              type="text"
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder={lang === 'en' ? 'Reason (optional)' : 'Grund (optional)'}
              className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-[#dc2626]/60"
            />

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={modalBusy}
                onClick={() => void handleConfirmBan()}
                className="w-full rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-40 text-[#fafafa] py-2.5 text-[13px] font-semibold flex items-center justify-center transition-colors cursor-pointer"
              >
                {modalBusy ? (
                  <span className="w-4 h-4 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
                ) : lang === 'en' ? (
                  'Ban & resolve'
                ) : (
                  'Bannen & erledigen'
                )}
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={() => setBanningReport(null)}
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
