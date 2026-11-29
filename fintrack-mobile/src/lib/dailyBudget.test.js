// src/lib/dailyBudget.test.js
//
// Lancer avec : npm test

import { computeDailyBudget, countOccurrences, goalMonthlyReserve } from './dailyBudget';

// 10 novembre 2026 : novembre a 30 jours, il reste donc 21 jours (le 10 inclus)
const NOW = new Date(2026, 10, 10, 12, 0, 0);

describe('computeDailyBudget', () => {
  it('répartit le solde sur les jours restants quand il n\'y a ni budget ni objectif', () => {
    const r = computeDailyBudget({ now: NOW, balance: 21000 });
    expect(r.daysLeft).toBe(21);
    expect(r.perDay).toBeCloseTo(1000);
    expect(r.remaining).toBe(21000);
  });

  it('met de côté le reste de chaque budget avant de calculer', () => {
    const r = computeDailyBudget({
      now: NOW,
      balance: 21000,
      budgets: [{ category: 'Courses', monthlyLimit: 10000, spent: 4000 }],
    });
    expect(r.budgetReserve).toBe(6000);
    expect(r.remaining).toBe(15000);
    expect(r.perDay).toBeCloseTo(15000 / 21);
  });

  it('un budget dépassé ne réserve rien', () => {
    const r = computeDailyBudget({
      now: NOW,
      balance: 5000,
      budgets: [{ category: 'Loisirs', monthlyLimit: 3000, spent: 4000 }],
    });
    expect(r.budgetReserve).toBe(0);
  });

  it('ne compte pas deux fois un prélèvement déjà couvert par un budget', () => {
    const recurring = [
      { active: true, type: 'dépense', category: 'Internet', amount: 2000, frequency: 'monthly', nextDueDate: new Date(2026, 10, 20).toISOString() },
    ];
    const covered = computeDailyBudget({
      now: NOW,
      balance: 20000,
      budgets: [{ category: 'Internet', monthlyLimit: 5000, spent: 0 }],
      recurring,
    });
    expect(covered.budgetReserve).toBe(5000);
    expect(covered.otherDue).toBe(0);

    // Budget presque épuisé : le prélèvement à venir passe avant
    const tight = computeDailyBudget({
      now: NOW,
      balance: 20000,
      budgets: [{ category: 'Internet', monthlyLimit: 5000, spent: 4500 }],
      recurring,
    });
    expect(tight.budgetReserve).toBe(2000);
  });

  it('compte chaque échéance d\'une récurrence hebdomadaire du mois', () => {
    const r = computeDailyBudget({
      now: NOW,
      balance: 10000,
      recurring: [
        { active: true, type: 'dépense', category: 'Sport', amount: 500, frequency: 'weekly', nextDueDate: new Date(2026, 10, 12).toISOString() },
      ],
    });
    // 12, 19 et 26 novembre
    expect(r.otherDue).toBe(1500);
  });

  it('ignore les récurrences inactives et les revenus', () => {
    const r = computeDailyBudget({
      now: NOW,
      balance: 10000,
      recurring: [
        { active: false, type: 'dépense', category: 'A', amount: 900, frequency: 'monthly', nextDueDate: new Date(2026, 10, 15).toISOString() },
        { active: true, type: 'revenu', category: 'Salaire', amount: 900, frequency: 'monthly', nextDueDate: new Date(2026, 10, 15).toISOString() },
      ],
    });
    expect(r.otherDue).toBe(0);
  });

  it('réserve le versement mensuel prévu d\'un objectif sans date', () => {
    const r = computeDailyBudget({
      now: NOW,
      balance: 21000,
      goals: [{ _id: 'g1', targetAmount: 100000, currentAmount: 0 }],
      goalPlans: { g1: 5000 },
    });
    expect(r.goalReserve).toBe(5000);
  });

  it('retourne 0 (jamais négatif) quand il n\'y a plus de marge', () => {
    const r = computeDailyBudget({ now: NOW, balance: -500 });
    expect(r.perDay).toBe(0);
    expect(r.remaining).toBe(-500);
  });

  it('ne compte que les dépenses d\'aujourd\'hui hors budgets', () => {
    const r = computeDailyBudget({
      now: NOW,
      balance: 19000, // 21 000 ce matin - 2 000 dépensés aujourd'hui
      budgets: [{ category: 'Courses', monthlyLimit: 5000, spent: 1000 }],
      todayExpenses: [
        { type: 'dépense', category: 'Loisirs', amount: 500, date: new Date(2026, 10, 10, 9).toISOString() },
        { type: 'dépense', category: 'Courses', amount: 300, date: new Date(2026, 10, 10, 10).toISOString() }, // budgétée
        { type: 'dépense', category: 'Loisirs', amount: 700, date: new Date(2026, 10, 9, 22).toISOString() }, // hier
        { type: 'revenu', category: 'Cadeau', amount: 900, date: new Date(2026, 10, 10, 11).toISOString() },
      ],
    });
    expect(r.spentTodayFree).toBe(500);
    expect(r.leftToday).toBeCloseTo(r.perDay - 500);
  });

  it('baisse la marge des jours suivants quand on dépasse aujourd\'hui', () => {
    const r = computeDailyBudget({
      now: NOW,
      balance: 21000 - 3000,
      todayExpenses: [{ type: 'dépense', category: 'Resto', amount: 3000, date: NOW.toISOString() }],
    });
    expect(r.perDay).toBeCloseTo(1000);
    expect(r.leftToday).toBeCloseTo(-2000);
    expect(r.perDayTomorrow).toBeCloseTo(18000 / 20);
    expect(r.perDayTomorrow).toBeLessThan(r.perDay);
  });

  it('le dernier jour du mois, il n\'y a pas de marge « demain »', () => {
    const r = computeDailyBudget({ now: new Date(2026, 10, 30, 8), balance: 900 });
    expect(r.daysLeft).toBe(1);
    expect(r.perDay).toBe(900);
    expect(r.perDayTomorrow).toBe(0);
  });
});

