// src/lib/goalPlans.js
//
// Versement mensuel prévu pour chaque objectif d'épargne. Stocké sur le
// téléphone (coffre sécurisé) : le serveur n'a pas ce champ.

import * as SecureStore from 'expo-secure-store';

// Les clés SecureStore n'acceptent que lettres, chiffres, ".", "-" et "_"
const keyFor = (goalId) => `fintrack_goal_plan_${String(goalId).replace(/[^A-Za-z0-9._-]/g, '_')}`;

// Retourne { [goalId]: montant } pour les objectifs donnés
export async function loadGoalPlans(goals) {
  const entries = await Promise.all(
    goals.map(async (goal) => {
      try {
        const saved = await SecureStore.getItemAsync(keyFor(goal._id));
        const value = Number(saved);
        return [goal._id, Number.isFinite(value) && value > 0 ? value : 0];
      } catch {
        return [goal._id, 0];
      }
    }),
  );
  return Object.fromEntries(entries);
}

// amount <= 0 : supprime le versement prévu
export async function saveGoalPlan(goalId, amount) {
  if (!(amount > 0)) {
    await SecureStore.deleteItemAsync(keyFor(goalId));
    return;
  }
  await SecureStore.setItemAsync(keyFor(goalId), String(amount));
}
