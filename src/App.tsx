/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { HomeBackdropArt } from './components/HomeBackdropArt';
import { CustomizationModal } from './components/modals/CustomizationModal';
import { ImportScenarioModal } from './components/modals/ImportScenarioModal';
import { InAppGuideModal } from './components/modals/InAppGuideModal';
import { ScenarioRulesModal } from './components/modals/ScenarioRulesModal';
import { ShareScenarioModal } from './components/modals/ShareScenarioModal';
import { CafeAboutScreen } from './components/screens/CafeAboutScreen';
import { CafeMembersScreen, createCafeMember } from './components/screens/CafeMembersScreen';
import { DistributionCompleteScreen } from './components/screens/DistributionCompleteScreen';
import { GameSetupScreen } from './components/screens/GameSetupScreen';
import { HomeScreen } from './components/screens/HomeScreen';
import { ModeratorReadyScreen } from './components/screens/ModeratorReadyScreen';
import { ModeratorToolsScreen } from './components/screens/ModeratorToolsScreen';
import { RoleBankScreen } from './components/screens/RoleBankScreen';
import { RoleRevealScreen } from './components/screens/RoleRevealScreen';
import { ScenarioEditorScreen } from './components/screens/ScenarioEditorScreen';
import { ScenariosScreen } from './components/screens/ScenariosScreen';
import {
  ActiveGameSession,
  AppPreferences,
  AppScreen,
  CafeMember,
  CafeOrderColumn,
  HomeLobbyPlayer,
  MemberGender,
  RevealMode,
  RoleBankItem,
  RoleDefinition,
  SavedRoster,
  Scenario,
  ScenarioTierKey,
} from './types/game';
import { mergeCafeMembers } from './utils/cafeMembersBackup';
import { FullCafeBackupData } from './utils/fullCafeBackup';
import { buildShuffledDeck, generateLocalId, toPersianDigits } from './utils/persian';
import {
  clampUiScale,
  createDefaultLobbySeats,
  createDefaultSeat,
  DEFAULT_SEAT_COUNT,
  loadActiveSession,
  loadAppPreferences,
  loadCafeMembers,
  loadCafeOrderColumns,
  loadCustomRoleBank,
  loadHomeLobbyPlayers,
  loadRosters,
  loadScenarios,
  mergeDefaultLibrary,
  saveActiveSession,
  saveAppPreferences,
  saveCafeMembers,
  saveCafeOrderColumns,
  saveCustomRoleBank,
  saveGuideDismissed,
  saveHomeLobbyPlayers,
  saveLastMoveCards,
  saveModeratorMatchState,
  saveRosters,
  saveScenarios,
} from './utils/storage';

