// src/lib/marginReminder.js
//
// Notification du matin avec la marge du jour. Elle n'est programmée que si
// l'utilisateur a activé les notifications dans Préférences (même réglage que
// les rappels d'échéances).

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { formatAmount } from './format';

const NOTIFICATION_KEY = 'fintrack_notifications_enabled';
const NOTIFICATION_CHANNEL = 'fintrack-reminders';
const KIND = 'daily-margin';
const REMINDER_HOUR = 8;

async function cancelMarginReminders() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content.data?.kind === KIND)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
}

// perDay : marge estimée par jour à partir de demain
export async function scheduleMarginReminder({ perDay, currency }) {
  try {
    const enabled = await SecureStore.getItemAsync(NOTIFICATION_KEY);
    if (enabled !== 'true') return;
    const permission = await Notifications.getPermissionsAsync();
    if (permission.status !== 'granted') return;

    await cancelMarginReminders();
    if (!(perDay > 0)) return;

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(REMINDER_HOUR, 0, 0, 0);

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'FinTrack · Ta marge du jour',
        body: `Tu peux dépenser environ ${formatAmount(perDay, currency)} aujourd'hui. Ouvre l'appli pour le chiffre à jour.`,
        // fintrackReminder : désactiver les notifications dans Préférences l'annule aussi
        data: { fintrackReminder: true, kind: KIND },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: tomorrow,
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL } : {}),
      },
    });
  } catch {
    // Une notification qui échoue ne doit jamais gêner l'accueil
  }
}

const ALERTS_KEY = 'fintrack_budget_alerts';

// Alerte une seule fois par mois et par budget à 80 % puis à 100 % de la limite.
// À appeler avec les budgets du MOIS EN COURS.
export async function notifyBudgetAlerts({ budgets, currency, month, year }) {
  try {
    const enabled = await SecureStore.getItemAsync(NOTIFICATION_KEY);
    if (enabled !== 'true') return;
    const permission = await Notifications.getPermissionsAsync();
    if (permission.status !== 'granted') return;

    const stamp = `${year}-${month}`;
    let record = { stamp, sent: {} };
    const saved = await SecureStore.getItemAsync(ALERTS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.stamp === stamp) record = parsed;
    }

    let changed = false;
    for (const budget of budgets) {
      const limit = Number(budget.monthlyLimit) || 0;
      if (limit <= 0) continue;
      const spent = Number(budget.spent) || 0;
      const ratio = spent / limit;
      const level = ratio >= 1 ? 100 : ratio >= 0.8 ? 80 : 0;
      if (!level) continue;
      if (record.sent[`${budget.category}:${level}`]) continue;
      if (level === 80 && record.sent[`${budget.category}:100`]) continue;

      record.sent[`${budget.category}:${level}`] = true;
      changed = true;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: level === 100 ? `FinTrack · Budget ${budget.category} dépassé` : `FinTrack · Budget ${budget.category}`,
          body:
            level === 100
              ? `Tu as dépensé ${formatAmount(spent, currency)} sur ${formatAmount(limit, currency)}.`
              : `${Math.round(ratio * 100)} % utilisé (${formatAmount(spent, currency)} sur ${formatAmount(limit, currency)}).`,
          data: { fintrackReminder: true, kind: 'budget-alert' },
        },
        trigger: Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL } : null,
      });
    }
    if (changed) await SecureStore.setItemAsync(ALERTS_KEY, JSON.stringify(record));
  } catch {
    // Une alerte qui échoue ne doit jamais gêner l'accueil
  }
}
