/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, lazy, Suspense } from 'react';
import { CustomizationModal } from './components/modals/CustomizationModal';
import { ImportScenarioModal } from './components/modals/ImportScenarioModal';
import { InAppGuideModal } from './components/modals/InAppGuideModal';
import { ScenarioRulesModal } from './components/modals/ScenarioRulesModal';
import { ShareScenarioModal } from './components/modals/ShareScenarioModal';
import { createCafeMember } from './utils/cafeMemberFactory';
import { markAppBootEnd, trackScreen } from './utils/appMetrics';

const HomeScreen = lazy(() =>
  import('./components/screens/HomeScreen').then((m) => ({ default: m.HomeScreen }))
);
const CafeMembersScreen = lazy(() =>
  import('./components/screens/CafeMembersScreen').then((m) => ({ default: m.CafeMembersScreen }))
);
const DistributionCompleteScreen = lazy(() =>
  import('./components/screens/DistributionCompleteScreen').then((m) => ({
    default: m.DistributionCompleteScreen,
  }))
);
const GameSetupScreen = lazy(() =>
  import('./components/screens/GameSetupScreen').then((m) => ({ default: m.GameSetupScreen }))
);
const ModeratorReadyScreen = lazy(() =>
  import('./components/screens/ModeratorReadyScreen').then((m) => ({ default: m.ModeratorReadyScreen }))
);
const ModeratorToolsScreen = lazy(() =>
  import('./components/screens/ModeratorToolsScreen').then((m) => ({ default: m.ModeratorToolsScreen }))
);
const RoleBankScreen = lazy(() =>
  import('./components/screens/RoleBankScreen').then((m) => ({ default: m.RoleBankScreen }))
);
const RoleRevealScreen = lazy(() =>
  import('./components/screens/RoleRevealScreen').then((m) => ({ default: m.RoleRevealScreen }))
);
const RoleFreePickScreen = lazy(() =>
  import('./components/screens/RoleFreePickScreen').then((m) => ({ default: m.RoleFreePickScreen }))
);
const ScenarioEditorScreen = lazy(() =>
  import('./components/screens/ScenarioEditorScreen').then((m) => ({ default: m.ScenarioEditorScreen }))
);
const ScenariosScreen = lazy(() =>
  import('./components/screens/ScenariosScreen').then((m) => ({ default: m.ScenariosScreen }))
);
import {
  ActiveGameSession,
  AppPreferences,
  AppScreen,
  CafeMember,
  CafeMenuItem,
  CafeOrderColumn,
  CashierChargeEntry,
  HomeLobbyPlayer,
  LastMoveCard,
  MemberAccountTransaction,
  MemberGender,
  RevealMode,
  RoleBankItem,
  RoleDefinition,
  SavedRoster,
  Scenario,
  ScenarioTierKey,
} from './types/game';
import { MemberMergePlan, mergeCafeMembers } from './utils/cafeMembersBackup';
import { FullCafeBackupData } from './utils/fullCafeBackup';
import {
  buildShuffledDeck,
  createReportedOrdersSnapshot,
  findQuickOrderMenuItem,
  generateLocalId,
  getMemberPhones,
  getMemberPrimaryPhone,
  memberHasPhone,
  membersShareAnyPhone,
  normalizePhoneForMatch,
  parsePhoneListInput,
  ReportedOrdersMap,
  syncMemberPhoneFields,
  toPersianDigits,
} from './utils/persian';
import {
  sanitizeAlternateNames,
  sanitizeScenarioVariants,
  variantMatchesScenario,
} from './utils/roleBank';
import { scheduleAutoSnapshot } from './utils/dataHub';
import { NativeServices } from './services/nativeServices';
import { PermissionDeniedModal, type PermissionDeniedInfo } from './components/modals/PermissionDeniedModal';
import {
  clampUiScale,
  createDefaultLobbySeats,
  createDefaultSeat,
  DEFAULT_SEAT_COUNT,
  runStorageMigrations,

  ensureUniqueSeatIds,
  loadActiveSession,
  loadAppPreferences,
  loadCafeMembers,
  loadCafeMenu,
  loadCafeOrderColumns,
  loadCustomRoleBank,
  loadHomeLobbyPlayers,
  loadLastMoveCards,
  loadReportedOrders,
  loadRosters,
  loadScenarios,
  mergeDefaultLibrary,
  sanitizeMemberAccountBalance,
  sanitizeMemberAccountTransactions,
  saveActiveSession,
  saveAppPreferences,
  saveCafeMembers,
  saveCafeMenu,
  saveCafeOrderColumns,
  saveCustomRoleBank,
  saveGuideDismissed,
  saveHomeLobbyPlayers,
  saveLastMoveCards,
  saveModeratorMatchState,
  saveReportedOrders,
  saveRosters,
  saveScenarios,
  hydrateCafeMembersFromIdbForApp,
  flushCafeMembersIdb,
} from './utils/storage';


function MobileRouteFallback() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-[#F4F5F7] dark:bg-[#0A0908] text-slate-700 dark:text-slate-200 text-sm font-bold">
      در حال آماده‌سازی…
    </div>
  );
}

try { runStorageMigrations(); } catch { /* ignore */ }

