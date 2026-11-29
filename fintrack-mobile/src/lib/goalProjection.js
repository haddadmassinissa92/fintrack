// src/lib/goalProjection.js
//
// « À ce rythme, tu atteindras ton objectif en… » à partir du versement
// mensuel prévu. Fonction pure, testée dans goalProjection.test.js.

const num = (value) => Number(value) || 0;

// Retourne null s'il n'y a rien à projeter (objectif atteint ou pas de versement prévu)
export function projectGoal(goal, plan, now = new Date()) {
  const missing = num(goal.targetAmount) - num(goal.currentAmount);
  if (missing <= 0 || !(num(plan) > 0)) return null;

  const months = Math.ceil(missing / num(plan));
  const date = new Date(now.getFullYear(), now.getMonth() + months, 1);

  let late = false;
  if (goal.targetDate) {
    const target = new Date(goal.targetDate);
    if (Number.isFinite(target.getTime())) {
      const targetMonth = new Date(target.getFullYear(), target.getMonth(), 1);
      late = date > targetMonth;
    }
  }
  return { months, month: date.getMonth() + 1, year: date.getFullYear(), late };
}
