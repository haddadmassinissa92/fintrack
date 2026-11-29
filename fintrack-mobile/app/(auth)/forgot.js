// app/(auth)/forgot.js
//
// Demande de réinitialisation du mot de passe. Le lien reçu par email ouvre
// la page web de FinTrack, où l'on choisit le nouveau mot de passe.

import React, { useState } from 'react';
import { View } from 'react-native';
import { Link } from 'expo-router';
import AuthShell from '../../src/components/AuthShell';
import { Banner, Button, Input } from '../../src/components/ui';
import { useAuth } from '../../src/store/auth';
import { useTheme } from '../../src/theme';

export default function Forgot() {
  const { c } = useTheme();
  const forgotPassword = useAuth((s) => s.forgotPassword);

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Adresse email invalide.');
    setLoading(true);
    setError(null);
    setInfo(null);
    const result = await forgotPassword(email);
    setLoading(false);
    if (result.ok) setInfo(result.message);
    else setError(result.message);
  };

  return (
    <AuthShell
      title="Mot de passe oublié"
      subtitle="Indique ton email : si un compte existe, tu recevras un lien de réinitialisation."
    >
      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <Banner message={error} />
      <Banner message={info} tone="info" />
      <Button title="Envoyer le lien" onPress={submit} loading={loading} />
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <Link href="/login" style={{ color: c.primary, fontSize: 15 }}>
          Retour à la connexion
        </Link>
      </View>
    </AuthShell>
  );
}
