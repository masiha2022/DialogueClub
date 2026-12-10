/**
 * Pure café-bank accounting for a 12-hour player window.
 *
 * Final café debt in the window = max(sum(orders), bankAmount) when bank is enabled
 * and the player is not gender-exempt; otherwise sum(orders) only.
 *
 * Progressive register (per game):
 * - Always bill this session's entry + café orders.
 * - One-time top-up: max(0, bankAmount - cumulativeOrders) when not yet covered.
 */

export const CAFE_BANK_WINDOW_MS = 12 * 60 * 60 * 1000;
/** Keep transactions used for bank/window math (~3 days). */
export const TX_RETENTION_MS = 72 * 60 * 60 * 1000;

export type BankTxLike = {
  createdAt?: number;
  cafeOrdersTotal?: number;
  cafeBankFee?: number;
  type?: string;
  note?: string;
};

export type CafeWindowStats = {
  ordersSum: number;
  bankSum: number;
};

export function sumCafeWindowStats(
  txs: BankTxLike[] | undefined,
  now = Date.now(),
  windowMs = CAFE_BANK_WINDOW_MS
): CafeWindowStats {
  let ordersSum = 0;
  let bankSum = 0;
  if (!txs?.length) return { ordersSum, bankSum };
  for (const tx of txs) {
    if (typeof tx.createdAt !== 'number' || now - tx.createdAt >= windowMs) continue;
    if (typeof tx.cafeOrdersTotal === 'number' && tx.cafeOrdersTotal > 0) {
      ordersSum += tx.cafeOrdersTotal;
    }
    if (typeof tx.cafeBankFee === 'number' && tx.cafeBankFee > 0) {
      bankSum += tx.cafeBankFee;
    }
  }
  return { ordersSum, bankSum };
}

/**
 * Whether the 12h bank minimum is already satisfied
 * (bank fee recorded OR orders already reached the bank floor).
 */
export function isCafeBankCovered(
  txs: BankTxLike[] | undefined,
  bankAmount: number,
  now = Date.now()
): boolean {
  const bank = Math.max(0, Math.round(bankAmount));
  if (bank <= 0) return true;
  const { ordersSum, bankSum } = sumCafeWindowStats(txs, now);
  return bankSum > 0 || ordersSum >= bank;
}

export type SessionBankChargeInput = {
  sessionOrders: number;
  bankAmount: number;
  bankEnabled: boolean;
  genderExempt: boolean;
  priorTxs?: BankTxLike[];
  now?: number;
};

export type SessionBankChargeResult = {
  cafeOrdersTotal: number;
  cafeBankFee: number;
  /** What the player owes for café this session (orders + top-up). */
  cafeBill: number;
  coveredBefore: boolean;
  cumulativeOrdersAfter: number;
};

/**
 * Compute café lines for one «ثبت» registration.
 *
 * Example (bank=50): games 35, 15, 15 → top-up only while cumulative < 50;
 * final economic café side = max(65, 50) = 65 when only orders are kept after window.
 */
export function computeSessionCafeCharge(input: SessionBankChargeInput): SessionBankChargeResult {
  const now = input.now ?? Date.now();
  const sessionOrders = Math.max(0, Math.round(input.sessionOrders));
  const bankAmount = Math.max(0, Math.round(input.bankAmount));
  const { ordersSum: priorOrders, bankSum: priorBank } = sumCafeWindowStats(input.priorTxs, now);
  const cumulativeOrdersAfter = priorOrders + sessionOrders;
  const coveredBefore =
    !input.bankEnabled ||
    input.genderExempt ||
    bankAmount <= 0 ||
    priorBank > 0 ||
    priorOrders >= bankAmount;

  let cafeBankFee = 0;
  if (
    input.bankEnabled &&
    !input.genderExempt &&
    bankAmount > 0 &&
    priorBank <= 0 &&
    cumulativeOrdersAfter < bankAmount
  ) {
    cafeBankFee = bankAmount - cumulativeOrdersAfter;
  }

  return {
    cafeOrdersTotal: sessionOrders,
    cafeBankFee,
    cafeBill: sessionOrders + cafeBankFee,
    coveredBefore,
    cumulativeOrdersAfter,
  };
}

/** Final café obligation in the window if settled with full knowledge of orders. */
export function finalCafeObligation(
  ordersSum: number,
  bankAmount: number,
  bankEnabled: boolean,
  genderExempt: boolean
): number {
  const orders = Math.max(0, Math.round(ordersSum));
  if (!bankEnabled || genderExempt) return orders;
  const bank = Math.max(0, Math.round(bankAmount));
  return Math.max(orders, bank);
}

export function pruneTransactionsByAge<T extends { createdAt?: number }>(
  txs: T[] | undefined,
  now = Date.now(),
  retentionMs = TX_RETENTION_MS
): T[] | undefined {
  if (!txs?.length) return undefined;
  const kept = txs.filter(
    (tx) => typeof tx.createdAt === 'number' && now - tx.createdAt <= retentionMs
  );
  return kept.length ? kept : undefined;
}
