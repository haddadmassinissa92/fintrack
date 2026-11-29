// app/settings-profile.js
// Modification du nom d'utilisateur et de l'adresse email.

import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Banner, Button, Input } from '../src/components/ui';
import { updateProfile } from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useAuth } from '../src/store/auth';
import { useTheme } from '../src/theme';

export default function SettingsProfile() {
  const { c } = useTheme();
  const router = useRouter();
  const user = useAuth((state) => state.user);
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setError(null);
    setSuccess(null);
    if (!username.trim() || !email.trim()) {
      setError("Le nom d'utilisateur et l'adresse email sont obligatoires.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Saisis une adresse email valide.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateProfile({ username: username.trim(), email: email.trim().toLowerCase() });
      useAuth.setState((state) => ({ user: { ...state.user, ...updated } }));
      setSuccess('Profil enregistré avec succès.');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen
        options={{
          title: 'Modifier le profil',
          headerShown: true,
          headerStyle: { backgroundColor: c.card },
          headerTintColor: c.text,
          headerTitleStyle: { color: c.text },
          headerShadowVisible: false,
        }}
      />
      <Input label="Nom d'utilisateur" value={username} onChangeText={setUsername} autoCapitalize="none" />
      <Input label="Adresse email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Banner message={error} />
      <Banner message={success} tone="info" />
      <Button title="Enregistrer le profil" onPress={submit} loading={saving} />
      <Button title="Annuler" variant="ghost" onPress={() => router.back()} disabled={saving} />
    </ScrollView>
  );
}
