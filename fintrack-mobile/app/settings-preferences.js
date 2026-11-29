// app/settings-preferences.js
// Devise, thème, notifications locales et export des données.

import React, { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, Share, Switch, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { Banner, Button, Card, Chips } from '../src/components/ui';
import { exportAccountData, fetchRecurring, updateCurrency } from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useAuth } from '../src/store/auth';
import { useAccountStore } from '../src/store/account';
import { useTheme, useThemeStore } from '../src/theme';

const CURRENCIES = [
  { value: 'DZD', label: 'DZD — Dinar algérien' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'USD', label: 'USD — Dollar américain' },
  { value: 'GBP', label: 'GBP — Livre sterling' },
  { value: 'MAD', label: 'MAD — Dirham marocain' },
  { value: 'TND', label: 'TND — Dinar tunisien' },
  { value: 'CAD', label: 'CAD — Dollar canadien' },
  { value: 'CHF', label: 'CHF — Franc suisse' },
];

const NOTIFICATION_KEY = 'fintrack_notifications_enabled';
const NOTIFICATION_CHANNEL = 'fintrack-reminders';
const DAY_MS = 24 * 60 * 60 * 1000;

async function cancelFinTrackReminders() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const reminders = scheduled.filter(
    (item) => item.content.data?.fintrackReminder === true,
  );
  await Promise.all(
    reminders.map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
}

async function scheduleFinTrackReminders(currency) {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL, {
      name: 'Rappels FinTrack',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const recurring = await fetchRecurring();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const horizon = today.getTime() + 30 * DAY_MS;
  const upcoming = recurring
    .filter((item) => {
      if (!item.active || item.type !== 'dépense') return false;
      const due = new Date(item.nextDueDate);
      return Number.isFinite(due.getTime()) && due.getTime() > now.getTime() && due.getTime() <= horizon;
    })
    .sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime());

  await cancelFinTrackReminders();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'FinTrack · Petit rappel',
      body: 'Prends une minute pour vérifier tes dépenses et tes échéances.',
      data: { fintrackReminder: true, kind: 'daily' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 20,
      minute: 0,
      ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL } : {}),
    },
  });

  await Promise.all(
    upcoming.map((item) =>
      Notifications.scheduleNotificationAsync({
        content: {
          title: `FinTrack · Échéance ${item.category}`,
          body: `${item.description || item.category} · ${Number(item.amount).toLocaleString('fr-FR')} ${currency}`,
          data: { fintrackReminder: true, kind: 'recurring', recurringId: item._id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(item.nextDueDate),
          ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL } : {}),
        },
      }),
    ),
  );
}

