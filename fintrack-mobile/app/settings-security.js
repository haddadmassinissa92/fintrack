// app/settings-security.js
// Mot de passe, activation/désactivation de la double authentification.

import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Banner, Button, Card, Input } from '../src/components/ui';
import FormModal from '../src/components/FormModal';
import { disableTwoFactor, enableTwoFactor, setupTwoFactor, updatePassword } from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useAuth } from '../src/store/auth';
import { useAccountStore } from '../src/store/account';
import { useTheme } from '../src/theme';

export default function SettingsSecurity() {
  const { c } = useTheme();
  const router = useRouter();
  const user = useAuth((state) => state.user);
  const isViewingSharedAccount = useAccountStore((state) => state.activeAccount?.isShared);
  const logoutLocal = useAuth((state) => state.logoutLocal);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [setup, setSetup] = useState(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [backupCodes, setBackupCodes] = useState([]);
  const [twoFactorError, setTwoFactorError] = useState(null);
  const [twoFactorSaving, setTwoFactorSaving] = useState(false);
  const [disableForm, setDisableForm] = useState(null);

  const changePassword = async () => {
    setPasswordError(null);
    if (!currentPassword || !newPassword || !confirmPassword) {
      return setPasswordError('Renseigne les trois champs du mot de passe.');
    }
    if (newPassword.length < 6) return setPasswordError('Le nouveau mot de passe doit contenir au moins 6 caractères.');
    if (newPassword !== confirmPassword) return setPasswordError('Les deux nouveaux mots de passe ne correspondent pas.');
    setPasswordSaving(true);
    try {
      const result = await updatePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert(
        'Mot de passe modifié',
        'Pour renouveler ta session mobile en toute sécurité, reconnecte-toi avec ton nouveau mot de passe.',
        [{ text: 'Continuer', onPress: async () => {
          await logoutLocal();
          router.replace('/login');
        } }],
      );
    } catch (e) {
      setPasswordError(errMsg(e));
    } finally {
      setPasswordSaving(false);
    }
  };

  const beginSetup = async () => {
    setTwoFactorError(null);
    setTwoFactorSaving(true);
    try {
      setSetup(await setupTwoFactor());
    } catch (e) {
      setTwoFactorError(errMsg(e));
    } finally {
      setTwoFactorSaving(false);
    }
  };

  const activateTwoFactor = async () => {
    setTwoFactorError(null);
    setTwoFactorSaving(true);
    try {
      const result = await enableTwoFactor(twoFactorCode.trim());
      setBackupCodes(result.backupCodes || []);
      useAuth.setState((state) => ({ user: { ...state.user, twoFactorEnabled: true } }));
      setSetup(null);
      setTwoFactorCode('');
      Alert.alert(
        'Double authentification activée',
        'Enregistre tes codes de secours dans un endroit sûr. Ils ne seront plus affichés après avoir quitté cet écran.',
      );
    } catch (e) {
      setTwoFactorError(errMsg(e));
    } finally {
      setTwoFactorSaving(false);
    }
  };

  const disable = () => {
    setTwoFactorError(null);
    setDisableForm({ password: '', token: '' });
  };

  const submitDisable = async () => {
    setTwoFactorSaving(true);
    setTwoFactorError(null);
    try {
      await disableTwoFactor({ password: disableForm.password, token: disableForm.token });
      useAuth.setState((state) => ({ user: { ...state.user, twoFactorEnabled: false } }));
      setBackupCodes([]);
      setDisableForm(null);
    } catch (e) {
      setTwoFactorError(errMsg(e));
    } finally {
      setTwoFactorSaving(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Stack.Screen
        options={{
          title: 'Sécurité',
          headerShown: true,
          headerStyle: { backgroundColor: c.card },
          headerTintColor: c.text,
          headerTitleStyle: { color: c.text },
          headerShadowVisible: false,
        }}
      />
      {isViewingSharedAccount ? (
        <Text style={{ color: c.muted, paddingHorizontal: 16, paddingTop: 12, lineHeight: 20 }}>
          Ces réglages de sécurité concernent ton compte personnel, pas le compte partagé actuellement consulté.
        </Text>
      ) : null}
      <Card style={{ gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Changer le mot de passe</Text>
        <Input label="Mot de passe actuel" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
        <Input label="Nouveau mot de passe" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
        <Input label="Confirmer le nouveau mot de passe" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
        <Banner message={passwordError} />
        <Button title="Modifier le mot de passe" onPress={changePassword} loading={passwordSaving} />
      </Card>

      <Card style={{ gap: 12 }}>
        <View>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Double authentification</Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>
            {user?.twoFactorEnabled ? 'Activée sur ton compte' : 'Ajoute une protection supplémentaire lors de la connexion.'}
          </Text>
        </View>
        <Banner message={twoFactorError} />

        {backupCodes.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={{ color: c.income, fontWeight: '700' }}>Conserve ces codes de secours :</Text>
            {backupCodes.map((code) => (
              <Text key={code} selectable style={{ color: c.text, fontFamily: 'monospace' }}>{code}</Text>
            ))}
          </View>
        ) : null}

        {!user?.twoFactorEnabled && !setup ? (
          <Button title="Configurer la double authentification" onPress={beginSetup} loading={twoFactorSaving} />
        ) : !user?.twoFactorEnabled && setup ? (
          <>
            <Text style={{ color: c.muted, fontSize: 13 }}>Entre cette clé dans Google Authenticator ou Authy :</Text>
            <Text selectable style={{ color: c.text, fontWeight: '700' }}>{setup.secret}</Text>
            <Input label="Code à 6 chiffres" value={twoFactorCode} onChangeText={setTwoFactorCode} keyboardType="number-pad" maxLength={6} />
            <Button title="Activer la double authentification" onPress={activateTwoFactor} loading={twoFactorSaving} />
            <Button title="Annuler" variant="ghost" onPress={() => setSetup(null)} disabled={twoFactorSaving} />
          </>
        ) : (
          <Button title="Désactiver la double authentification" variant="danger" onPress={disable} loading={twoFactorSaving} />
        )}
      </Card>

      <FormModal
        visible={disableForm !== null}
        title="Désactiver la double authentification"
        onClose={() => setDisableForm(null)}
      >
        {disableForm ? (
          <>
            <Input
              label="Mot de passe"
              value={disableForm.password}
              onChangeText={(password) => setDisableForm({ ...disableForm, password })}
              secureTextEntry
            />
            <Input
              label="Code 2FA ou code de secours"
              value={disableForm.token}
              onChangeText={(token) => setDisableForm({ ...disableForm, token })}
              autoCapitalize="none"
            />
            <Banner message={twoFactorError} />
            <Button title="Désactiver" variant="danger" onPress={submitDisable} loading={twoFactorSaving} />
            <Button title="Annuler" variant="ghost" onPress={() => setDisableForm(null)} disabled={twoFactorSaving} />
          </>
        ) : null}
      </FormModal>
    </ScrollView>
  );
}
