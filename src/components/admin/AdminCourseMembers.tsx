import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addUserToCourseAsAdmin,
  fetchAdminCourseMembers,
  removeUserFromCourseAsAdmin,
  searchAdminUsersByUsername,
  setCourseMemberCanLeaveAsAdmin,
} from '../../lib/api';
import type { AdminCourseMember, AdminUserSuggestion, Course } from '../../types/database';

interface AdminCourseMembersProps {
  compact?: boolean;
  courses: Course[];
  onShowToast: (msg: string) => void;
  onCatalogSynced?: () => Promise<void>;
}

export const AdminCourseMembers: React.FC<AdminCourseMembersProps> = ({
  compact = false,
  courses,
  onShowToast,
  onCatalogSynced,
}) => {
  // Prefer teacher/custom courses at the top of the list so they are quick to find
  const sortedCourses = useMemo(() => {
    return [...courses].sort((a, b) => {
      const aTeacher = a.is_teacher_course ? 0 : 1;
      const bTeacher = b.is_teacher_course ? 0 : 1;
      if (aTeacher !== bTeacher) return aTeacher - bTeacher;
      return a.title.localeCompare(b.title, 'de');
    });
  }, [courses]);

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    () => sortedCourses[0]?.id || ''
  );
  const [members, setMembers] = useState<AdminCourseMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);

  // Add-user form state
  const [usernameInput, setUsernameInput] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | undefined>(undefined);
  const [newCanLeave, setNewCanLeave] = useState(true);
  const [adding, setAdding] = useState(false);

  // Course selector dropdown state
  const [courseMenuOpen, setCourseMenuOpen] = useState(false);
  const courseMenuRef = useRef<HTMLDivElement>(null);

  // Autocomplete suggestions
  const [suggestions, setSuggestions] = useState<AdminUserSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputWrapRef = useRef<HTMLDivElement>(null);

  // Per-member busy / confirm states
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Ensure selectedCourseId stays valid when courses load
  useEffect(() => {
    if (!selectedCourseId && sortedCourses.length > 0) {
      setSelectedCourseId(sortedCourses[0].id);
    }
  }, [selectedCourseId, sortedCourses]);

  const selectedCourse = useMemo(
    () => sortedCourses.find((c) => c.id === selectedCourseId) || null,
    [sortedCourses, selectedCourseId]
  );

  const loadMembers = useCallback(async (courseId: string) => {
    if (!courseId) {
      setMembers([]);
      return;
    }
    setLoadingMembers(true);
    setMembersError(null);
    try {
      const list = await fetchAdminCourseMembers(courseId);
      setMembers(list);
    } catch (err) {
      setMembersError(
        err instanceof Error ? err.message : 'Mitglieder konnten nicht geladen werden.'
      );
    } finally {
      setLoadingMembers(false);
    }
  }, []);

  useEffect(() => {
    if (selectedCourseId) {
      void loadMembers(selectedCourseId);
    }
  }, [selectedCourseId, loadMembers]);

  // Close dropdowns on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (inputWrapRef.current && !inputWrapRef.current.contains(target)) {
        setShowSuggestions(false);
      }
      if (courseMenuRef.current && !courseMenuRef.current.contains(target)) {
        setCourseMenuOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  // Debounced user search for autocomplete
  useEffect(() => {
    if (!showSuggestions) return;
    const handle = window.setTimeout(async () => {
      try {
        const res = await searchAdminUsersByUsername(usernameInput);
        setSuggestions(res);
      } catch {
        setSuggestions([]);
      }
    }, 180);
    return () => window.clearTimeout(handle);
  }, [usernameInput, showSuggestions]);

  const handleAddMember = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = usernameInput.trim().replace(/^@+/, '');
    if (!selectedCourseId) return;
    if (!cleaned) {
      onShowToast('Bitte gib einen Benutzernamen ein.');
      return;
    }

    setAdding(true);
    setShowSuggestions(false);
    try {
      const res = await addUserToCourseAsAdmin(
        selectedCourseId,
        cleaned,
        newCanLeave,
        selectedUserId
      );
      setUsernameInput('');
      setSelectedUserId(undefined);
      onShowToast(
        `@${res.username} wurde hinzugefügt (${res.can_leave ? 'darf verlassen' : 'Verlassen gesperrt'}).`
      );
      await loadMembers(selectedCourseId);
      if (onCatalogSynced) void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Nutzer konnte nicht hinzugefügt werden.');
    } finally {
      setAdding(false);
    }
  };

  const handleToggleCanLeave = async (member: AdminCourseMember) => {
    if (!selectedCourseId || member.is_creator) return;
    const nextValue = !member.can_leave;
    setBusyUserId(member.user_id);
    try {
      await setCourseMemberCanLeaveAsAdmin(selectedCourseId, member.user_id, nextValue);
      setMembers((prev) =>
        prev.map((m) => (m.user_id === member.user_id ? { ...m, can_leave: nextValue } : m))
      );
      onShowToast(
        nextValue
          ? `@${member.username} darf den Kurs jetzt verlassen.`
          : `Verlassen für @${member.username} gesperrt.`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Berechtigung konnte nicht geändert werden.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRemoveMember = async (member: AdminCourseMember) => {
    if (!selectedCourseId) return;
    setBusyUserId(member.user_id);
    setConfirmRemoveId(null);
    try {
      await removeUserFromCourseAsAdmin(selectedCourseId, member.user_id);
      setMembers((prev) => prev.filter((m) => m.user_id !== member.user_id));
      onShowToast(`@${member.username} wurde aus dem Kurs entfernt.`);
      if (onCatalogSynced) void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Nutzer konnte nicht entfernt werden.');
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto no-scrollbar pb-8 space-y-4">
      {/* Course Selector Card */}
      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">
            Kurs auswählen
          </span>
          {selectedCourse?.code && (
            <span className="rounded-md border border-[#27272a] bg-[#0e0e10] px-2 py-0.5 text-[10.5px] font-mono font-semibold text-[#a1a1aa]">
              {selectedCourse.code}
            </span>
          )}
        </div>

        <div ref={courseMenuRef} className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCourseMenuOpen((prev) => !prev);
            }}
            className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer"
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-[13px] font-semibold text-[#fafafa] truncate">
                {selectedCourse?.title || 'Kurs wählen...'}
              </span>
              {selectedCourse && (
                <span className="shrink-0 rounded-md border border-[#27272a] bg-[#141416] px-1.5 py-0.5 text-[10px] font-medium text-[#a1a1aa]">
                  {selectedCourse.is_teacher_course
                    ? 'Lehrer'
                    : selectedCourse.grade_level || selectedCourse.school_type || 'Standard'}
                </span>
              )}
            </div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`shrink-0 text-[#a1a1aa] transition-transform duration-200 ${
                courseMenuOpen ? 'rotate-180' : ''
              }`}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {courseMenuOpen && (
            <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-[#27272a] bg-[#141416] p-1 shadow-2xl z-40 max-h-64 overflow-y-auto no-scrollbar">
              <div className="space-y-0.5">
                {sortedCourses.map((c) => {
                  const isSelected = c.id === selectedCourseId;
                  const meta = c.is_teacher_course
                    ? c.code || 'Lehrer'
                    : c.school_type && c.grade_level
                    ? `${c.school_type} · ${c.grade_level}`
                    : '';
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCourseId(c.id);
                        setConfirmRemoveId(null);
                        setCourseMenuOpen(false);
                      }}
                      className={`w-full rounded-lg px-2.5 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#27272a]/80 text-[#fafafa]'
                          : 'text-[#a1a1aa] hover:bg-[#18181b] hover:text-[#fafafa]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-medium truncate">{c.title}</p>
                        {meta && (
                          <p
                            className={`text-[10.5px] text-[#71717a] truncate mt-0.5 ${
                              c.is_teacher_course ? 'font-mono' : ''
                            }`}
                          >
                            {meta}
                          </p>
                        )}
                      </div>
                      {isSelected && (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="shrink-0 text-[#fafafa]"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add User by Username Card */}
      <form
        onSubmit={handleAddMember}
        className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3.5"
      >
        <div>
          <h2 className="text-[14px] font-semibold text-[#fafafa]">
            Nutzer per Username hinzufügen
          </h2>
          <p className="text-[12px] text-[#a1a1aa] mt-0.5">
            Füge einen Account direkt zu diesem Kurs hinzu und lege fest, ob er selbst austreten darf.
          </p>
        </div>

        <div className={compact ? 'space-y-2.5' : 'flex items-start gap-2.5'}>
          <div ref={inputWrapRef} className="relative flex-1 min-w-0">
            <div className="relative flex items-center">
              <span
                style={{ fontFamily: "'Roboto', sans-serif" }}
                className="pointer-events-none absolute left-3 text-[13.5px] font-normal text-[#71717a] leading-none"
              >
                @
              </span>
              <input
                type="text"
                value={usernameInput}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setUsernameInput(e.target.value);
                  setSelectedUserId(undefined);
                  setShowSuggestions(true);
                }}
                placeholder="username"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] pl-7 pr-3 py-2.5 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-[#52525b] transition-colors"
              />
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-[#27272a] bg-[#141416] p-1 shadow-2xl z-30 max-h-52 overflow-y-auto no-scrollbar">
                {suggestions.map((u) => (
                  <button
                    key={u.user_id}
                    type="button"
                    onClick={() => {
                      setUsernameInput(u.username);
                      setSelectedUserId(u.user_id);
                      setShowSuggestions(false);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-[#18181b] transition-colors cursor-pointer"
                  >
                    <div className="w-6 h-6 rounded-full border border-[#27272a] bg-[#0e0e10] flex items-center justify-center text-[10px] font-semibold text-[#fafafa] shrink-0 overflow-hidden">
                      {u.avatar_url ? (
                        <img
                          src={u.avatar_url}
                          alt={u.username}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        u.avatar_initials || 'DU'
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-[#fafafa] truncate">
                        @{u.username}
                      </p>
                      {u.full_name && (
                        <p className="text-[11px] text-[#71717a] truncate">{u.full_name}</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={adding || !selectedCourseId || !usernameInput.trim()}
            className={`${
              compact ? 'w-full' : 'shrink-0'
            } rounded-xl bg-[#fafafa] text-[#09090b] hover:bg-[#e4e4e7] disabled:opacity-45 disabled:cursor-not-allowed px-4 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer`}
          >
            {adding ? 'Füge hinzu...' : 'Hinzufügen'}
          </button>
        </div>

        {/* Can-leave toggle for newly added user */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-[#fafafa]">Darf Kurs verlassen</p>
            <p className="text-[11px] text-[#71717a]">
              {newCanLeave
                ? 'Nutzer kann selbst aus dem Kurs austreten'
                : 'Gesperrt — nur Admins können den Nutzer entfernen'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={newCanLeave}
            onClick={() => setNewCanLeave((prev) => !prev)}
            className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
              newCanLeave ? 'bg-[#fafafa]' : 'bg-[#27272a]'
            }`}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                newCanLeave ? 'right-0.5 bg-[#09090b]' : 'left-0.5 bg-[#a1a1aa]'
              }`}
            />
          </button>
        </div>
      </form>

      {/* Enrolled Members List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">
            Eingeschriebene Nutzer ({members.length})
          </span>
          <button
            type="button"
            onClick={() => selectedCourseId && void loadMembers(selectedCourseId)}
            disabled={loadingMembers}
            className="text-[11.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer disabled:opacity-40"
          >
            Aktualisieren
          </button>
        </div>

        {loadingMembers ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-8 flex flex-col items-center justify-center gap-2.5">
            <div className="w-5 h-5 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
            <p className="text-[12.5px] text-[#a1a1aa]">Lade Mitglieder...</p>
          </div>
        ) : membersError ? (
          <div className="rounded-2xl border border-[#dc2626]/30 bg-[#dc2626]/10 p-4 text-[12.5px] text-[#dc2626]">
            {membersError}
          </div>
        ) : members.length === 0 ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-6 text-center">
            <p className="text-[13px] font-medium text-[#a1a1aa]">
              Noch keine Nutzer über Einschreibung in diesem Kurs.
            </p>
            <p className="text-[11.5px] text-[#71717a] mt-1">
              Füge oben einen Nutzer per @username hinzu.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {members.map((member) => {
              const isBusy = busyUserId === member.user_id;
              const isConfirmingRemove = confirmRemoveId === member.user_id;
              return (
                <div
                  key={member.user_id}
                  className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 space-y-3 overflow-hidden"
                >
                  {/* Member identity row */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full border border-[#27272a] bg-[#0e0e10] flex items-center justify-center text-[12px] font-semibold text-[#fafafa] shrink-0 overflow-hidden">
                      {member.avatar_url ? (
                        <img
                          src={member.avatar_url}
                          alt={member.username}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        member.avatar_initials || 'DU'
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-[13.5px] font-semibold text-[#fafafa] truncate">
                          {member.full_name || member.username || 'Unbekannt'}
                        </p>
                        {member.is_creator && (
                          <span className="shrink-0 rounded-md border border-[#27272a] bg-[#0e0e10] px-1.5 py-0.5 text-[10px] font-medium text-[#a1a1aa]">
                            Ersteller
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] font-mono text-[#71717a] truncate">
                        @{member.username || 'kein-username'}
                      </p>
                    </div>
                  </div>

                  {/* Controls row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#27272a]/70">
                    {/* Leave permission toggle */}
                    <button
                      type="button"
                      disabled={isBusy || member.is_creator}
                      onClick={() => void handleToggleCanLeave(member)}
                      title={
                        member.is_creator
                          ? 'Kurs-Ersteller können ihren eigenen Kurs nicht verlassen'
                          : member.can_leave
                          ? 'Klicken, um Verlassen zu sperren'
                          : 'Klicken, um Verlassen zu erlauben'
                      }
                      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        member.can_leave
                          ? 'border-[#27272a] bg-[#0e0e10] text-[#fafafa] hover:bg-[#18181b]'
                          : 'border-[#3f3f46] bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa]'
                      }`}
                    >
                      {member.can_leave ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="shrink-0 text-[#fafafa]"
                        >
                          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                        </svg>
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="shrink-0 text-[#a1a1aa]"
                        >
                          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      )}
                      <span>
                        {member.can_leave ? 'Darf verlassen' : 'Verlassen gesperrt'}
                      </span>
                    </button>

                    {/* Remove button with inline 2-step confirmation */}
                    {!member.is_creator && (
                      <div className="flex items-center gap-1.5">
                        {isConfirmingRemove ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmRemoveId(null)}
                              className="rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] px-2.5 py-1.5 text-[11.5px] font-medium text-[#a1a1aa] transition-colors cursor-pointer"
                            >
                              Abbrechen
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRemoveMember(member)}
                              className="rounded-lg border border-[#dc2626]/40 bg-[#dc2626] hover:bg-[#b91c1c] px-2.5 py-1.5 min-w-[82px] text-[11.5px] font-semibold text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? (
                                <span className="w-3.5 h-3.5 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
                              ) : (
                                'Ja, entfernen'
                              )}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmRemoveId(member.user_id)}
                            className="rounded-lg border border-[#dc2626]/30 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 px-2.5 py-1.5 text-[11.5px] font-semibold text-[#dc2626] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Entfernen
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
