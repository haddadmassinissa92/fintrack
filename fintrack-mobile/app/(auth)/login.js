// app/(auth)/login.js
//
// Connexion, avec l'étape du code à deux facteurs (2FA) quand elle est activée.

import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Link } from 'expo-router';
import AuthShell from '../../src/components/AuthShell';
import { Banner, Button, Input } from '../../src/components/ui';
import { useAuth } from '../../src/store/auth';
import { useTheme } from '../../src/theme';

export default function Login() {
  const { c } = useTheme();
  const login = useAuth((s) => s.login);
  const verify2FA = useAuth((s) => s.verify2FA);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [preAuthToken, setPreAuthToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submitCredentials = async () => {
    if (!email.trim() || !password) {
      setError('Renseigne ton email et ton mot de passe.');
      return;
    }
    setLoading(true);
    setError(null);
    const result = await login(email, password);
    setLoading(false);
    if (!result.ok) return setError(result.message);
    // Avec le 2FA, la session n'est pas encore ouverte : on demande le code
    if (result.requires2FA) setPreAuthToken(result.preAuthToken);
    // Sinon la session est ouverte : la navigation bascule toute seule
  };

  const submitCode = async () => {
    const cleanCode = code.trim();
    if (!cleanCode) {
      setError('Saisis le code de ton application ou un code de secours.');
      return;
    }
    setLoading(true);
    setError(null);
    const result = await verify2FA(preAuthToken, cleanCode);
    setLoading(false);
    if (!result.ok) setError(result.message);
  };

  if (preAuthToken) {
    return (
      <AuthShell
        title="Vérification en deux étapes"
        subtitle={
          useBackupCode
            ? 'Entre un de tes codes de secours (ex. a1b2-c3d4).'
            : "Entre le code à 6 chiffres de ton application d'authentification."
        }
      >
        <Input
          label={useBackupCode ? 'Code de secours' : 'Code à 6 chiffres'}
          value={code}
          onChangeText={setCode}
          keyboardType={useBackupCode ? 'default' : 'number-pad'}
          autoComplete="one-time-code"
          maxLength={12}
        />
        <Banner message={error} />
        <Button title="Valider" onPress={submitCode} loading={loading} />
        <Button
          title={useBackupCode ? 'Utiliser le code à 6 chiffres' : 'Utiliser un code de secours'}
          variant="ghost"
          onPress={() => {
            setUseBackupCode((v) => !v);
            setCode('');
            setError(null);
          }}
        />
        <Button
          title="Retour"
          variant="ghost"
          onPress={() => {
            setPreAuthToken(null);
            setUseBackupCode(false);
            setCode('');
            setError(null);
          }}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Connexion" subtitle="Retrouve tes comptes, tes budgets et tes objectifs.">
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
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
      />
      <Banner message={error} />
      <Button title="Se connecter" onPress={submitCredentials} loading={loading} />
      <View style={{ alignItems: 'center', gap: 14, marginTop: 8 }}>
        <Link href="/forgot" style={{ color: c.primary, fontSize: 15 }}>
          Mot de passe oublié ?
        </Link>
        <Text style={{ color: c.muted }}>
          Pas encore de compte ?{' '}
          <Link href="/signup" style={{ color: c.primary, fontWeight: '600' }}>
            Créer un compte
          </Link>
        </Text>
      </View>
    </AuthShell>
  );
}
