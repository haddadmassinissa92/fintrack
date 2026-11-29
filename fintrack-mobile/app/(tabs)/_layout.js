// app/(tabs)/_layout.js
//
// Barre d'onglets du bas : Accueil, Transactions, Budgets, Objectifs, Plus.

import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/theme';

const icon = (name) =>
  function TabIcon({ color, size }) {
    return <Ionicons name={name} size={size} color={color} />;
  };

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
        headerStyle: { backgroundColor: c.card },
        headerTitleStyle: { color: c.text },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Accueil', headerShown: false, tabBarIcon: icon('home-outline') }}
      />
      <Tabs.Screen
        name="transactions"
        options={{ title: 'Transactions', tabBarIcon: icon('swap-vertical-outline') }}
      />
      <Tabs.Screen name="budgets" options={{ title: 'Budgets', tabBarIcon: icon('pie-chart-outline') }} />
      <Tabs.Screen name="goals" options={{ title: 'Objectifs', tabBarIcon: icon('flag-outline') }} />
      <Tabs.Screen name="tools" options={{ title: 'Plus', tabBarIcon: icon('grid-outline') }} />
    </Tabs>
  );
}
