export type BuiltInRoleIconName =
  | 'crown'
  | 'skull'
  | 'search'
  | 'heart-pulse'
  | 'crosshair'
  | 'shield'
  | 'venetian-mask'
  | 'bomb'
  | 'user'
  | 'eye'
  | 'scale'
  | 'swords'
  | 'lock'
  | 'flame'
  | 'sparkles'
  | 'megaphone'
  | 'moon'
  | 'sun'
  | 'ghost'
  | 'zap'
  | 'key'
  | 'gavel'
  | 'feather'
  | 'link'
  | 'book-open'
  | 'gem'
  | 'compass'
  | 'target'
  | 'syringe'
  | 'radio'
  | 'footprints'
  | 'hourglass'
  | 'award'
  | 'ban'
  | 'bird'
  | 'briefcase'
  | 'cat'
  | 'clapperboard'
  | 'coins'
  | 'dog'
  | 'fingerprint'
  | 'flashlight'
  | 'glasses'
  | 'handshake'
  | 'heart-crack'
  | 'martini'
  | 'radar'
  | 'scroll-text'
  | 'shield-alert'
  | 'sword'
  | 'trophy'
  | 'user-check'
  | 'user-x'
  | 'wand-sparkles'
  | 'wind';

export type RoleIconName =
  | BuiltInRoleIconName
  | `emoji:${string}`
  | `img:${string}`;

export type ScenarioTierKey = 'basic' | 'advanced' | 'expert';

export type RoleTeam = 'mafia' | 'citizen' | 'independent';

export type RevealMode = 'tap' | 'hold';

/** How in-person role cards are dealt at the table */
export type RoleDealMode = 'sequential' | 'free-pick';

export type BuiltInNightTrackId =
  | 'rain-drone'
  | 'wind-night'
  | 'heartbeat'
  | 'techno-pulse'
  | 'cello-noir'
  | 'tick-clock'
  | 'crowd-murmur';

export type NightTrackId = BuiltInNightTrackId | 'custom' | `custom:${string}`;

export interface CustomNightTrack {
  id: string;
  name: string;
}

export type AlarmSoundId =
  | 'bell'
  | 'siren'
  | 'gong'
  | 'chime'
  | 'double-beep'
  | 'custom';

export type RevealSoundId = 'magic' | 'whoosh' | 'chime' | 'silent';

export type ScenarioVisualThemeId =
  | 'auto'
  | 'classic-noir'
  | 'godfather'
  | 'zodiac'
  | 'nato'
  | 'crimson'
  | 'emerald-casino'
  | 'cyber-neon'
  | 'desert-western';

export type MemberContactMethod = 'phone' | 'bale' | 'telegram' | 'whatsapp';
export type BaristaMessageMethod = 'sms' | 'bale' | 'telegram' | 'whatsapp';
export type MembersViewMode = 'minimal' | 'detailed';

export interface AppPreferences {
  memberContactMethod: MemberContactMethod;
  membersViewMode: MembersViewMode;
  baristaPhone?: string;
  baristaMessageMethod?: BaristaMessageMethod;
  cardDistributionMethod?: BaristaMessageMethod;
  gameEntryUnitFee: number;
  /** Entry fee per player for tables up to 10 */
  gameEntryFee10?: number;
  /** Entry fee per player for 11–14 player tables */
  gameEntryFee12?: number;
  /** Entry fee per player for 15+ player tables */
  gameEntryFee15?: number;
  cafeBankEnabled: boolean;
  cafeBankDisabledForWomen: boolean;
  cafeBankAmount: number;
  cashierSettleImmediately?: boolean;
  membersSyncUrl?: string;
  membersExportSlug?: string;
  membersExportFormat?: 'csv' | 'json';
  nightTrackId: NightTrackId;
  nightCustomTrackName: string;
  customNightTracks: CustomNightTrack[];
  nightVolume: number;
  alarmSoundId: AlarmSoundId;
  alarmCustomName: string;
  lastWordsSoundId: AlarmSoundId;
  lastWordsCustomName: string;
  revealSoundId: RevealSoundId;
  themeMode: 'dark' | 'light';
  hapticFeedbackEnabled: boolean;
  vibrateOnTimerEnd: boolean;
  warningCountdownSeconds: 0 | 3 | 5 | 10;
  defaultSpeechSeconds: number;
  challengeSeconds: number;
  defenseSeconds: number;
  customTimerPresets: number[];
  revealMode: RevealMode;
  holdRevealMs: number;
  autoHideAfterSeconds: 0 | 5 | 8 | 12;
  showRoleTeamBadgeOnReveal: boolean;
  largeRevealFont: boolean;
  defenseVoteFormula: 'half' | 'half_plus_one';
  sniperPenaltyOnCitizen: boolean;
  cardVisualTheme: ScenarioVisualThemeId;
  /** نمایش تصویر کارت نقش در توزیع و آشکارسازی */
  showRoleCardImages: boolean;
  uiScale: number;
}

export interface RoleScenarioVariant {
  scenarioId?: string;
  scenarioName: string;
  aliasName?: string;
  specialAbility?: string;
}

export interface RoleDefinition {
  id: string;
  name: string;
  count: number;
  description: string;
  roleplayTip?: string;
  counterpartRole?: string;
  alternateNames?: string[];
  specialAbility?: string;
  scenarioVariants?: RoleScenarioVariant[];
  color: string;
  icon: RoleIconName;
  team?: RoleTeam;
  inquiryOverride?: 'auto' | 'positive' | 'negative';
  /** تصویر روی کارت این نقش (data URL یا مسیر) */
  cardFaceImage?: string;
}

