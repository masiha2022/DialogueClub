import { describe, expect, it } from 'vitest';
import {
  computeSessionCafeCharge,
  finalCafeObligation,
  isCafeBankCovered,
  sumCafeWindowStats,
} from './cafeBankLogic';

const NOW = 1_700_000_000_000;

describe('cafe bank 12h window', () => {
  it('example: 35+15+15 orders, bank 50 → final café 65, no net bank need', () => {
    expect(finalCafeObligation(65, 50, true, false)).toBe(65);
    expect(finalCafeObligation(35, 50, true, false)).toBe(50);
  });

  it('three sequential registers match progressive top-up then orders-only', () => {
    let txs: { createdAt: number; cafeOrdersTotal?: number; cafeBankFee?: number }[] = [];

    const g1 = computeSessionCafeCharge({
      sessionOrders: 35,
      bankAmount: 50,
      bankEnabled: true,
      genderExempt: false,
      priorTxs: txs,
      now: NOW,
    });
    expect(g1.cafeOrdersTotal).toBe(35);
    expect(g1.cafeBankFee).toBe(15); // top-up to 50
    txs = [
      { createdAt: NOW, cafeOrdersTotal: 35, cafeBankFee: 15 },
    ];

    const g2 = computeSessionCafeCharge({
      sessionOrders: 15,
      bankAmount: 50,
      bankEnabled: true,
      genderExempt: false,
      priorTxs: txs,
      now: NOW + 60_000,
    });
    expect(g2.cafeBankFee).toBe(0);
    expect(g2.cafeOrdersTotal).toBe(15);
    txs.push({ createdAt: NOW + 60_000, cafeOrdersTotal: 15, cafeBankFee: 0 });

    const g3 = computeSessionCafeCharge({
      sessionOrders: 15,
      bankAmount: 50,
      bankEnabled: true,
      genderExempt: false,
      priorTxs: txs,
      now: NOW + 120_000,
    });
    expect(g3.cafeBankFee).toBe(0);

    const stats = sumCafeWindowStats(txs, NOW + 120_000);
    // Economic final café if we only count orders (user's 80 total with entries):
    expect(stats.ordersSum).toBe(65);
    expect(finalCafeObligation(stats.ordersSum, 50, true, false)).toBe(65);
  });

  it('female exempt never gets bank top-up', () => {
    const r = computeSessionCafeCharge({
      sessionOrders: 10,
      bankAmount: 50,
      bankEnabled: true,
      genderExempt: true,
      priorTxs: [],
      now: NOW,
    });
    expect(r.cafeBankFee).toBe(0);
    expect(r.cafeBill).toBe(10);
  });

  it('covered when orders already >= bank', () => {
    const txs = [{ createdAt: NOW, cafeOrdersTotal: 60, cafeBankFee: 0 }];
    expect(isCafeBankCovered(txs, 50, NOW + 1000)).toBe(true);
  });
});