describe('goalMonthlyReserve', () => {
  const todayStart = new Date(2026, 10, 10);

  it('ignore un objectif atteint', () => {
    expect(goalMonthlyReserve({ targetAmount: 1000, currentAmount: 1000 }, todayStart)).toBe(0);
  });

  it('ignore un objectif sans date ni versement prévu', () => {
    expect(goalMonthlyReserve({ targetAmount: 1000, currentAmount: 0 }, todayStart)).toBe(0);
  });

  it('répartit ce qui manque sur les mois restants avant la date cible', () => {
    const goal = { targetAmount: 30000, currentAmount: 0, targetDate: new Date(2027, 1, 10).toISOString() };
    // 92 jours -> 4 mois
    expect(goalMonthlyReserve(goal, todayStart)).toBeCloseTo(7500);
  });

  it('le versement prévu ne dépasse jamais ce qui manque', () => {
    expect(goalMonthlyReserve({ targetAmount: 1000, currentAmount: 800 }, todayStart, 5000)).toBe(200);
  });

  it('un objectif dont la date est passée réserve tout ce qui manque', () => {
    const goal = { targetAmount: 1000, currentAmount: 0, targetDate: new Date(2026, 9, 1).toISOString() };
    expect(goalMonthlyReserve(goal, todayStart)).toBe(1000);
  });
});

describe('countOccurrences', () => {
  it('compte une fois une échéance mensuelle dans le mois', () => {
    const item = { frequency: 'monthly', nextDueDate: new Date(2026, 10, 20).toISOString() };
    expect(countOccurrences(item, new Date(2026, 10, 10), new Date(2026, 11, 1))).toBe(1);
  });

  it('ne compte pas une échéance déjà passée ou du mois suivant', () => {
    const past = { frequency: 'monthly', nextDueDate: new Date(2026, 10, 5).toISOString() };
    const next = { frequency: 'yearly', nextDueDate: new Date(2026, 11, 5).toISOString() };
    expect(countOccurrences(past, new Date(2026, 10, 10), new Date(2026, 11, 1))).toBe(0);
    expect(countOccurrences(next, new Date(2026, 10, 10), new Date(2026, 11, 1))).toBe(0);
  });
});
