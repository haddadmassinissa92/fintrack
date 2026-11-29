// app/(tabs)/tools.js
// Centre d'accès aux fonctions avancées : comptes, dettes, récurrences,
// analyses et profil.

import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../../src/components/ui';
import { useTheme } from '../../src/theme';

const ITEMS = [
  { title: 'Portefeuilles & comptes', subtitle: 'Soldes, virements et nouveaux comptes', icon: 'wallet-outline', route: '/accounts' },
  { title: 'Dettes', subtitle: 'Prêts, emprunts et remboursements', icon: 'cash-outline', route: '/debts' },
  { title: 'Abonnements & récurrences', subtitle: 'Échéances et transactions automatiques', icon: 'repeat-outline', route: '/recurring' },
  { title: 'Analyses & rapports', subtitle: 'Comparaisons mensuelles et bilan annuel', icon: 'analytics-outline', route: '/analytics' },
  { title: 'Profil & paramètres', subtitle: 'Devise, sécurité et compte', icon: 'person-outline', route: '/profile' },
];

export default function ToolsScreen() {
  const { c } = useTheme();
  const router = useRouter();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ color: c.text, fontSize: 22, fontWeight: '800', marginBottom: 4 }}>Plus d’outils</Text>
      {ITEMS.map((item) => (
        <Pressable
          key={item.route}
          onPress={() => router.push(item.route)}
          accessibilityRole="button"
          style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
        >
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={item.icon} size={22} color={c.primaryText} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{item.title}</Text>
              <Text style={{ color: c.muted, fontSize: 13 }}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={c.muted} />
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  );
}
