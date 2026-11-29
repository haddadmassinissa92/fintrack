// src/components/AuthShell.js
//
// Cadre commun des écrans de connexion : titre, zone qui défile et clavier
// qui ne cache pas les champs.

import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

export default function AuthShell({ title, subtitle, children }) {
  const { c } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ gap: 6, marginBottom: 8 }}>
            <Text style={{ color: c.primary, fontSize: 30, fontWeight: '800' }}>FinTrack</Text>
            <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{title}</Text>
            {subtitle ? <Text style={{ color: c.muted, fontSize: 14 }}>{subtitle}</Text> : null}
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