export default function App() {
  const [scenarios, setScenarios] = useState<Scenario[]>(() => loadScenarios());
  const [customBankRoles, setCustomBankRoles] = useState<RoleBankItem[]>(() => loadCustomRoleBank());
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadAppPreferences());
  const [screen, setScreen] = useState<AppScreen>('home');

  useEffect(() => {
    markAppBootEnd();
  }, []);

  useEffect(() => {
    trackScreen(screen);
  }, [screen]);

  // Wave-2: prefer IndexedDB members when available/newer; flush on background
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const fromIdb = await hydrateCafeMembersFromIdbForApp();
        if (!cancelled && fromIdb && fromIdb.length > 0) {
          setCafeMembers(fromIdb);
        }
      } catch {
        /* ignore */
      }
    })();
    const onHide = () => {
      try {
        flushCafeMembersIdb();
      } catch {
        /* ignore */
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);

  const [permissionDeniedInfo, setPermissionDeniedInfo] = useState<PermissionDeniedInfo | null>(null);
  const [toolsReturnScreen, setToolsReturnScreen] = useState<'home' | 'scenarios' | 'complete'>('home');
  const [toolsWithSession, setToolsWithSession] = useState<boolean>(false);

  const [editingScenario, setEditingScenario] = useState<Scenario | null>(null);
  const [setupScenarioId, setSetupScenarioId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveGameSession | null>(() =>
    loadActiveSession()
  );
  const [cafeMembers, setCafeMembers] = useState<CafeMember[]>(() => loadCafeMembers());
  const [cafeOrderColumns, setCafeOrderColumns] = useState<CafeOrderColumn[]>(() =>
    loadCafeOrderColumns()
  );
  const [cafeMenu, setCafeMenu] = useState<CafeMenuItem[]>(() => loadCafeMenu());
  const [homeLobbyPlayers, setHomeLobbyPlayers] = useState<HomeLobbyPlayer[]>(() => {
    const loaded = loadHomeLobbyPlayers();
    const quick0 = findQuickOrderMenuItem(cafeMenu, 0, cafeOrderColumns[0]?.label);
    const quick1 = findQuickOrderMenuItem(cafeMenu, 1, cafeOrderColumns[1]?.label);
    if (!quick0 && !quick1) return loaded;

    return loaded.map((p) => {
      let nextOrders = p.menuOrders ? { ...p.menuOrders } : undefined;
      const nextChecks: [boolean, boolean, boolean, boolean] = [...p.checks];
      let changed = false;

      const pairs: Array<[0 | 1, CafeMenuItem | undefined]> = [
        [0, quick0],
        [1, quick1],
      ];
      for (const [colIdx, item] of pairs) {
        if (!item) continue;
        const qty = Math.max(0, Math.floor(nextOrders?.[item.id] ?? 0));
        if (nextChecks[colIdx] && qty === 0) {
          nextOrders = { ...(nextOrders ?? {}), [item.id]: 1 };
          changed = true;
        } else if (!nextChecks[colIdx] && qty > 0) {
          nextChecks[colIdx] = true;
          changed = true;
        }
      }
      return changed ? { ...p, checks: nextChecks, menuOrders: nextOrders } : p;
    });
  });
  const [savedRosters, setSavedRosters] = useState<SavedRoster[]>(() => loadRosters());
  const [lastMoveCards, setLastMoveCards] = useState<LastMoveCard[]>(() =>
    loadLastMoveCards()
  );
  const [usedLastMoveCardIds, setUsedLastMoveCardIds] = useState<string[]>([]);
  const [reportedOrdersSnapshot, setReportedOrdersSnapshot] = useState<ReportedOrdersMap | null>(
    () => loadReportedOrders()
  );

  // Modals state
  const [rulesModalTarget, setRulesModalTarget] = useState<{
    scenario: Scenario;
    tierKey?: ScenarioTierKey;
  } | null>(null);
  const [shareModalTarget, setShareModalTarget] = useState<Scenario | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showCustomizationModal, setShowCustomizationModal] = useState(false);
  const [customizationInitialTab, setCustomizationInitialTab] = useState<'cafe' | 'game' | 'data' | undefined>(undefined);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [guideInitialStep, setGuideInitialStep] = useState(0);


  useEffect(() => {
    const prev = (window as any).__onPermResult;
    (window as any).__onPermResult = (status: string) => {
      try { if (typeof prev === 'function') prev(status); } catch { /* */ }
      if (status === 'denied' || status === 'denied-permanently') {
        setPermissionDeniedInfo({
          title: 'مجوز لازم تایید نشد',
          reason:
            status === 'denied-permanently'
              ? 'دسترسی به‌صورت دائمی رد شده است. بدون فعال‌سازی از تنظیمات، ارسال پیامک و برخی قابلیت‌ها کار نمی‌کنند.'
              : 'برای ارسال پیامک نقش‌ها و سفارش باریستا، مجوز پیامک ضروری است.',
          settingsHint: 'تنظیمات گوشی ← برنامه‌ها ← GodClub ← مجوزها ← پیامک (SMS) و تلفن را فعال کنید.',
          permanent: status === 'denied-permanently',
        });
      }
    };
    return () => {
      (window as any).__onPermResult = prev;
    };
  }, []);

  useEffect(() => {
    saveScenarios(scenarios);
  }, [scenarios]);

  useEffect(() => {
    saveCustomRoleBank(customBankRoles);
  }, [customBankRoles]);

  useEffect(() => {
    saveAppPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    saveCafeMembers(cafeMembers);
  }, [cafeMembers]);

  useEffect(() => {
    scheduleAutoSnapshot({
      scenarios,
      customBankRoles,
      cafeMembers,
      cafeOrderColumns,
      cafeMenu,
      homeLobbyPlayers,
      preferences,
    });
  }, [cafeMembers, scenarios, cafeMenu, cafeOrderColumns, homeLobbyPlayers, customBankRoles, preferences]);

  useEffect(() => {
    saveCafeOrderColumns(cafeOrderColumns);
  }, [cafeOrderColumns]);

  useEffect(() => {
    saveCafeMenu(cafeMenu);
  }, [cafeMenu]);

  useEffect(() => {
    saveHomeLobbyPlayers(homeLobbyPlayers);
  }, [homeLobbyPlayers]);

  useEffect(() => {
    saveRosters(savedRosters);
  }, [savedRosters]);

  useEffect(() => {
    saveLastMoveCards(lastMoveCards);
  }, [lastMoveCards]);

  useEffect(() => {
    saveReportedOrders(reportedOrdersSnapshot);
  }, [reportedOrdersSnapshot]);

  useEffect(() => {
    const isDark = preferences.themeMode !== 'light';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#090B10' : '#F4F5F7');
    }
  }, [preferences.themeMode]);

  useEffect(() => {
    const scale = clampUiScale(preferences.uiScale);
    document.documentElement.style.fontSize = `${(16 * scale) / 100}px`;
  }, [preferences.uiScale]);

  useEffect(() => {
    saveActiveSession(activeSession);
  }, [activeSession]);

  // Lock Android/browser back navigation during secret role distribution
  useEffect(() => {
    if (screen !== 'reveal' && screen !== 'free-pick') return;

    window.history.pushState({ revealLock: true }, '');
    const handlePopState = () => {
      window.history.pushState({ revealLock: true }, '');
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [screen]);

  // این بخش برای Capacitor آماده شده: همگام‌سازی StatusBar، مخفی کردن SplashScreen و مدیریت دکمه Back اندروید
  useEffect(() => {
    return NativeServices.lifecycle.initializeAppShell({
      isDark: preferences.themeMode !== 'light',
      onHardwareBack: () => {
        if (showCustomizationModal) {
          setShowCustomizationModal(false);
          return true;
        }
        if (showGuideModal) {
          setShowGuideModal(false);
          return true;
        }
        if (rulesModalTarget) {
          setRulesModalTarget(null);
          return true;
        }
        if (shareModalTarget) {
          setShareModalTarget(null);
          return true;
        }
        if (showImportModal) {
          setShowImportModal(false);
          return true;
        }
        if (screen === 'reveal' || screen === 'free-pick') {
          return true;
        }
        if (screen === 'role-bank' || screen === 'scenario-editor' || screen === 'setup') {
          setScreen('scenarios');
          return true;
        }
        if (screen !== 'home') {
          setScreen('home');
          return true;
        }
        return false;
      },
    });
  }, [
    preferences.themeMode,
    screen,
    showCustomizationModal,
    showGuideModal,
    rulesModalTarget,
    shareModalTarget,
    showImportModal,
  ]);

  const assignMemberToNextFreeSeat = (
    rows: HomeLobbyPlayer[],
    member: CafeMember
  ): HomeLobbyPlayer[] => {
    if (rows.some((p) => !p.isSeatPlaceholder && p.memberId === member.id)) {
      return rows;
    }
    const freeIdx = rows.findIndex((p) => p.isSeatPlaceholder);
    if (freeIdx !== -1) {
      return rows.map((p, idx) =>
        idx === freeIdx
          ? {
              ...p,
              memberId: member.id,
              name: member.name,
              phone: member.phone,
              isSeatPlaceholder: false,
            }
          : p
      );
    }
    return [
      ...rows,
      {
        id: generateLocalId('seat'),
        memberId: member.id,
        name: member.name,
        phone: member.phone,
        isSeatPlaceholder: false,
        checks: [false, false, false, false],
      },
    ];
  };

  const normalizeSeatPlaceholders = (rows: HomeLobbyPlayer[]): HomeLobbyPlayer[] =>
    ensureUniqueSeatIds(rows).map((p, idx) =>
      p.isSeatPlaceholder ? { ...p, name: `سیت ${toPersianDigits(idx + 1)}` } : p
    );

  const clearOrRemoveSeatInList = (
    rows: HomeLobbyPlayer[],
    predicate: (p: HomeLobbyPlayer) => boolean
  ): HomeLobbyPlayer[] => {
    if (rows.length > DEFAULT_SEAT_COUNT) {
      const filtered = rows.filter((p) => !predicate(p));
      if (filtered.length >= DEFAULT_SEAT_COUNT) {
        return normalizeSeatPlaceholders(filtered);
      }
    }
    return rows.map((p, idx) =>
      predicate(p)
        ? {
            ...p,
            memberId: undefined,
            phone: undefined,
            name: `سیت ${toPersianDigits(idx + 1)}`,
            isSeatPlaceholder: true,
            checks: [false, false, false, false] as [boolean, boolean, boolean, boolean],
            menuOrders: undefined,
          }
        : p
    );
  };

  const handleReorderLobbyPlayers = (nextRows: HomeLobbyPlayer[]) => {
    setHomeLobbyPlayers(normalizeSeatPlaceholders(nextRows));
  };

  const handleAddCafeMember = (
    name: string,
    phone: string,
    alsoAddToLobby: boolean,
    avatarUrl?: string,
    notes?: string,
    gender?: MemberGender,
    birthDate?: string,
    phones?: string[]
  ) => {
    const nextMember = createCafeMember(
      name,
      phone,
      avatarUrl,
      cafeMembers.length,
      notes,
      gender,
      birthDate,
      phones
    );
    setCafeMembers((prev) => [nextMember, ...prev]);
    if (alsoAddToLobby) {
      setHomeLobbyPlayers((prev) => assignMemberToNextFreeSeat(prev, nextMember));
    }
  };

  const syncSavedRostersWithMembers = (
    rosters: SavedRoster[],
    membersList: CafeMember[],
    removeMissingMemberIds = false
  ): SavedRoster[] => {
    const byId = new Map(membersList.map((m) => [m.id, m]));
    return rosters
      .map((roster) => {
        if (!Array.isArray(roster.memberIds) || roster.memberIds.length === 0) {
          return roster;
        }
        const nextIds: string[] = [];
        const nextPlayers: string[] = [];
        let changed = false;

        roster.memberIds.forEach((id, idx) => {
          const match = byId.get(id);
          if (match) {
            nextIds.push(match.id);
            nextPlayers.push(match.name);
            if (roster.players[idx] !== match.name) {
              changed = true;
            }
          } else if (!removeMissingMemberIds) {
            nextIds.push(id);
            if (roster.players[idx]) {
              nextPlayers.push(roster.players[idx]);
            }
          } else {
            changed = true;
          }
        });

        if (!changed && nextIds.length === roster.memberIds.length) {
          return roster;
        }
        return {
          ...roster,
          memberIds: nextIds,
          players: nextPlayers,
          updatedAt: Date.now(),
        };
      })
      .filter((r) => r.players.length > 0);
  };

  const handleUpdateCafeMember = (updated: CafeMember) => {
    setCafeMembers((prev) => {
      const nextMembers = prev.map((m) => (m.id === updated.id ? updated : m));
      setSavedRosters((rosters) => syncSavedRostersWithMembers(rosters, nextMembers));
      return nextMembers;
    });
    setHomeLobbyPlayers((prev) =>
      prev.map((p) =>
        p.memberId === updated.id ? { ...p, name: updated.name, phone: updated.phone } : p
      )
    );
  };

  const handleDeleteCafeMember = (memberId: string) => {
    setCafeMembers((prev) => {
      const nextMembers = prev.filter((m) => m.id !== memberId);
      setSavedRosters((rosters) => syncSavedRostersWithMembers(rosters, nextMembers, true));
      return nextMembers;
    });
    setHomeLobbyPlayers((prev) =>
      clearOrRemoveSeatInList(prev, (p) => p.memberId === memberId)
    );
  };

  const handleMergeCafeMembers = (plans: MemberMergePlan[]) => {
    if (plans.length === 0) return;
    const mergedByKeepId = new Map<string, CafeMember>();
    const redirectRemoveIdToMerged = new Map<string, CafeMember>();

    for (const plan of plans) {
      mergedByKeepId.set(plan.keepId, plan.mergedMember);
      for (const removeId of plan.removeIds) {
        if (removeId !== plan.keepId) {
          redirectRemoveIdToMerged.set(removeId, plan.mergedMember);
        }
      }
    }

    setCafeMembers((prev) => {
      const nextMembers = prev
        .filter((m) => !redirectRemoveIdToMerged.has(m.id))
        .map((m) => mergedByKeepId.get(m.id) ?? m);

      setSavedRosters((rosters) => {
        const remappedRosters = rosters.map((roster) => {
          if (!Array.isArray(roster.memberIds) || roster.memberIds.length === 0) {
            return roster;
          }
          const seen = new Set<string>();
          const nextIds: string[] = [];
          const nextPlayers: string[] = [];
          roster.memberIds.forEach((id, idx) => {
            const target = redirectRemoveIdToMerged.get(id) ?? mergedByKeepId.get(id);
            const resolvedId = target ? target.id : id;
            if (seen.has(resolvedId)) return;
            seen.add(resolvedId);
            nextIds.push(resolvedId);
            nextPlayers.push(target ? target.name : roster.players[idx] ?? '');
          });
          return {
            ...roster,
            memberIds: nextIds,
            players: nextPlayers,
            updatedAt: Date.now(),
          };
        });
        return syncSavedRostersWithMembers(remappedRosters, nextMembers, true);
      });

      return nextMembers;
    });

    setHomeLobbyPlayers((prev) => {
      const seenMemberIds = new Set<string>();
      const remapped = prev.map((p) => {
        if (p.isSeatPlaceholder || !p.memberId) return p;
        const target =
          redirectRemoveIdToMerged.get(p.memberId) ?? mergedByKeepId.get(p.memberId);
        const resolvedId = target ? target.id : p.memberId;
        if (seenMemberIds.has(resolvedId)) {
          return null;
        }
        seenMemberIds.add(resolvedId);
        return target
          ? { ...p, memberId: target.id, name: target.name, phone: target.phone }
          : p;
      });
      const withoutDupes = remapped.filter((p): p is HomeLobbyPlayer => p !== null);
      while (withoutDupes.length < DEFAULT_SEAT_COUNT) {
        withoutDupes.push(createDefaultSeat(withoutDupes.length, true));
      }
      return normalizeSeatPlaceholders(withoutDupes);
    });

    setActiveSession((prev) => {
      if (!prev || !Array.isArray(prev.playerMemberIds)) return prev;
      let changed = false;
      const nextIds = prev.playerMemberIds.map((id) => {
        if (!id) return id;
        const target = redirectRemoveIdToMerged.get(id);
        if (!target) return id;
        changed = true;
        return target.id;
      });
      return changed ? { ...prev, playerMemberIds: nextIds } : prev;
    });
  };

  const moveCafeMembersToTop = (memberIds: string[]) => {
    if (memberIds.length === 0) return;
    const idSet = new Set(memberIds);
    setCafeMembers((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      const prioritized: CafeMember[] = [];
      const seen = new Set<string>();
      for (const id of memberIds) {
        if (seen.has(id)) continue;
        const found = byId.get(id);
        if (found) {
          seen.add(id);
          prioritized.push(found);
        }
      }
      if (prioritized.length === 0) return prev;
      const rest = prev.filter((m) => !idSet.has(m.id));
      return [...prioritized, ...rest];
    });
  };

  const handleToggleLobbyMember = (member: CafeMember) => {
    const existsInLobby = homeLobbyPlayers.some(
      (p) => !p.isSeatPlaceholder && p.memberId === member.id
    );
    setHomeLobbyPlayers((prev) => {
      const exists = prev.some((p) => !p.isSeatPlaceholder && p.memberId === member.id);
      if (exists) {
        return clearOrRemoveSeatInList(prev, (p) => p.memberId === member.id);
      }
      return assignMemberToNextFreeSeat(prev, member);
    });
    if (!existsInLobby) {
      moveCafeMembersToTop([member.id]);
    }
  };

  const handleAddAllCafeMembersToLobby = () => {
    setHomeLobbyPlayers((prev) => {
      let next = [...prev];
      for (const member of cafeMembers) {
        next = assignMemberToNextFreeSeat(next, member);
      }
      return next;
    });
  };

  const handleToggleMembersBatch = (membersSubset: CafeMember[], shouldAdd: boolean) => {
    const subsetIds = new Set(membersSubset.map((m) => m.id));
    if (shouldAdd) {
      setHomeLobbyPlayers((prev) => {
        let next = [...prev];
        for (const member of membersSubset) {
          next = assignMemberToNextFreeSeat(next, member);
        }
        return next;
      });
      moveCafeMembersToTop(membersSubset.map((m) => m.id));
    } else {
      setHomeLobbyPlayers((prev) =>
        clearOrRemoveSeatInList(prev, (p) => Boolean(p.memberId && subsetIds.has(p.memberId)))
      );
    }
  };

  const handleSaveRoster = (name: string, targetMembers: CafeMember[]) => {
    const cleanName = name.trim();
    if (!cleanName || targetMembers.length === 0) return;
    const nextRoster: SavedRoster = {
      id: generateLocalId('roster'),
      name: cleanName,
      players: targetMembers.map((m) => m.name),
      memberIds: targetMembers.map((m) => m.id),
      updatedAt: Date.now(),
    };
    setSavedRosters((prev) => [nextRoster, ...prev]);
  };

  const handleApplyRoster = (roster: SavedRoster, mode: 'replace' | 'add'): number => {
    const matchedMembers: Array<{ member?: CafeMember; fallbackName: string }> = [];
    const seenIds = new Set<string>();

    if (Array.isArray(roster.memberIds) && roster.memberIds.length > 0) {
      roster.memberIds.forEach((id, idx) => {
        const found = cafeMembers.find((m) => m.id === id);
        if (found && !seenIds.has(found.id)) {
          seenIds.add(found.id);
          matchedMembers.push({ member: found, fallbackName: found.name });
        } else if (roster.players[idx]) {
          matchedMembers.push({ fallbackName: roster.players[idx] });
        }
      });
    } else {
      for (const rawName of roster.players) {
        const clean = rawName.trim();
        if (!clean) continue;
        const found =
          cafeMembers.find((m) => m.name.trim() === clean) ??
          cafeMembers.find((m) => m.name.trim().startsWith(`${clean} `));
        if (found && !seenIds.has(found.id)) {
          seenIds.add(found.id);
          matchedMembers.push({ member: found, fallbackName: found.name });
        } else {
          matchedMembers.push({ fallbackName: clean });
        }
      }
    }

    if (matchedMembers.length === 0) return 0;

    setHomeLobbyPlayers((prev) => {
      let next =
        mode === 'replace' ? createDefaultLobbySeats(DEFAULT_SEAT_COUNT) : [...prev];

      for (const entry of matchedMembers) {
        if (entry.member) {
          next = assignMemberToNextFreeSeat(next, entry.member);
        } else {
          const alreadyByName = next.some(
            (p) => !p.isSeatPlaceholder && p.name.trim() === entry.fallbackName
          );
          if (alreadyByName) continue;
          const freeIdx = next.findIndex((p) => p.isSeatPlaceholder);
          if (freeIdx !== -1) {
            next = next.map((p, idx) =>
              idx === freeIdx
                ? { ...p, memberId: undefined, name: entry.fallbackName, isSeatPlaceholder: false }
                : p
            );
          } else {
            next = [
              ...next,
              {
                id: generateLocalId('seat'),
                name: entry.fallbackName,
                isSeatPlaceholder: false,
                checks: [false, false, false, false],
              },
            ];
          }
        }
      }

      return normalizeSeatPlaceholders(next);
    });

    const selectedMemberIds = matchedMembers
      .map((entry) => entry.member?.id)
      .filter((id): id is string => Boolean(id));
    if (selectedMemberIds.length > 0) {
      moveCafeMembersToTop(selectedMemberIds);
    }

    return matchedMembers.length;
  };

  const handleDeleteRoster = (rosterId: string) => {
    setSavedRosters((prev) => prev.filter((r) => r.id !== rosterId));
  };

  const handleAddExtraSeat = () => {
    setHomeLobbyPlayers((prev) =>
      ensureUniqueSeatIds([...prev, createDefaultSeat(prev.length, true)])
    );
  };

  const handleAssignSeatMember = (seatId: string, member: CafeMember) => {
    setHomeLobbyPlayers((prev) =>
      prev.map((p, idx) => {
        if (p.id === seatId) {
          return {
            ...p,
            memberId: member.id,
            name: member.name,
            phone: member.phone,
            isSeatPlaceholder: false,
          };
        }
        if (p.memberId === member.id) {
          return {
            ...p,
            memberId: undefined,
            phone: undefined,
            name: `سیت ${toPersianDigits(idx + 1)}`,
            isSeatPlaceholder: true,
          };
        }
        return p;
      })
    );
    moveCafeMembersToTop([member.id]);
  };

  const handleImportCafeMembers = (
    incoming: CafeMember[],
    mode: 'merge' | 'replace'
  ): { addedCount: number; updatedCount: number; totalCount: number } => {
    if (mode === 'replace') {
      setCafeMembers(incoming);
      const byId = new Map(incoming.map((m) => [m.id, m]));
      const byPhone = new Map<string, CafeMember>();
      const nameCounts = new Map<string, number>();
      const candidateByName = new Map<string, CafeMember>();
      for (const m of incoming) {
        for (const phoneItem of getMemberPhones(m)) {
          const normPhone = normalizePhoneForMatch(phoneItem);
          if (normPhone && !byPhone.has(normPhone)) byPhone.set(normPhone, m);
        }
        const normName = m.name.trim().toLowerCase();
        if (normName) {
          nameCounts.set(normName, (nameCounts.get(normName) ?? 0) + 1);
          candidateByName.set(normName, m);
        }
      }
      const uniqueByName = new Map<string, CafeMember>();
      for (const [normName, count] of nameCounts) {
        if (count === 1) {
          const matched = candidateByName.get(normName);
          if (matched) uniqueByName.set(normName, matched);
        }
      }

      setHomeLobbyPlayers((prev) =>
        prev.map((p) => {
          if (p.isSeatPlaceholder) return p;
          const seatPhoneNorm = p.phone ? normalizePhoneForMatch(p.phone) : '';
          const match =
            (p.memberId ? byId.get(p.memberId) : undefined) ??
            (seatPhoneNorm ? byPhone.get(seatPhoneNorm) : undefined) ??
            uniqueByName.get(p.name.trim().toLowerCase());
          if (match) {
            return { ...p, memberId: match.id, name: match.name, phone: match.phone };
          }
          return p.memberId ? { ...p, memberId: undefined } : p;
        })
      );
      setSavedRosters((rosters) => syncSavedRostersWithMembers(rosters, incoming, true));
      return { addedCount: incoming.length, updatedCount: 0, totalCount: incoming.length };
    }

    const result = mergeCafeMembers(cafeMembers, incoming);
    setCafeMembers(result.merged);
    const byId = new Map(result.merged.map((m) => [m.id, m]));
    setHomeLobbyPlayers((prev) =>
      prev.map((p) => {
        if (!p.memberId) return p;
        const match = byId.get(p.memberId);
        return match ? { ...p, name: match.name, phone: match.phone } : p;
      })
    );
    setSavedRosters((rosters) => syncSavedRostersWithMembers(rosters, result.merged));
    return {
      addedCount: result.addedCount,
      updatedCount: result.updatedCount,
      totalCount: result.merged.length,
    };
  };

  const handleAssignSeatCustom = (
    seatId: string,
    name: string,
    phone?: string,
    registerAsMember = false
  ) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const syncedIncoming = syncMemberPhoneFields(parsePhoneListInput(phone ?? ''));

    if (registerAsMember) {
      // Only link to an existing member if they share an actual phone number (allows distinct players with the same name)
      const existingMatch = memberHasPhone(syncedIncoming)
        ? cafeMembers.find((m) => membersShareAnyPhone(m, syncedIncoming))
        : undefined;

      if (existingMatch) {
        const mergedPhones = syncMemberPhoneFields([
          ...getMemberPhones(existingMatch),
          ...getMemberPhones(syncedIncoming),
        ]);
        const phoneChanged =
          mergedPhones.phone !== existingMatch.phone ||
          JSON.stringify(mergedPhones.phones ?? []) !==
            JSON.stringify(existingMatch.phones ?? []);
        const syncedMember: CafeMember = phoneChanged
          ? {
              ...existingMatch,
              phone: mergedPhones.phone,
              phones: mergedPhones.phones,
            }
          : existingMatch;
        if (syncedMember !== existingMatch) {
          setCafeMembers((prev) =>
            prev.map((m) => (m.id === syncedMember.id ? syncedMember : m))
          );
        }
        handleAssignSeatMember(seatId, syncedMember);
        return;
      }

      const nextMember = createCafeMember(
        cleanName,
        syncedIncoming.phone,
        undefined,
        cafeMembers.length,
        undefined,
        undefined,
        undefined,
        syncedIncoming.phones
      );
      setCafeMembers((prev) => [nextMember, ...prev]);
      setHomeLobbyPlayers((prev) =>
        prev.map((p) =>
          p.id === seatId
            ? {
                ...p,
                memberId: nextMember.id,
                name: nextMember.name,
                phone: nextMember.phone,
                isSeatPlaceholder: false,
              }
            : p
        )
      );
      return;
    }

    setHomeLobbyPlayers((prev) =>
      prev.map((p) =>
        p.id === seatId
          ? {
              ...p,
              memberId: undefined,
              phone: syncedIncoming.phone || undefined,
              name: cleanName,
              isSeatPlaceholder: false,
            }
          : p
      )
    );
  };

  const handleToggleLobbyPlayerCheck = (playerId: string, colIndex: 0 | 1 | 2 | 3) => {
    const targetMenu =
      colIndex === 0 || colIndex === 1
        ? findQuickOrderMenuItem(cafeMenu, colIndex, cafeOrderColumns[colIndex]?.label)
        : undefined;

    setHomeLobbyPlayers((prev) =>
      prev.map((p) => {
        if (p.id !== playerId) return p;
        const currentQty = targetMenu
          ? Math.max(0, Math.floor(p.menuOrders?.[targetMenu.id] ?? 0))
          : 0;
        const currentlyActive = Boolean(p.checks[colIndex]) || currentQty > 0;
        const nextChecked = !currentlyActive;

        const nextChecks: [boolean, boolean, boolean, boolean] = [...p.checks];
        nextChecks[colIndex] = nextChecked;

        let nextMenuOrders = p.menuOrders ? { ...p.menuOrders } : undefined;
        if (targetMenu) {
          if (nextChecked) {
            nextMenuOrders = {
              ...(nextMenuOrders ?? {}),
              [targetMenu.id]: Math.max(1, currentQty),
            };
          } else if (nextMenuOrders) {
            delete nextMenuOrders[targetMenu.id];
            if (Object.keys(nextMenuOrders).length === 0) {
              nextMenuOrders = undefined;
            }
          }
        }

        return {
          ...p,
          checks: nextChecks,
          menuOrders: nextMenuOrders,
        };
      })
    );
  };

  const handleUpdatePlayerMenuOrders = (
    playerId: string,
    nextOrders: Record<string, number> | undefined
  ) => {
    const quick0 = findQuickOrderMenuItem(cafeMenu, 0, cafeOrderColumns[0]?.label);
    const quick1 = findQuickOrderMenuItem(cafeMenu, 1, cafeOrderColumns[1]?.label);

    setHomeLobbyPlayers((prev) =>
      prev.map((p) => {
        if (p.id !== playerId) return p;
        const nextChecks: [boolean, boolean, boolean, boolean] = [...p.checks];
        if (quick0) {
          nextChecks[0] = Math.max(0, Math.floor(nextOrders?.[quick0.id] ?? 0)) > 0;
        }
        if (quick1) {
          nextChecks[1] = Math.max(0, Math.floor(nextOrders?.[quick1.id] ?? 0)) > 0;
        }
        return { ...p, checks: nextChecks, menuOrders: nextOrders };
      })
    );
  };

  const handleResetAllLobbyChecks = () => {
    setHomeLobbyPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        checks: [false, false, false, false],
        menuOrders: undefined,
      }))
    );
    setReportedOrdersSnapshot(null);
  };

  const handleCommitBaristaOrderReport = () => {
    setReportedOrdersSnapshot(createReportedOrdersSnapshot(homeLobbyPlayers));
  };

  const handleAddMemberAccountTransaction = (
    memberId: string,
    txInput: {
      type: MemberAccountTransaction['type'];
      amount: number;
      note: string;
    }
  ) => {
    const roundedAmount = Math.round(txInput.amount);
    if (!Number.isFinite(roundedAmount) || roundedAmount === 0) return;
    const tx: MemberAccountTransaction = {
      id: generateLocalId('tx'),
      type: txInput.type,
      amount: roundedAmount,
      note: txInput.note.trim() || (roundedAmount > 0 ? 'پرداخت / واریز' : 'ثبت بدهی'),
      createdAt: Date.now(),
    };
    setCafeMembers((prev) =>
      prev.map((m) => {
        if (m.id !== memberId) return m;
        const nextBalance = sanitizeMemberAccountBalance((m.accountBalance ?? 0) + roundedAmount);
        const nextTxs = sanitizeMemberAccountTransactions([tx, ...(m.accountTransactions ?? [])]);
        return {
          ...m,
          ...(nextBalance !== undefined ? { accountBalance: nextBalance } : { accountBalance: undefined }),
          ...(nextTxs ? { accountTransactions: nextTxs } : { accountTransactions: undefined }),
        };
      })
    );
  };

  const handleApplyCashierCharges = (
    charges: CashierChargeEntry[],
    clearTableOrders: boolean
  ) => {
    if (charges.length === 0) return;
    const now = Date.now();
    const existingById = new Map(cafeMembers.map((m) => [m.id, m]));
    const newMembers: CafeMember[] = [];
    const seatToNewMemberId = new Map<string, string>();
    const txUpdatesByMemberId = new Map<
      string,
      { delta: number; txs: MemberAccountTransaction[] }
    >();

    charges.forEach((charge, idx) => {
      // سفارش واقعی + مابه‌التفاوت بانک (اگر مجموع کافه ۱۲ساعته هنوز زیر سقف بانک باشد)
      const totalBill = Math.max(
        0,
        Math.round(charge.entryFee + charge.cafeOrdersTotal + charge.cafeBankFee)
      );
      if (totalBill <= 0) return;

      let targetId =
        charge.memberId && existingById.has(charge.memberId) ? charge.memberId : undefined;
      if (!targetId) {
        const cleanName = charge.playerName.trim() || `بازیکن ${toPersianDigits(idx + 1)}`;
        const created = createCafeMember(
          cleanName,
          charge.phone?.trim() ?? '',
          undefined,
          cafeMembers.length + newMembers.length
        );
        targetId = created.id;
        newMembers.push(created);
        existingById.set(targetId, created);
        seatToNewMemberId.set(charge.seatId, targetId);
      }

      const txTimestamp = now + idx * 2;
      const bankFee = Math.max(0, Math.round(charge.cafeBankFee));
      const chargeTx: MemberAccountTransaction = {
        id: generateLocalId('tx'),
        type: 'charge',
        amount: -totalBill,
        entryFee: Math.max(0, Math.round(charge.entryFee)),
        cafeOrdersTotal: Math.max(0, Math.round(charge.cafeOrdersTotal)),
        cafeBankFee: bankFee,
        playerCount: Math.max(1, Math.round(charge.playerCount)),
        cafeOrderDetail: charge.cafeOrderDetail,
        note: (() => {
          const bits: string[] = [`ثبت میز ${toPersianDigits(charge.playerCount)} نفر`];
          if (charge.cafeOrderDetail) bits.push(`سفارش: ${charge.cafeOrderDetail}`);
          else if (charge.cafeOrdersTotal > 0)
            bits.push(`سفارش کافه ${toPersianDigits(Math.round(charge.cafeOrdersTotal))}`);
          if (bankFee > 0) bits.push('بانک کافه ۱۲ساعته');
          return bits.join(' · ');
        })(),
        createdAt: txTimestamp,
      };

      const entryTxs: MemberAccountTransaction[] = [chargeTx];
      let netDelta = -totalBill;

      // تسویه فقط وقتی صریحاً درخواست شود (از پروفایل عضو)؛ دکمه «ثبت» فقط بدهی ثبت می‌کند
      if (charge.settleImmediately) {
        entryTxs.unshift({
          id: generateLocalId('tx'),
          type: 'payment',
          amount: totalBill,
          note: 'تسویه کامل',
          createdAt: txTimestamp + 1,
        });
        netDelta = 0;
      }

      const prevBucket = txUpdatesByMemberId.get(targetId);
      if (prevBucket) {
        prevBucket.delta += netDelta;
        prevBucket.txs.push(...entryTxs);
      } else {
        txUpdatesByMemberId.set(targetId, { delta: netDelta, txs: entryTxs });
      }
    });

    if (txUpdatesByMemberId.size > 0) {
      setCafeMembers((prev) => {
        const updatedExisting = prev.map((m) => {
          const update = txUpdatesByMemberId.get(m.id);
          if (!update) return m;
          const nextBalance = sanitizeMemberAccountBalance((m.accountBalance ?? 0) + update.delta);
          const mergedTxs = sanitizeMemberAccountTransactions([
            ...update.txs,
            ...(m.accountTransactions ?? []),
          ]);
          const cutoff = Date.now() - 12 * 60 * 60 * 1000;
          const nextTxs = mergedTxs
            ? mergedTxs.filter((tx) => typeof tx.createdAt === 'number' && tx.createdAt >= cutoff)
            : undefined;
          return {
            ...m,
            ...(nextBalance !== undefined ? { accountBalance: nextBalance } : { accountBalance: undefined }),
            ...(nextTxs ? { accountTransactions: nextTxs } : { accountTransactions: undefined }),
          };
        });

        const updatedNew = newMembers.map((m) => {
          const update = txUpdatesByMemberId.get(m.id);
          if (!update) return m;
          const nextBalance = sanitizeMemberAccountBalance((m.accountBalance ?? 0) + update.delta);
          const mergedTxs = sanitizeMemberAccountTransactions([
            ...update.txs,
            ...(m.accountTransactions ?? []),
          ]);
          const cutoff = Date.now() - 12 * 60 * 60 * 1000;
          const nextTxs = mergedTxs
            ? mergedTxs.filter((tx) => typeof tx.createdAt === 'number' && tx.createdAt >= cutoff)
            : undefined;
          return {
            ...m,
            ...(nextBalance !== undefined ? { accountBalance: nextBalance } : { accountBalance: undefined }),
            ...(nextTxs ? { accountTransactions: nextTxs } : { accountTransactions: undefined }),
          };
        });

        return updatedNew.length > 0 ? [...updatedNew, ...updatedExisting] : updatedExisting;
      });
    }

    if (clearTableOrders || seatToNewMemberId.size > 0) {
      setHomeLobbyPlayers((prev) =>
        prev.map((p) => {
          const newMemberId = seatToNewMemberId.get(p.id);
          if (!newMemberId && !clearTableOrders) return p;
          return {
            ...p,
            ...(newMemberId ? { memberId: newMemberId } : {}),
            ...(clearTableOrders
              ? {
                  checks: [false, false, false, false] as [boolean, boolean, boolean, boolean],
                  menuOrders: undefined,
                }
              : {}),
          };
        })
      );
    }
    if (clearTableOrders) {
      setReportedOrdersSnapshot(null);
    }
  };

  const handleCreateScenario = () => {
    setEditingScenario(null);
    setScreen('editor');
  };

  const handleEditScenario = (scenario: Scenario) => {
    setEditingScenario(scenario);
    setScreen('editor');
  };

  const handleSaveScenario = (saved: Scenario) => {
    setScenarios((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      if (exists) {
        return prev.map((s) => (s.id === saved.id ? saved : s));
      }
      return [saved, ...prev];
    });
    setEditingScenario(null);
    setScreen('scenarios');
  };

  const handleImportScenario = (imported: Scenario) => {
    setScenarios((prev) => [imported, ...prev]);
    if (screen === 'editor') {
      setEditingScenario(null);
      setScreen('scenarios');
    }
  };

  const handleRestoreLibrary = () => {
    setScenarios((prev) => mergeDefaultLibrary(prev));
  };

  const handleDeleteScenario = (scenarioId: string) => {
    setScenarios((prev) => prev.filter((s) => s.id !== scenarioId));
    setEditingScenario(null);
    setScreen('scenarios');
  };

  const handleDuplicateScenario = (scenario: Scenario) => {
    const deepCloneTier = (tier: Scenario['tiers']['basic']) => ({
      ...tier,
      roles: tier.roles.map((r) => ({ ...r })),
    });
    const duplicated: Scenario = {
      ...scenario,
      id: generateLocalId('scen'),
      name: `${scenario.name} (کپی)`,
      isBuiltIn: false,
      updatedAt: Date.now(),
      tiers: {
        basic: deepCloneTier(scenario.tiers.basic),
        advanced: deepCloneTier(scenario.tiers.advanced),
        expert: deepCloneTier(scenario.tiers.expert),
      },
      rules: {
        overview: scenario.rules.overview,
        winConditions: [...scenario.rules.winConditions],
        nightOrder: [...scenario.rules.nightOrder],
        keyMechanics: [...scenario.rules.keyMechanics],
        dayAndVoting: [...scenario.rules.dayAndVoting],
      },
    };
    setScenarios((prev) => {
      const idx = prev.findIndex((s) => s.id === scenario.id);
      if (idx === -1) return [duplicated, ...prev];
      const next = [...prev];
      next.splice(idx + 1, 0, duplicated);
      return next;
    });
  };

  const moveScenarioToTop = (scenarioId: string) => {
    setScenarios((prev) => {
      const target = prev.find((s) => s.id === scenarioId);
      if (!target || prev[0]?.id === scenarioId) return prev;
      return [target, ...prev.filter((s) => s.id !== scenarioId)];
    });
  };

  const handleReorderScenarios = (nextScenarios: Scenario[]) => {
    setScenarios(nextScenarios);
  };

  const handleSaveRoleFromBank = (
    originalMeta: {
      primaryName: string;
      knownNames: string[];
      originalDescription: string;
    } | null,
    updated: RoleDefinition,
    syncAcrossScenarios: boolean,
    bankItemId?: string
  ) => {
    const now = Date.now();
    const updatedPrimary = updated.name.trim();
    const cleanedVariants = sanitizeScenarioVariants(updated.scenarioVariants);
    const cleanedAlts = sanitizeAlternateNames(
      [
        ...(updated.alternateNames ?? []),
        ...cleanedVariants
          .map((v) => v.aliasName)
          .filter((n): n is string => Boolean(n)),
      ],
      updatedPrimary
    );
    const matchNameSet = new Set(
      [
        ...(originalMeta?.knownNames ?? []),
        originalMeta?.primaryName ?? '',
        updatedPrimary,
        ...cleanedAlts,
      ]
        .map((n) => n.trim())
        .filter(Boolean)
    );

    setCustomBankRoles((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          (bankItemId && item.id === bankItemId) ||
          item.name.trim() === (originalMeta?.primaryName ?? updatedPrimary) ||
          item.name.trim() === updatedPrimary
      );
      const cleanedCounterpart = updated.counterpartRole?.trim() || undefined;
      const nextItem: RoleBankItem = {
        id:
          existingIndex !== -1
            ? prev[existingIndex].id
            : bankItemId && !bankItemId.startsWith('default-profile-')
              ? bankItemId
              : generateLocalId('bank-role'),
        name: updatedPrimary,
        description: updated.description,
        roleplayTip: updated.roleplayTip,
        ...(cleanedCounterpart ? { counterpartRole: cleanedCounterpart } : {}),
        ...(cleanedAlts.length > 0 ? { alternateNames: cleanedAlts } : {}),
        ...(cleanedVariants.length > 0 ? { scenarioVariants: cleanedVariants } : {}),
        color: updated.color,
        icon: updated.icon,
        team: updated.team,
        inquiryOverride: updated.inquiryOverride,
        updatedAt: now,
      };
      if (existingIndex !== -1) {
        return prev.map((item, idx) => (idx === existingIndex ? nextItem : item));
      }
      return [nextItem, ...prev];
    });

    if (syncAcrossScenarios && originalMeta) {
      const originalPrimary = originalMeta.primaryName.trim();
      const originalDescNorm = originalMeta.originalDescription.trim();
      const cleanedCounterpart = updated.counterpartRole?.trim() || undefined;

      setScenarios((prev) =>
        prev.map((scenario) => {
          let scenarioChanged = false;
          const matchedVariant = cleanedVariants.find((v) =>
            variantMatchesScenario(v, scenario.id, scenario.name)
          );

          const updateTier = (tier: Scenario['tiers']['basic']) => {
            let tierChanged = false;
            const nextRoles = tier.roles.map((r) => {
              const rName = r.name.trim();
              if (!matchNameSet.has(rName)) return r;

              tierChanged = true;
              scenarioChanged = true;

              const nextRoleName =
                matchedVariant?.aliasName?.trim() ||
                (rName === originalPrimary ? updatedPrimary : rName);
              const nextAlts = sanitizeAlternateNames(
                [updatedPrimary, ...cleanedAlts],
                nextRoleName
              );
              const shouldSyncBaseDesc =
                !r.description.trim() || r.description.trim() === originalDescNorm;
              const nextSpecialAbility =
                matchedVariant?.specialAbility?.trim() || r.specialAbility;

              return {
                ...r,
                name: nextRoleName,
                description: shouldSyncBaseDesc ? updated.description : r.description,
                roleplayTip: updated.roleplayTip,
                ...(cleanedCounterpart
                  ? { counterpartRole: cleanedCounterpart }
                  : { counterpartRole: undefined }),
                ...(nextAlts.length > 0
                  ? { alternateNames: nextAlts }
                  : { alternateNames: undefined }),
                ...(nextSpecialAbility
                  ? { specialAbility: nextSpecialAbility }
                  : { specialAbility: undefined }),
                color: updated.color,
                icon: updated.icon,
                team: updated.team,
                inquiryOverride: updated.inquiryOverride,
              };
            });
            return tierChanged ? { ...tier, roles: nextRoles } : tier;
          };

          const basic = updateTier(scenario.tiers.basic);
          const advanced = updateTier(scenario.tiers.advanced);
          const expert = updateTier(scenario.tiers.expert);

          if (!scenarioChanged) return scenario;
          return {
            ...scenario,
            updatedAt: now,
            tiers: { basic, advanced, expert },
          };
        })
      );
    }
  };

  const handleDeleteBankRole = (bankItemId: string) => {
    setCustomBankRoles((prev) => prev.filter((item) => item.id !== bankItemId));
  };

  const handleAddRoleToScenario = (
    role: RoleDefinition,
    scenarioId: string,
    tierKey: ScenarioTierKey
  ) => {
    const now = Date.now();
    const cleanedCounterpart = role.counterpartRole?.trim() || undefined;
    const cleanedAlts = sanitizeAlternateNames(role.alternateNames, role.name);
    const cleanedSpecial = role.specialAbility?.trim() || undefined;
    setScenarios((prev) =>
      prev.map((scenario) => {
        if (scenario.id !== scenarioId) return scenario;
        const targetTier = scenario.tiers[tierKey];
        const existingIndex = targetTier.roles.findIndex(
          (r) => r.name.trim() === role.name.trim()
        );
        const nextRoles =
          existingIndex !== -1
            ? targetTier.roles.map((r, idx) =>
                idx === existingIndex
                  ? {
                      ...r,
                      count: Math.max(1, r.count + 1),
                      description: role.description,
                      roleplayTip: role.roleplayTip,
                      ...(cleanedCounterpart
                        ? { counterpartRole: cleanedCounterpart }
                        : {}),
                      ...(cleanedAlts.length > 0
                        ? { alternateNames: cleanedAlts }
                        : {}),
                      ...(cleanedSpecial
                        ? { specialAbility: cleanedSpecial }
                        : {}),
                      color: role.color,
                      icon: role.icon,
                      team: role.team,
                      inquiryOverride: role.inquiryOverride,
                    }
                  : r
              )
            : [
                ...targetTier.roles,
                {
                  ...role,
                  id: generateLocalId('role'),
                  ...(cleanedCounterpart
                    ? { counterpartRole: cleanedCounterpart }
                    : { counterpartRole: undefined }),
                  ...(cleanedAlts.length > 0
                    ? { alternateNames: cleanedAlts }
                    : { alternateNames: undefined }),
                  ...(cleanedSpecial
                    ? { specialAbility: cleanedSpecial }
                    : { specialAbility: undefined }),
                  scenarioVariants: undefined,
                  count: 1,
                },
              ];
        return {
          ...scenario,
          updatedAt: now,
          tiers: {
            ...scenario.tiers,
            [tierKey]: {
              ...targetTier,
              roles: nextRoles,
            },
          },
        };
      })
    );
  };

  const handleStartGameSetup = (scenario: Scenario) => {
    setSetupScenarioId(scenario.id);
    setScreen('setup');
  };

  const handlePrepareDistribution = (
    scenario: Scenario,
    tierKey: ScenarioTierKey,
    tierLabel: string,
    playerCount: number,
    rolesToDeal: RoleDefinition[],
    playerNames: string[],
    chosenRevealMode: RevealMode
  ) => {
    const deck = buildShuffledDeck(rolesToDeal, playerNames);
    saveModeratorMatchState(null);
    moveScenarioToTop(scenario.id);

    const playedSeats = homeLobbyPlayers.slice(0, playerCount);
    const playedMemberIds = new Set(
      playedSeats
        .filter((p) => !p.isSeatPlaceholder && p.memberId)
        .map((p) => p.memberId as string)
    );
    const unlinkedPlayedNamesSet = new Set(
      playedSeats
        .filter((p) => !p.isSeatPlaceholder && !p.memberId)
        .map((p) => p.name.trim())
        .filter(Boolean)
    );
    setCafeMembers((prev) => {
      const matched: CafeMember[] = [];
      const others: CafeMember[] = [];
      for (const m of prev) {
        if (playedMemberIds.has(m.id) || unlinkedPlayedNamesSet.has(m.name.trim())) {
          matched.push(m);
        } else {
          others.push(m);
        }
      }
      return matched.length > 0 ? [...matched, ...others] : prev;
    });

    const cafeMemberById = new Map(cafeMembers.map((m) => [m.id, m]));
    const playerMemberIds = Array.from({ length: playerCount }, (_, idx) => {
      const seat = homeLobbyPlayers[idx];
      return seat && !seat.isSeatPlaceholder && seat.memberId ? seat.memberId : undefined;
    });
    const playerPhones = Array.from({ length: playerCount }, (_, idx) => {
      const seat = homeLobbyPlayers[idx];
      if (!seat || seat.isSeatPlaceholder) return '';
      if (seat.memberId) {
        const linked = cafeMemberById.get(seat.memberId);
        if (linked) {
          const primary = getMemberPrimaryPhone(linked);
          if (primary) return primary;
        }
      }
      if (seat.phone?.trim()) {
        return parsePhoneListInput(seat.phone)[0] ?? seat.phone.trim();
      }
      const sameNameMatches = cafeMembers.filter(
        (m) => m.name.trim() === seat.name.trim()
      );
      if (sameNameMatches.length === 1) {
        return getMemberPrimaryPhone(sameNameMatches[0]);
      }
      return '';
    });

    setActiveSession({
      id: generateLocalId('session'),
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      tierKey,
      tierLabel,
      playerCount,
      playerNames,
      playerMemberIds,
      playerPhones,
      revealMode: chosenRevealMode,
      rolesUsed: rolesToDeal,
      rules: scenario.rules,
      deck,
      revealedCount: 0,
      distributionStarted: false,
      distributionCompleted: false,
      createdAt: Date.now(),
    });
    setScreen('ready');
  };

  const handleSaveDistributionPlayerPhone = (
    seatIndex: number,
    cleanPlayerName: string,
    phoneInput: string
  ) => {
    const cleanName = cleanPlayerName.trim();
    if (!cleanName || /^صندلی\s+[۰-۹0-9]+$/.test(cleanName)) return;
    const syncedIncoming = syncMemberPhoneFields(parsePhoneListInput(phoneInput));
    if (!memberHasPhone(syncedIncoming)) return;

    const seat = homeLobbyPlayers[seatIndex];
    const candidateId =
      activeSession?.playerMemberIds?.[seatIndex] ??
      (seat && !seat.isSeatPlaceholder ? seat.memberId : undefined);
    const existingById = candidateId
      ? cafeMembers.find((m) => m.id === candidateId)
      : undefined;
    const sameNameNoPhoneMatches = !existingById
      ? cafeMembers.filter(
          (m) => m.name.trim() === cleanName && getMemberPhones(m).length === 0
        )
      : [];
    const targetMember =
      existingById ??
      (sameNameNoPhoneMatches.length === 1 ? sameNameNoPhoneMatches[0] : undefined);

    let resolvedMemberId: string;
    if (targetMember) {
      resolvedMemberId = targetMember.id;
      const mergedPhones = syncMemberPhoneFields([
        ...getMemberPhones(targetMember),
        ...getMemberPhones(syncedIncoming),
      ]);
      setCafeMembers((prev) =>
        prev.map((m) =>
          m.id === targetMember.id
            ? {
                ...m,
                phone: mergedPhones.phone,
                phones: mergedPhones.phones,
              }
            : m
        )
      );
    } else {
      const created = createCafeMember(
        cleanName,
        syncedIncoming.phone,
        undefined,
        cafeMembers.length,
        undefined,
        undefined,
        undefined,
        syncedIncoming.phones
      );
      resolvedMemberId = created.id;
      setCafeMembers((prev) => [created, ...prev]);
    }

    if (seat && !seat.isSeatPlaceholder) {
      setHomeLobbyPlayers((prev) =>
        prev.map((p, idx) =>
          idx === seatIndex
            ? {
                ...p,
                memberId: resolvedMemberId,
                phone: syncedIncoming.phone || p.phone,
              }
            : p
        )
      );
    }

    setActiveSession((prev) => {
      if (!prev) return prev;
      const nextMemberIds = Array.from(
        { length: prev.playerCount },
        (_, idx) => prev.playerMemberIds?.[idx]
      );
      nextMemberIds[seatIndex] = resolvedMemberId;
      const nextPhones = Array.from(
        { length: prev.playerCount },
        (_, idx) => prev.playerPhones?.[idx] ?? ''
      );
      nextPhones[seatIndex] = syncedIncoming.phone;
      return {
        ...prev,
        playerMemberIds: nextMemberIds,
        playerPhones: nextPhones,
      };
    });
  };

  const handleReshuffleSession = () => {
    if (!activeSession) return;
    setActiveSession({
      ...activeSession,
      id: generateLocalId('session'),
      deck: buildShuffledDeck(activeSession.rolesUsed, activeSession.playerNames),
      revealedCount: 0,
      distributionStarted: false,
      distributionCompleted: false,
    });
  };

  const handleReplaySameSetup = () => {
    if (!activeSession) {
      setScreen('home');
      return;
    }
    saveModeratorMatchState(null);
    moveScenarioToTop(activeSession.scenarioId);
    setActiveSession({
      ...activeSession,
      id: generateLocalId('session'),
      deck: buildShuffledDeck(activeSession.rolesUsed, activeSession.playerNames),
      revealedCount: 0,
      distributionStarted: false,
      distributionCompleted: false,
      createdAt: Date.now(),
    });
    setScreen('ready');
  };

  const handleDiscardSession = () => {
    setActiveSession(null);
    setUsedLastMoveCardIds([]);
    saveModeratorMatchState(null);
  };

  const handleRestoreFullBackup = (data: FullCafeBackupData) => {
    setScenarios(data.scenarios);
    setCustomBankRoles(data.customBankRoles);
    setCafeMembers(data.cafeMembers);
    setCafeOrderColumns(data.cafeOrderColumns);
    if (data.cafeMenu) {
      setCafeMenu(data.cafeMenu);
    }
    setHomeLobbyPlayers(normalizeSeatPlaceholders(data.homeLobbyPlayers));
    setPreferences(data.preferences);
    if (data.lastMoveCards) {
      setLastMoveCards(data.lastMoveCards);
    }
    setUsedLastMoveCardIds([]);
    if (data.rosters) {
      setSavedRosters(data.rosters);
    }
    setActiveSession(null);
    saveModeratorMatchState(null);
  };

  const openSessionRules = () => {
    if (!activeSession) return;
    const found = scenarios.find((s) => s.id === activeSession.scenarioId);
    if (found) {
      setRulesModalTarget({ scenario: found, tierKey: activeSession.tierKey });
    }
  };

  const selectedSetupScenario =
    scenarios.find((s) => s.id === setupScenarioId) ?? scenarios[0];

  return (
    <>
      {screen !== 'reveal' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none bg-[#F4F5F7] dark:bg-[#0A0908] transition-colors"
        />
      )}

      <Suspense fallback={<MobileRouteFallback />}>
      {screen === 'editor' ? (
        <ScenarioEditorScreen
          initialScenario={editingScenario}
          hapticEnabled={preferences.hapticFeedbackEnabled}
          isDark={preferences.themeMode !== 'light'}
          onSave={handleSaveScenario}
          onCancel={() => {
            setEditingScenario(null);
            setScreen('scenarios');
          }}
          onShareScenario={(scenario) => setShareModalTarget(scenario)}
          onDuplicateScenario={handleDuplicateScenario}
          onDeleteScenario={handleDeleteScenario}
          onOpenImport={() => setShowImportModal(true)}
        />
      ) : screen === 'scenarios' ? (
        <ScenariosScreen
          scenarios={scenarios}
          hapticEnabled={preferences.hapticFeedbackEnabled}
          onBackHome={() => setScreen('home')}
          onCreateScenario={handleCreateScenario}
          onEditScenario={handleEditScenario}
          onStartGame={handleStartGameSetup}
          onOpenRules={(scenario) => setRulesModalTarget({ scenario, tierKey: 'basic' })}
          onRestoreLibrary={handleRestoreLibrary}
          onReorderScenarios={handleReorderScenarios}
          onOpenTools={() => {
            setToolsWithSession(Boolean(activeSession));
            setToolsReturnScreen('scenarios');
            setScreen('tools');
          }}
          onOpenCustomization={() => {
            setCustomizationInitialTab(undefined);
            setShowCustomizationModal(true);
          }}
          onOpenRoleBank={() => setScreen('role-bank')}
        />
      ) : screen === 'role-bank' ? (
        <RoleBankScreen
          scenarios={scenarios}
          customBankRoles={customBankRoles}
          isDark={preferences.themeMode !== 'light'}
          hapticEnabled={preferences.hapticFeedbackEnabled}
          onBack={() => setScreen('scenarios')}
          onSaveRole={handleSaveRoleFromBank}
          onDeleteBankRole={handleDeleteBankRole}
          onAddRoleToScenario={handleAddRoleToScenario}
        />
      ) : screen === 'setup' && selectedSetupScenario ? (
        <GameSetupScreen
          scenario={selectedSetupScenario}
          customBankRoles={customBankRoles}
          preferences={preferences}
          readySeatNames={homeLobbyPlayers.map((p) =>
            !p.isSeatPlaceholder && p.name.trim() ? p.name.trim() : null
          )}
          onOpenCustomization={() => setShowCustomizationModal(true)}
          onBack={() => setScreen('scenarios')}
          onOpenRules={(scenario, tierKey) => setRulesModalTarget({ scenario, tierKey })}
          onStartDistribution={handlePrepareDistribution}
        />
      ) : screen === 'ready' && activeSession ? (
        (() => {
          const memberById = new Map(cafeMembers.map((m) => [m.id, m]));
          const playerPhoneOptions = Array.from(
            { length: activeSession.playerCount },
            (_, idx) => {
              const collected: string[] = [];
              const sessionMemberId = activeSession.playerMemberIds?.[idx];
              const seat = homeLobbyPlayers[idx];
              const resolvedMemberId =
                sessionMemberId ??
                (seat && !seat.isSeatPlaceholder ? seat.memberId : undefined);

              if (resolvedMemberId) {
                const member = memberById.get(resolvedMemberId);
                if (member) {
                  collected.push(...getMemberPhones(member));
                }
              }

              const sessionPhone = activeSession.playerPhones?.[idx]?.trim();
              if (sessionPhone) {
                collected.push(...parsePhoneListInput(sessionPhone));
              }

              if (seat && !seat.isSeatPlaceholder && seat.phone?.trim()) {
                collected.push(...parsePhoneListInput(seat.phone));
              }

              if (collected.length === 0) {
                const sessionRawName = activeSession.playerNames?.[idx] ?? '';
                const cleanSessionName = sessionRawName
                  .replace(/^صندلی\s+[۰-۹0-9]+\s*·\s*/, '')
                  .trim();
                if (
                  cleanSessionName &&
                  !/^صندلی\s+[۰-۹0-9]+$/.test(cleanSessionName)
                ) {
                  const nameMatches = cafeMembers.filter(
                    (m) => m.name.trim() === cleanSessionName
                  );
                  if (nameMatches.length === 1) {
                    collected.push(...getMemberPhones(nameMatches[0]));
                  }
                }
              }

              return getMemberPhones({ phones: collected });
            }
          );

          const playerIsNamed = Array.from(
            { length: activeSession.playerCount },
            (_, idx) => {
              const seat = homeLobbyPlayers[idx];
              if (seat && !seat.isSeatPlaceholder && seat.name.trim()) {
                return true;
              }
              const rawSessionName = (activeSession.playerNames?.[idx] ?? '')
                .replace(/^صندلی\s+[۰-۹0-9]+\s*·\s*/, '')
                .trim();
              return (
                Boolean(rawSessionName) &&
                !/^صندلی\s+[۰-۹0-9]+$/.test(rawSessionName)
              );
            }
          );

          return (
            <ModeratorReadyScreen
              scenarioId={activeSession.scenarioId}
              scenarioName={activeSession.scenarioName}
              tierLabel={activeSession.tierLabel}
              playerCount={activeSession.playerCount}
              deck={activeSession.deck}
              customBankRoles={customBankRoles}
              playerPhones={playerPhoneOptions.map((opts) => opts[0] ?? '')}
              playerPhoneOptions={playerPhoneOptions}
              playerIsNamed={playerIsNamed}
              onSavePlayerPhone={handleSaveDistributionPlayerPhone}
              distributionMethod={preferences.cardDistributionMethod ?? 'sms'}
              onDistributionMethodChange={(method) =>
                setPreferences((prev) => ({ ...prev, cardDistributionMethod: method }))
              }
              visualTheme={preferences.cardVisualTheme}
              isDark={preferences.themeMode !== 'light'}
              hapticEnabled={preferences.hapticFeedbackEnabled}
          onStartReveal={() => {
            setActiveSession((prev) =>
              prev
                ? { ...prev, distributionStarted: true, dealMode: 'sequential' }
                : prev
            );
            setScreen('reveal');
          }}
          onStartFreePick={() => {
            setActiveSession((prev) =>
              prev
                ? { ...prev, distributionStarted: true, dealMode: 'free-pick' }
                : prev
            );
            setScreen('free-pick');
          }}
          onCompleteSmsDistribution={() => {
            moveScenarioToTop(activeSession.scenarioId);
            setActiveSession((prev) =>
              prev
                ? {
                    ...prev,
                    distributionStarted: true,
                    distributionCompleted: true,
                    revealedCount: prev.deck.length,
                  }
                : prev
            );
            setScreen('complete');
          }}
          onReshuffle={handleReshuffleSession}
              onOpenRules={openSessionRules}
              onBackToSetup={() => setScreen('setup')}
            />
          );
        })()
      ) : screen === 'reveal' && activeSession ? (
        <RoleRevealScreen
          deck={activeSession.deck}
          scenarioId={activeSession.scenarioId}
          scenarioName={activeSession.scenarioName}
          roleCardBackImage={
            scenarios.find((s) => s.id === activeSession.scenarioId)?.roleCardBackImage
          }
          tierLabel={activeSession.tierLabel}
          customBankRoles={customBankRoles}
          visualTheme={preferences.cardVisualTheme}
          revealMode={activeSession.revealMode}
          preferences={preferences}
          initialIndex={activeSession.revealedCount ?? 0}
          onProgressChange={(nextIndex) => {
            setActiveSession((prev) =>
              prev
                ? {
                    ...prev,
                    distributionStarted: true,
                    revealedCount: nextIndex,
                  }
                : prev
            );
          }}
          onComplete={() => {
            moveScenarioToTop(activeSession.scenarioId);
            setActiveSession((prev) =>
              prev
                ? {
                    ...prev,
                    distributionStarted: true,
                    distributionCompleted: true,
                    revealedCount: prev.deck.length,
                  }
                : prev
            );
            setScreen('complete');
          }}
          onAbortGame={() => setScreen('home')}
        />
      ) : screen === 'free-pick' && activeSession ? (
        <RoleFreePickScreen
          deck={activeSession.deck}
          playerNames={activeSession.playerNames}
          scenarioId={activeSession.scenarioId}
          scenarioName={activeSession.scenarioName}
          roleCardBackImage={
            scenarios.find((s) => s.id === activeSession.scenarioId)?.roleCardBackImage
          }
          tierLabel={activeSession.tierLabel}
          customBankRoles={customBankRoles}
          visualTheme={preferences.cardVisualTheme}
          revealMode={activeSession.revealMode}
          preferences={preferences}
          onComplete={(finalDeck) => {
            moveScenarioToTop(activeSession.scenarioId);
            setActiveSession((prev) =>
              prev
                ? {
                    ...prev,
                    deck: finalDeck,
                    distributionStarted: true,
                    distributionCompleted: true,
                    revealedCount: finalDeck.length,
                    dealMode: 'free-pick',
                  }
                : prev
            );
            setScreen('complete');
          }}
          onAbortGame={() => setScreen('home')}
        />
      ) : screen === 'complete' && activeSession ? (
        <DistributionCompleteScreen
          session={activeSession}
          visualTheme={preferences.cardVisualTheme}
          hapticEnabled={preferences.hapticFeedbackEnabled}
          isDark={preferences.themeMode !== 'light'}
          onGoHome={() => {
            setScreen('home');
          }}
          onReplaySameSetup={handleReplaySameSetup}
          onOpenRules={openSessionRules}
          onOpenTools={() => {
            setToolsWithSession(true);
            setToolsReturnScreen('complete');
            setScreen('tools');
          }}
        />
      ) : screen === 'tools' ? (
        <ModeratorToolsScreen
          session={toolsWithSession ? activeSession : null}
          preferences={preferences}
          lastMoveCards={lastMoveCards}
          usedLastMoveCardIds={usedLastMoveCardIds}
          onDrawLastMoveCard={(cardId) =>
            setUsedLastMoveCardIds((prev) =>
              prev.includes(cardId) ? prev : [...prev, cardId]
            )
          }
          onUndoUsedLastMoveCard={(cardId) =>
            setUsedLastMoveCardIds((prev) => prev.filter((id) => id !== cardId))
          }
          onResetLastMoveDeck={() => setUsedLastMoveCardIds([])}
          onUpdatePreferences={setPreferences}
          onOpenCustomization={() => {
            setCustomizationInitialTab('game');
            setShowCustomizationModal(true);
          }}
          onBack={() => setScreen(toolsReturnScreen)}
          onOpenRules={toolsWithSession && activeSession ? openSessionRules : undefined}
          onOpenGuide={() => {
            setGuideInitialStep(2);
            setShowGuideModal(true);
          }}
        />
      ) : screen === 'cafe-members' ? (
        <CafeMembersScreen
          members={cafeMembers}
          lobbyPlayers={homeLobbyPlayers}
          savedRosters={savedRosters}
          hapticEnabled={preferences.hapticFeedbackEnabled}
          memberContactMethod={preferences.memberContactMethod}
          membersViewMode={preferences.membersViewMode}
          onMembersViewModeChange={(mode) =>
            setPreferences((prev) => ({ ...prev, membersViewMode: mode }))
          }
          onAddMemberTransaction={handleAddMemberAccountTransaction}
          onAddMember={handleAddCafeMember}
          onImportMembers={handleImportCafeMembers}
          onUpdateMember={handleUpdateCafeMember}
          onDeleteMember={handleDeleteCafeMember}
          onMergeMembers={handleMergeCafeMembers}
          onToggleLobbyMember={handleToggleLobbyMember}
          onToggleMembersBatch={handleToggleMembersBatch}
          onAddAllToLobby={handleAddAllCafeMembersToLobby}
          onClearLobby={() => setHomeLobbyPlayers(createDefaultLobbySeats(DEFAULT_SEAT_COUNT))}
          onSaveRoster={handleSaveRoster}
          onApplyRoster={handleApplyRoster}
          onDeleteRoster={handleDeleteRoster}
          onBack={() => setScreen('home')}
          onStartScenarioSetup={() => setScreen('scenarios')}
        />
      ) : (
        <HomeScreen
          activeSession={activeSession}
          lobbyPlayers={homeLobbyPlayers}
          cafeMembers={cafeMembers}
          orderColumns={cafeOrderColumns}
          cafeMenu={cafeMenu}
          baristaPhone={preferences.baristaPhone}
          baristaMessageMethod={preferences.baristaMessageMethod}
          gameEntryUnitFee={preferences.gameEntryUnitFee}
          gameEntryFee10={preferences.gameEntryFee10}
          gameEntryFee12={preferences.gameEntryFee12}
          gameEntryFee15={preferences.gameEntryFee15}
          cafeBankEnabled={preferences.cafeBankEnabled}
          cafeBankDisabledForWomen={preferences.cafeBankDisabledForWomen}
          cafeBankAmount={preferences.cafeBankAmount}
          cashierSettleImmediately={preferences.cashierSettleImmediately}
          reportedOrdersSnapshot={reportedOrdersSnapshot}
          hapticEnabled={preferences.hapticFeedbackEnabled}
          onUpdateBaristaConfig={(next) =>
            setPreferences((prev) => ({ ...prev, ...next }))
          }
          onUpdateCashierConfig={(next) =>
            setPreferences((prev) => ({ ...prev, ...next }))
          }
          onApplyCashierCharges={handleApplyCashierCharges}
          onCommitBaristaOrderReport={handleCommitBaristaOrderReport}
          onUpdatePlayerMenuOrders={handleUpdatePlayerMenuOrders}
          onOpenScenarios={() => setScreen('scenarios')}
          onOpenTools={() => {
            setToolsWithSession(Boolean(activeSession));
            setToolsReturnScreen('home');
            setScreen('tools');
          }}
          onOpenCafeMembers={() => setScreen('cafe-members')}
          onResumeActiveTools={() => {
            if (activeSession && activeSession.distributionCompleted === false) {
              if (activeSession.distributionStarted || (activeSession.revealedCount ?? 0) > 0) {
                setScreen(activeSession.dealMode === 'free-pick' ? 'free-pick' : 'reveal');
              } else {
                setScreen('ready');
              }
              return;
            }
            setToolsWithSession(true);
            setToolsReturnScreen('home');
            setScreen('tools');
          }}
          onDiscardActiveSession={handleDiscardSession}
          onOpenGuide={() => {
            setGuideInitialStep(0);
            setShowGuideModal(true);
          }}
          onOpenCustomization={() => setShowCustomizationModal(true)}
          onAddExtraSeat={handleAddExtraSeat}
          onAssignSeatMember={handleAssignSeatMember}
          onAssignSeatCustom={handleAssignSeatCustom}
          onClearOrRemoveSeat={(seatId) => {
            setHomeLobbyPlayers((prev) => clearOrRemoveSeatInList(prev, (p) => p.id === seatId));
            setReportedOrdersSnapshot((prev) => {
              if (!prev || !(seatId in prev)) return prev;
              const next = { ...prev };
              delete next[seatId];
              return next;
            });
          }}
          onToggleLobbyPlayerCheck={handleToggleLobbyPlayerCheck}
          onResetAllChecks={handleResetAllLobbyChecks}
          onReorderLobbyPlayers={handleReorderLobbyPlayers}
        />
      )}
      </Suspense>

      {rulesModalTarget && (
        <ScenarioRulesModal
          scenario={rulesModalTarget.scenario}
          customBankRoles={customBankRoles}
          initialTierKey={rulesModalTarget.tierKey}
          isDark={preferences.themeMode !== 'light'}
          onClose={() => setRulesModalTarget(null)}
        />
      )}

      {shareModalTarget && (
        <ShareScenarioModal
          scenario={shareModalTarget}
          onClose={() => setShareModalTarget(null)}
        />
      )}

      {showImportModal && (
        <ImportScenarioModal
          onImport={handleImportScenario}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {permissionDeniedInfo && (
        <PermissionDeniedModal
          info={permissionDeniedInfo}
          onClose={() => setPermissionDeniedInfo(null)}
          onOpenSettings={() => {
            try {
              const bridge = (window as any).GodClubAndroid;
              if (bridge && typeof bridge.openAppSettings === 'function') {
                bridge.openAppSettings();
                return;
              }
            } catch { /* */ }
            try {
              void NativeServices.openAppSettings?.();
            } catch { /* */ }
          }}
        />
      )}

      {showCustomizationModal && (
        <CustomizationModal
          initialTab={customizationInitialTab}
          preferences={preferences}
          orderColumns={cafeOrderColumns}
          cafeMenu={cafeMenu}
          lastMoveCards={lastMoveCards}
          scenarios={scenarios}
          customBankRoles={customBankRoles}
          cafeMembers={cafeMembers}
          homeLobbyPlayers={homeLobbyPlayers}
          savedRostersCount={savedRosters.length}
          onUpdatePreferences={setPreferences}
          onUpdateOrderColumns={setCafeOrderColumns}
          onUpdateCafeMenu={setCafeMenu}
          onUpdateLastMoveCards={setLastMoveCards}
          onImportCafeMembers={handleImportCafeMembers}
          onRestoreFullBackup={handleRestoreFullBackup}
          onClose={() => {
            setShowCustomizationModal(false);
            setCustomizationInitialTab(undefined);
          }}
        />
      )}

      {showGuideModal && (
        <InAppGuideModal
          initialStep={guideInitialStep}
          onDismissBanner={() => {
            saveGuideDismissed(true);
          }}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </>
  );
}