export default function App() {
  const [scenarios, setScenarios] = useState<Scenario[]>(() => loadScenarios());
  const [customBankRoles, setCustomBankRoles] = useState<RoleBankItem[]>(() => loadCustomRoleBank());
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadAppPreferences());
  const [screen, setScreen] = useState<AppScreen>('home');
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
  const [homeLobbyPlayers, setHomeLobbyPlayers] = useState<HomeLobbyPlayer[]>(() =>
    loadHomeLobbyPlayers()
  );
  const [savedRosters, setSavedRosters] = useState<SavedRoster[]>(() => loadRosters());

  // Modals state
  const [rulesModalTarget, setRulesModalTarget] = useState<{
    scenario: Scenario;
    tierKey?: ScenarioTierKey;
  } | null>(null);
  const [shareModalTarget, setShareModalTarget] = useState<Scenario | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showCustomizationModal, setShowCustomizationModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [guideInitialStep, setGuideInitialStep] = useState(0);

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
    saveCafeOrderColumns(cafeOrderColumns);
  }, [cafeOrderColumns]);

  useEffect(() => {
    saveHomeLobbyPlayers(homeLobbyPlayers);
  }, [homeLobbyPlayers]);

  useEffect(() => {
    saveRosters(savedRosters);
  }, [savedRosters]);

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
    if (screen !== 'reveal') return;

    window.history.pushState({ revealLock: true }, '');
    const handlePopState = () => {
      window.history.pushState({ revealLock: true }, '');
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [screen]);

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
    rows.map((p, idx) =>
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
    birthDate?: string
  ) => {
    const nextMember = createCafeMember(
      name,
      phone,
      avatarUrl,
      cafeMembers.length,
      notes,
      gender,
      birthDate
    );
    setCafeMembers((prev) => [nextMember, ...prev]);
    if (alsoAddToLobby) {
      setHomeLobbyPlayers((prev) => assignMemberToNextFreeSeat(prev, nextMember));
    }
  };

  const handleUpdateCafeMember = (updated: CafeMember) => {
    setCafeMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    setHomeLobbyPlayers((prev) =>
      prev.map((p) =>
        p.memberId === updated.id ? { ...p, name: updated.name, phone: updated.phone } : p
      )
    );
  };

  const handleDeleteCafeMember = (memberId: string) => {
    setCafeMembers((prev) => prev.filter((m) => m.id !== memberId));
    setHomeLobbyPlayers((prev) =>
      clearOrRemoveSeatInList(prev, (p) => p.memberId === memberId)
    );
  };

  const handleToggleLobbyMember = (member: CafeMember) => {
    setHomeLobbyPlayers((prev) => {
      const exists = prev.some((p) => !p.isSeatPlaceholder && p.memberId === member.id);
      if (exists) {
        return clearOrRemoveSeatInList(prev, (p) => p.memberId === member.id);
      }
      return assignMemberToNextFreeSeat(prev, member);
    });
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

    return matchedMembers.length;
  };

  const handleDeleteRoster = (rosterId: string) => {
    setSavedRosters((prev) => prev.filter((r) => r.id !== rosterId));
  };

  const handleAddExtraSeat = () => {
    setHomeLobbyPlayers((prev) => [...prev, createDefaultSeat(prev.length, true)]);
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
  };

  const handleImportCafeMembers = (
    incoming: CafeMember[],
    mode: 'merge' | 'replace'
  ): { addedCount: number; updatedCount: number; totalCount: number } => {
    if (mode === 'replace') {
      setCafeMembers(incoming);
      const byId = new Map(incoming.map((m) => [m.id, m]));
      setHomeLobbyPlayers((prev) =>
        prev.map((p) => {
          if (!p.memberId) return p;
          const match = byId.get(p.memberId);
          return match ? { ...p, name: match.name, phone: match.phone } : p;
        })
      );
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
    const cleanPhone = phone?.trim() || '';

    if (registerAsMember) {
      const nextMember = createCafeMember(
        cleanName,
        cleanPhone,
        undefined,
        cafeMembers.length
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
              phone: cleanPhone || undefined,
              name: cleanName,
              isSeatPlaceholder: false,
            }
          : p
      )
    );
  };

  const handleToggleLobbyPlayerCheck = (playerId: string, colIndex: 0 | 1 | 2 | 3) => {
    setHomeLobbyPlayers((prev) =>
      prev.map((p) => {
        if (p.id !== playerId) return p;
        const nextChecks: [boolean, boolean, boolean, boolean] = [...p.checks];
        nextChecks[colIndex] = !nextChecks[colIndex];
        return { ...p, checks: nextChecks };
      })
    );
  };

  const handleResetAllLobbyChecks = () => {
    setHomeLobbyPlayers((prev) =>
      prev.map((p) => ({ ...p, checks: [false, false, false, false] }))
    );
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
    originalName: string | null,
    updated: RoleDefinition,
    syncAcrossScenarios: boolean,
    bankItemId?: string
  ) => {
    const now = Date.now();
    const targetNameKey = (originalName ?? updated.name).trim();

    setCustomBankRoles((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          (bankItemId && item.id === bankItemId) ||
          item.name.trim() === targetNameKey ||
          item.name.trim() === updated.name.trim()
      );
      const nextItem: RoleBankItem = {
        id:
          existingIndex !== -1
            ? prev[existingIndex].id
            : bankItemId ?? generateLocalId('bank-role'),
        name: updated.name,
        description: updated.description,
        roleplayTip: updated.roleplayTip,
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

    if (syncAcrossScenarios && originalName) {
      const normalizedOriginal = originalName.trim();
      setScenarios((prev) =>
        prev.map((scenario) => {
          let scenarioChanged = false;
          const updateTier = (tier: Scenario['tiers']['basic']) => {
            let tierChanged = false;
            const nextRoles = tier.roles.map((r) => {
              if (r.name.trim() !== normalizedOriginal) return r;
              tierChanged = true;
              scenarioChanged = true;
              return {
                ...r,
                name: updated.name,
                description: updated.description,
                roleplayTip: updated.roleplayTip,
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

    const playedNamesSet = new Set(
      playerNames
        .map((n) => n.replace(/^صندلی\s+[۰-۹0-9]+\s*·\s*/, '').trim())
        .filter(Boolean)
    );
    const playedMemberIds = new Set(
      homeLobbyPlayers
        .slice(0, playerCount)
        .filter((p) => !p.isSeatPlaceholder && p.memberId && playedNamesSet.has(p.name.trim()))
        .map((p) => p.memberId as string)
    );
    setCafeMembers((prev) => {
      const matched: CafeMember[] = [];
      const others: CafeMember[] = [];
      for (const m of prev) {
        if (playedMemberIds.has(m.id) || playedNamesSet.has(m.name.trim())) {
          matched.push(m);
        } else {
          others.push(m);
        }
      }
      return matched.length > 0 ? [...matched, ...others] : prev;
    });
    const playerPhones = Array.from({ length: playerCount }, (_, idx) => {
      const seat = homeLobbyPlayers[idx];
      if (!seat || seat.isSeatPlaceholder) return '';
      if (seat.phone?.trim()) return seat.phone.trim();
      const member = cafeMembers.find(
        (m) =>
          (seat.memberId && m.id === seat.memberId) ||
          m.name.trim() === seat.name.trim()
      );
      return member?.phone?.trim() ?? '';
    });

    setActiveSession({
      id: generateLocalId('session'),
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      tierKey,
      tierLabel,
      playerCount,
      playerNames,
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
    saveModeratorMatchState(null);
  };

  const handleRestoreFullBackup = (data: FullCafeBackupData) => {
    setScenarios(data.scenarios);
    setCustomBankRoles(data.customBankRoles);
    setCafeMembers(data.cafeMembers);
    setCafeOrderColumns(data.cafeOrderColumns);
    setHomeLobbyPlayers(normalizeSeatPlaceholders(data.homeLobbyPlayers));
    setPreferences(data.preferences);
    if (data.lastMoveCards) {
      saveLastMoveCards(data.lastMoveCards);
    }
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
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#F4F5F7] dark:bg-[#090B10] transition-colors"
        >
          <HomeBackdropArt
            backdropId={preferences.homeBackdropId}
            customDataUrl={preferences.homeBackdropCustomDataUrl}
            isDark={preferences.themeMode !== 'light'}
          />
          <div
            className={`absolute inset-0 transition-colors ${
              screen === 'home'
                ? preferences.homeBackdropId === 'logo'
                  ? 'bg-transparent'
                  : 'bg-gradient-to-b from-[#F4F5F7]/55 via-[#F4F5F7]/20 to-[#F4F5F7]/75 dark:from-[#090B10]/65 dark:via-[#090B10]/25 dark:to-[#090B10]/85'
                : 'bg-[#F4F5F7]/80 dark:bg-[#090B10]/82'
            }`}
          />
        </div>
      )}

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
          onOpenCustomization={() => setShowCustomizationModal(true)}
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
        <ModeratorReadyScreen
          scenarioName={activeSession.scenarioName}
          tierLabel={activeSession.tierLabel}
          playerCount={activeSession.playerCount}
          deck={activeSession.deck}
          playerPhones={Array.from({ length: activeSession.playerCount }, (_, idx) => {
            const seat = homeLobbyPlayers[idx];
            if (seat && !seat.isSeatPlaceholder) {
              if (seat.phone?.trim()) return seat.phone.trim();
              const member = cafeMembers.find(
                (m) =>
                  (seat.memberId && m.id === seat.memberId) ||
                  m.name.trim() === seat.name.trim()
              );
              if (member?.phone?.trim()) return member.phone.trim();
            }
            return activeSession.playerPhones?.[idx]?.trim() ?? '';
          })}
          visualTheme={preferences.cardVisualTheme}
          isDark={preferences.themeMode !== 'light'}
          hapticEnabled={preferences.hapticFeedbackEnabled}
          onStartReveal={() => {
            setActiveSession((prev) =>
              prev ? { ...prev, distributionStarted: true } : prev
            );
            setScreen('reveal');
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
      ) : screen === 'reveal' && activeSession ? (
        <RoleRevealScreen
          deck={activeSession.deck}
          scenarioName={activeSession.scenarioName}
          tierLabel={activeSession.tierLabel}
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
          onUpdatePreferences={setPreferences}
          onOpenCustomization={() => setShowCustomizationModal(true)}
          onBack={() => setScreen(toolsReturnScreen)}
          onOpenRules={toolsWithSession && activeSession ? openSessionRules : undefined}
          onOpenGuide={() => {
            setGuideInitialStep(2);
            setShowGuideModal(true);
          }}
        />
      ) : screen === 'cafe-about' ? (
        <CafeAboutScreen
          hapticEnabled={preferences.hapticFeedbackEnabled}
          onBack={() => setScreen('home')}
        />
      ) : screen === 'cafe-members' ? (
        <CafeMembersScreen
          members={cafeMembers}
          lobbyPlayers={homeLobbyPlayers}
          savedRosters={savedRosters}
          hapticEnabled={preferences.hapticFeedbackEnabled}
          onAddMember={handleAddCafeMember}
          onUpdateMember={handleUpdateCafeMember}
          onDeleteMember={handleDeleteCafeMember}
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
          hapticEnabled={preferences.hapticFeedbackEnabled}
          onStartSelectScenario={() => setScreen('scenarios')}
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
                setScreen('reveal');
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
          onOpenCafeAbout={() => setScreen('cafe-about')}
          onAddExtraSeat={handleAddExtraSeat}
          onAssignSeatMember={handleAssignSeatMember}
          onAssignSeatCustom={handleAssignSeatCustom}
          onClearOrRemoveSeat={(seatId) =>
            setHomeLobbyPlayers((prev) => clearOrRemoveSeatInList(prev, (p) => p.id === seatId))
          }
          onToggleLobbyPlayerCheck={handleToggleLobbyPlayerCheck}
          onResetAllChecks={handleResetAllLobbyChecks}
          onReorderLobbyPlayers={handleReorderLobbyPlayers}
        />
      )}

      {rulesModalTarget && (
        <ScenarioRulesModal
          scenario={rulesModalTarget.scenario}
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

      {showCustomizationModal && (
        <CustomizationModal
          preferences={preferences}
          orderColumns={cafeOrderColumns}
          scenarios={scenarios}
          customBankRoles={customBankRoles}
          cafeMembers={cafeMembers}
          homeLobbyPlayers={homeLobbyPlayers}
          onUpdatePreferences={setPreferences}
          onUpdateOrderColumns={setCafeOrderColumns}
          onImportCafeMembers={handleImportCafeMembers}
          onRestoreFullBackup={handleRestoreFullBackup}
          onClose={() => setShowCustomizationModal(false)}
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
