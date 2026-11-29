// app/(auth)/signup.js

import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Link } from 'expo-router';
import AuthShell from '../../src/components/AuthShell';
import { Banner, Button, Input } from '../../src/components/ui';
import { useAuth } from '../../src/store/auth';
import { useTheme } from '../../src/theme';

export default function Signup() {
  const { c } = useTheme();
  const signup = useAuth((s) => s.signup);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    // Mêmes règles que le serveur : on évite un aller-retour pour rien
    if (username.trim().length < 3) return setError("Le nom d'utilisateur doit faire au moins 3 caractères.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Adresse email invalide.');
    if (password.length < 6) return setError('Le mot de passe doit faire au moins 6 caractères.');

    setLoading(true);
    setError(null);
    const result = await signup(username, email, password);
    setLoading(false);
    if (!result.ok) setError(result.message);
    // Succès : la session est ouverte, la navigation bascule toute seule
  };

  return (
    <AuthShell title="Créer un compte" subtitle="Quelques secondes pour commencer à suivre tes finances.">
      <Input label="Nom d'utilisateur" value={username} onChangeText={setUsername} autoComplete="username" />
      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <Input
        label="Mot de passe"
        hint="6 caractères minimum"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Banner message={error} />
      <Button title="Créer mon compte" onPress={submit} loading={loading} />
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <Text style={{ color: c.muted }}>
          Déjà un compte ?{' '}
          <Link href="/login" style={{ color: c.primary, fontWeight: '600' }}>
            Se connecter
          </Link>
        </Text>
      </View>
    </AuthShell>
  );
}
