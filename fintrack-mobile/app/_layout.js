// app/_layout.js
//
// Racine de l'application : décide quel écran afficher selon que
// l'utilisateur est connecté ou non.

import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useAuth } from '../src/store/auth';
import { useTheme } from '../src/theme';
import { Button, Loading } from '../src/components/ui';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function RootLayout() {
  const { c, dark } = useTheme();
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const bootError = useAuth((s) => s.bootError);
  const bootstrap = useAuth((s) => s.bootstrap);
  const segments = useSegments();
  const router = useRouter();

  // Une seule fois au lancement : retrouve une éventuelle session existante
  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  // Redirige selon l'état de connexion (connecté -> accueil, sinon -> connexion)
  useEffect(() => {
    if (!ready || bootError) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!user && !inAuthGroup) router.replace('/login');
    else if (user && inAuthGroup) router.replace('/');
  }, [user, ready, bootError, segments, router]);

  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen
          name="transaction"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Transaction',
            headerStyle: { backgroundColor: c.card },
            headerTintColor: c.text,
          }}
        />
        <Stack.Screen
          name="profile"
          options={{
            headerShown: true,
            title: 'Profil & paramètres',
            headerStyle: { backgroundColor: c.card },
            headerTintColor: c.text,
            headerTitleStyle: { color: c.text },
            headerShadowVisible: false,
          }}
        />
      </Stack>

      {/* Écran d'attente par-dessus la navigation : elle doit rester montée */}
      {!ready && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, justifyContent: 'center' }]}>
          <Loading label="Connexion au serveur… le premier démarrage peut prendre jusqu'à une minute." />
        </View>
      )}
      {ready && bootError && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: c.bg, justifyContent: 'center', padding: 24, gap: 16 },
          ]}
        >
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
            Impossible de joindre le serveur
          </Text>
          <Text style={{ color: c.muted, textAlign: 'center' }}>
            Vérifie ta connexion internet puis réessaie.
          </Text>
          <Button title="Réessayer" onPress={bootstrap} />
        </View>
      )}
    </>
  );
}