export default function SettingsPreferences() {
  const { c, mode } = useTheme();
  const setThemeMode = useThemeStore((state) => state.setMode);
  const user = useAuth((state) => state.user);
  const activeAccount = useAccountStore((state) => state.activeAccount);
  const [currency, setCurrency] = useState(user?.currency || 'DZD');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notificationBusy, setNotificationBusy] = useState(false);

  const changeThemeMode = async (value) => {
    setError(null);
    try {
      await setThemeMode(value);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [saved, permission] = await Promise.all([
            SecureStore.getItemAsync(NOTIFICATION_KEY),
            Notifications.getPermissionsAsync(),
          ]);
          const enabled = saved === 'true' && permission.status === 'granted';
          if (!active) return;
          setNotificationsEnabled(enabled);
          if (saved === 'true' && !enabled) {
            await cancelFinTrackReminders();
            await SecureStore.setItemAsync(NOTIFICATION_KEY, 'false');
          }
          if (enabled) await scheduleFinTrackReminders(activeAccount?.currency || user?.currency || 'DZD');
        } catch (e) {
          if (active) setError(e?.response ? errMsg(e) : e?.message || errMsg(e));
        }
      })();
      return () => {
        active = false;
      };
    }, [activeAccount?.currency, user?.currency]),
  );

  const saveCurrency = async () => {
    if (currency === user?.currency) {
      setSuccess(`La devise du compte est déjà ${currency}.`);
      setError(null);
      return;
    }
    Alert.alert(
      'Confirmer le changement de devise',
      `Les montants des transactions, budgets, objectifs, dettes et paiements récurrents seront convertis de ${user?.currency || 'DZD'} vers ${currency} au taux de change actuel.`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Convertir les montants', onPress: saveCurrencyConfirmed },
      ],
    );
  };

  const saveCurrencyConfirmed = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await updateCurrency(currency);
      useAuth.setState((state) => ({ user: { ...state.user, currency: result.currency } }));
      setSuccess(`Devise enregistrée : ${result.currency}. Les montants existants ont été convertis.`);
    } catch (e) {
      setError(e?.response ? errMsg(e) : e?.message || errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleNotifications = async (value) => {
    setNotificationBusy(true);
    setError(null);
    setSuccess(null);
    if (value) {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL, {
            name: 'Rappels FinTrack',
            importance: Notifications.AndroidImportance.DEFAULT,
          });
        }
        const permission = await Notifications.requestPermissionsAsync();
        if (permission.status !== 'granted') {
          setNotificationsEnabled(false);
          setError('Autorise les notifications FinTrack dans les réglages de ton téléphone, puis réessaie.');
          return;
        }
        await scheduleFinTrackReminders(activeAccount?.currency || user?.currency || 'DZD');
        await SecureStore.setItemAsync(NOTIFICATION_KEY, 'true');
        setNotificationsEnabled(true);
        setSuccess('Rappels activés : rappel quotidien à 20 h et échéances récurrentes prévues dans les 30 prochains jours.');
      } catch (e) {
        try {
          await cancelFinTrackReminders();
          await SecureStore.setItemAsync(NOTIFICATION_KEY, 'false');
        } catch (cleanupError) {
          const errorMessage = e?.response ? errMsg(e) : e?.message || errMsg(e);
          const cleanupMessage = cleanupError?.message || errMsg(cleanupError);
          setError(`${errorMessage} ${cleanupMessage}`);
          setNotificationsEnabled(false);
          return;
        }
        setNotificationsEnabled(false);
        setError(e?.response ? errMsg(e) : e?.message || errMsg(e));
      } finally {
        setNotificationBusy(false);
      }
      return;
    }

    try {
      await cancelFinTrackReminders();
      await SecureStore.setItemAsync(NOTIFICATION_KEY, 'false');
      setNotificationsEnabled(false);
      setSuccess('Les rappels FinTrack ont été désactivés.');
    } catch (e) {
      setError(e?.response ? errMsg(e) : e?.message || errMsg(e));
    } finally {
      setNotificationBusy(false);
    }
  };

  const exportData = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = await exportAccountData();
      const text = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
      const result = await Share.share({
        title: 'Export FinTrack',
        message: text,
      });
      if (result.action === Share.sharedAction) {
        setSuccess('Le contenu JSON a été transmis à l’application choisie dans le menu de partage.');
      }
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Stack.Screen
        options={{
          title: 'Préférences',
          headerShown: true,
          headerStyle: { backgroundColor: c.card },
          headerTintColor: c.text,
          headerTitleStyle: { color: c.text },
          headerShadowVisible: false,
        }}
      />
      <Banner message={error} />
      <Banner message={success} tone="info" />

      <Card style={{ gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Apparence</Text>
        <Chips
          label="Thème"
          options={[{ value: 'light', label: 'Clair' }, { value: 'dark', label: 'Sombre' }, { value: 'system', label: 'Système' }]}
          value={mode}
          onChange={changeThemeMode}
        />
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Notifications</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text style={{ color: c.muted, flex: 1, lineHeight: 20 }}>
              Rappels locaux sur ce téléphone : un rappel quotidien à 20 h et les échéances récurrentes des 30 prochains jours. Aucun push distant de budget n’est envoyé.
          </Text>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              disabled={notificationBusy}
              trackColor={{ false: c.border, true: c.primary }}
              thumbColor="#fff"
            />
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Devise</Text>
        {activeAccount?.isShared ? (
          <Text style={{ color: c.muted, lineHeight: 20 }}>
            Ce réglage concerne ton compte personnel ({user?.currency || 'DZD'}), pas le compte partagé actuellement consulté.
          </Text>
        ) : null}
        <Chips label="Devise du compte" options={CURRENCIES} value={currency} onChange={setCurrency} />
        <Button title="Enregistrer la devise" onPress={saveCurrency} loading={busy} />
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Exporter mes données</Text>
        <Text style={{ color: c.muted, lineHeight: 20 }}>
          Partage le JSON complet du compte (transactions, comptes, budgets, objectifs, dettes et catégories) avec une application compatible. Ces données financières sont sensibles.
        </Text>
        <Button title="Partager mes données (JSON)" variant="ghost" onPress={exportData} loading={busy} />
      </Card>
    </ScrollView>
  );
}
