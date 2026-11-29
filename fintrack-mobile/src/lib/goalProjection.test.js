import { projectGoal } from './goalProjection';

const NOW = new Date(2026, 10, 10); // 10 novembre 2026

describe('projectGoal', () => {
  it('calcule le mois d\'arrivée selon le versement mensuel', () => {
    const r = projectGoal({ targetAmount: 30000, currentAmount: 0 }, 5000, NOW);
    expect(r.months).toBe(6);
    expect(r.month).toBe(5); // mai
    expect(r.year).toBe(2027);
    expect(r.late).toBe(false);
  });

  it('arrondit au mois supérieur', () => {
    const r = projectGoal({ targetAmount: 10000, currentAmount: 0 }, 3000, NOW);
    expect(r.months).toBe(4);
  });

  it('prévient quand le rythme dépasse la date cible', () => {
    const goal = { targetAmount: 30000, currentAmount: 0, targetDate: new Date(2027, 1, 10).toISOString() };
    expect(projectGoal(goal, 5000, NOW).late).toBe(true);
    expect(projectGoal(goal, 10000, NOW).late).toBe(false);
  });

  it('ne projette rien si l\'objectif est atteint ou sans versement prévu', () => {
    expect(projectGoal({ targetAmount: 1000, currentAmount: 1000 }, 500, NOW)).toBeNull();
    expect(projectGoal({ targetAmount: 1000, currentAmount: 0 }, 0, NOW)).toBeNull();
  });
});