export interface RoleBankItem {
  id: string;
  name: string;
  description: string;
  roleplayTip?: string;
  counterpartRole?: string;
  alternateNames?: string[];
  scenarioVariants?: RoleScenarioVariant[];
  color: string;
  icon: RoleIconName;
  team?: RoleTeam;
  inquiryOverride?: 'auto' | 'positive' | 'negative';
  updatedAt: number;
}

export interface ScenarioTier {
  key: ScenarioTierKey;
  label: string;
  recommendedPlayers: number;
  summaryNote: string;
  roles: RoleDefinition[];
}

export interface ScenarioRules {
  overview: string;
  winConditions: string[];
  nightOrder: string[];
  keyMechanics: string[];
  dayAndVoting: string[];
}

export interface Scenario {
  id: string;
  name: string;
  tagline: string;
  visualTheme?: ScenarioVisualThemeId;
  /** تصویر روی کارت نقش (اختیاری، data URL یا مسیر) */
  roleCardFaceImage?: string;
  /** تصویر پشت کارت (اختیاری) */
  roleCardBackImage?: string;
  tiers: Record<ScenarioTierKey, ScenarioTier>;
  rules: ScenarioRules;
  isBuiltIn?: boolean;
  updatedAt: number;
}

export interface SavedRoster {
  id: string;
  name: string;
  players: string[];
  memberIds?: string[];
  updatedAt: number;
}

export interface LastMoveCard {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  isBuiltIn?: boolean;
}

export interface GameLogEntry {
  id: string;
  round: number;
  phase: 'day' | 'night';
  text: string;
  timestamp: number;
}

export interface AssignedPlayerRole {
  playerNumber: number;
  playerName: string;
  role: RoleDefinition;
}

export type AppScreen =
  | 'home'
  | 'cafe-members'
  | 'scenarios'
  | 'role-bank'
  | 'editor'
  | 'setup'
  | 'ready'
  | 'reveal'
  | 'free-pick'
  | 'complete'
  | 'tools';

export interface ActiveGameSession {
  id: string;
  scenarioId: string;
  scenarioName: string;
  visualTheme?: ScenarioVisualThemeId;
  tierKey: ScenarioTierKey;
  tierLabel: string;
  playerCount: number;
  playerNames: string[];
  playerMemberIds?: Array<string | undefined>;
  playerPhones?: string[];
  revealMode: RevealMode;
  /** sequential = pass phone seat-by-seat; free-pick = players choose a face-down card from the table */
  dealMode?: RoleDealMode;
  rolesUsed: RoleDefinition[];
  rules: ScenarioRules;
  deck: AssignedPlayerRole[];
  revealedCount?: number;
  distributionStarted?: boolean;
  distributionCompleted?: boolean;
  createdAt: number;
}

export interface PlayerTrackerState {
  playerNumber: number;
  playerName: string;
  isAlive: boolean;
  warnings: number;
  isSilenced: boolean;
  isShielded: boolean;
  votes: number;
}

export interface ModeratorMatchState {
  sessionId: string | null;
  phase: 'day' | 'night';
  roundNumber: number;
  players: PlayerTrackerState[];
  logs: GameLogEntry[];
  usedCardIds: string[];
  pickedStarter: number | null;
}

export type MemberGender = 'male' | 'female';

export interface MemberAccountTransaction {
  id: string;
  type: 'charge' | 'payment' | 'adjustment';
  /** Negative = charge/debt added, Positive = payment/credit */
  amount: number;
  entryFee?: number;
  cafeOrdersTotal?: number;
  cafeBankFee?: number;
  /** e.g. چای ×۲ · آب ×۱ */
  cafeOrderDetail?: string;
  playerCount?: number;
  note: string;
  createdAt: number;
}

export interface CashierChargeEntry {
  seatId: string;
  memberId?: string;
  playerName: string;
  phone?: string;
  entryFee: number;
  cafeOrdersTotal: number;
  cafeBankFee: number;
  /** Human-readable café lines e.g. «چای ×۲، آب ×۱» */
  cafeOrderDetail?: string;
  playerCount: number;
  settleImmediately: boolean;
}

export interface CafeMember {
  id: string;
  name: string;
  phone: string;
  phones?: string[];
  gender?: MemberGender;
  birthDate?: string;
  avatarUrl?: string;
  notes?: string;
  /** Running account balance in Toman (< 0 = بدهکار, > 0 = بستانکار, 0 = تسویه) */
  accountBalance?: number;
  accountTransactions?: MemberAccountTransaction[];
  createdAt: number;
}

export type CafeColumnIconName =
  | 'coffee'
  | 'glass-water'
  | 'cup-soda'
  | 'utensils'
  | 'pizza'
  | 'sandwich'
  | 'cookie'
  | 'cake-slice'
  | 'soup'
  | 'ice-cream'
  | 'flame'
  | 'cigarette'
  | 'sparkles'
  | 'shopping-bag'
  | 'star'
  | 'package';

export interface CafeOrderColumn {
  id: string;
  label: string;
  icon: CafeColumnIconName;
}

export type CafeMenuCategory = 'hot' | 'cold' | 'ice-cream' | 'hookah' | 'food';

export interface CafeMenuItem {
  id: string;
  name: string;
  category: CafeMenuCategory;
  price: number;
}

export interface HomeLobbyPlayer {
  id: string;
  memberId?: string;
  name: string;
  phone?: string;
  isSeatPlaceholder?: boolean;
  checks: [boolean, boolean, boolean, boolean];
  menuOrders?: Record<string, number>;
}
