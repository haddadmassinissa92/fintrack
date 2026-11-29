// src/lib/dailyBudget.js
//
// Calcul du budget par jour (fonction pure : aucune dépendance à React ni au
// réseau, donc facile à tester — voir dailyBudget.test.js).
//
// Ordre de priorité :
//   1. budgets : ce qu'il reste à dépenser dans chaque budget est mis de côté
//   2. prélèvements récurrents à venir ce mois-ci, hors catégories budgétées
//   3. objectifs d'épargne : versement mensuel prévu, sinon calculé avec la date cible
//   4. le reste est réparti sur les jours restants (aujourd'hui inclus)

const DAY_MS = 24 * 60 * 60 * 1000;

const num = (value) => Number(value) || 0;
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// Nombre d'échéances d'une dépense récurrente entre `from` (inclus) et `until` (exclu).
// Une récurrence hebdomadaire peut tomber plusieurs fois dans le mois.
export function countOccurrences(item, from, until) {
  const due = new Date(item.nextDueDate);
  if (!Number.isFinite(due.getTime())) return 0;
  if (item.frequency === 'weekly') {
    let count = 0;
    const cursor = new Date(due);
    while (cursor < until) {
      if (cursor >= from) count += 1;
      cursor.setDate(cursor.getDate() + 7);
    }
    return count;
  }
  return due >= from && due < until ? 1 : 0;
}

// Part du mois à réserver pour un objectif d'épargne
export function goalMonthlyReserve(goal, todayStart, plan) {
  const missing = num(goal.targetAmount) - num(goal.currentAmount);
  if (missing <= 0) return 0;

  // Versement mensuel choisi par l'utilisateur : il est prioritaire
  if (num(plan) > 0) return Math.min(num(plan), missing);

  if (!goal.targetDate) return 0;
  const target = new Date(goal.targetDate);
  if (!Number.isFinite(target.getTime())) return 0;
  const monthsLeft = Math.max(1, Math.ceil((target.getTime() - todayStart.getTime()) / (30 * DAY_MS)));
  return missing / monthsLeft;
}

export function computeDailyBudget({
  now = new Date(),
  balance = 0,
  budgets = [],
  goals = [],
  recurring = [],
  todayExpenses = [],
  goalPlans = {},
}) {
  const todayStart = startOfDay(now);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - now.getDate() + 1; // aujourd'hui inclus
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  // Prélèvements à venir ce mois-ci, par catégorie (chaque échéance est comptée)
  const dueByCategory = {};
  recurring.forEach((item) => {
    if (!item.active || item.type !== 'dépense') return;
    const total = num(item.amount) * countOccurrences(item, todayStart, nextMonthStart);
    if (total > 0) dueByCategory[item.category] = (dueByCategory[item.category] || 0) + total;
  });

  // 1) Budgets. Un prélèvement dans une catégorie budgétée est déjà couvert par
  //    son budget : on réserve le plus grand des deux, jamais la somme.
  const budgetedCategories = new Set(budgets.map((b) => b.category));
  const budgetReserve = budgets.reduce((sum, b) => {
    const left = Math.max(0, num(b.monthlyLimit) - num(b.spent));
    return sum + Math.max(left, dueByCategory[b.category] || 0);
  }, 0);

  // 2) Prélèvements des catégories sans budget
  const otherDue = Object.entries(dueByCategory)
    .filter(([category]) => !budgetedCategories.has(category))
    .reduce((sum, [, total]) => sum + total, 0);

  // 3) Objectifs
  const goalReserve = goals.reduce(
    (sum, goal) => sum + goalMonthlyReserve(goal, todayStart, goalPlans[goal._id]),
    0,
  );

  // 4) Ce qui reste, réparti sur les jours restants
  const remaining = num(balance) - budgetReserve - otherDue - goalReserve;

  // Dépensé aujourd'hui HORS budgets : les dépenses dans une catégorie budgétée
  // sont déjà prises sur son budget, elles ne réduisent pas la marge libre.
  const spentTodayFree = todayExpenses
    .filter((tx) => {
      if (tx.type !== 'dépense' || budgetedCategories.has(tx.category)) return false;
      const date = new Date(tx.date);
      return Number.isFinite(date.getTime()) && startOfDay(date).getTime() === todayStart.getTime();
    })
    .reduce((sum, tx) => sum + num(tx.amount), 0);

  // `remaining` tient déjà compte de ce qui a été dépensé aujourd'hui :
  // on remonte à la situation de ce matin pour avoir la marge du jour.
  const morningRemaining = remaining + spentTodayFree;
  const perDay = Math.max(0, morningRemaining) / daysLeft;
  const leftToday = perDay - spentTodayFree; // négatif = marge du jour dépassée

  // Marge par jour dès demain si on dépense le reste de la marge d'aujourd'hui
  const perDayTomorrow =
    daysLeft > 1 ? Math.max(0, remaining - Math.max(0, leftToday)) / (daysLeft - 1) : 0;

  return {
    daysLeft,
    balance: num(balance),
    budgetReserve,
    otherDue,
    goalReserve,
    remaining,
    spentTodayFree,
    perDay,
    leftToday,
    perDayTomorrow,
  };
}
