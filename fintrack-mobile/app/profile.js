// app/profile.js
//
// Centre des paramètres du compte : profil, sécurité, apparence, données
// et personnes autorisées à consulter le compte.

import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, Input } from '../src/components/ui';
import FormModal from '../src/components/FormModal';
import { useAuth } from '../src/store/auth';
import { useAccountStore } from '../src/store/account';
import { useTheme } from '../src/theme';
import { API_URL, PRIVACY_URL } from '../src/config';

function Line({ label, value }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ color: c.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 16 }}>{value}</Text>
    </View>
  );
}

function SettingsLink({ title, subtitle, icon, route }) {
  const { c } = useTheme();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(route)}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.inputBg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={20} color={c.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: c.muted, fontSize: 12 }}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  );
}

export default function Profile() {
  const { c } = useTheme();
  const user = useAuth((s) => s.user);
  const activeAccount = useAccountStore((s) => s.activeAccount);
  const logout = useAuth((s) => s.logout);
  const deleteAccount = useAuth((s) => s.deleteAccount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const confirmLogout = () => {
    Alert.alert('Se déconnecter ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', onPress: async () => { setBusy(true); await logout(); } },
    ]);
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Supprimer ton compte ?',
      'Tes transactions, budgets, objectifs et comptes seront supprimés définitivement. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Continuer', style: 'destructive', onPress: () => setDeleteConfirmOpen(true) },
      ],
    );
  };

  const submitDeleteAccount = async () => {
    if (deleteConfirmText !== user?.username) {
      setError("Le nom d'utilisateur ne correspond pas.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await deleteAccount();
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    setDeleteConfirmOpen(false);
    setDeleteConfirmText('');
  };

  let host = API_URL;
  try { host = new URL(API_URL).host; } catch {}

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Card style={{ gap: 14 }}>
        {activeAccount?.isShared ? (
          <Line label="Compte actuellement consulté" value={`Compte de ${activeAccount.username}`} />
        ) : null}
        <Line label="Nom d'utilisateur" value={user?.username || '—'} />
        <Line label="Email" value={user?.email || '—'} />
        <Line label="Devise" value={user?.currency || 'DZD'} />
        <Line label="Double authentification" value={user?.twoFactorEnabled ? 'Activée' : 'Désactivée'} />
      </Card>

      <Card style={{ gap: 18 }}>
        <SettingsLink title="Modifier mon profil" subtitle="Nom d'utilisateur et adresse email" icon="person-outline" route="/settings-profile" />
        <SettingsLink title="Sécurité" subtitle="Mot de passe et double authentification" icon="shield-checkmark-outline" route="/settings-security" />
        <SettingsLink title="Préférences" subtitle="Thème, devise, notifications et export" icon="options-outline" route="/settings-preferences" />
        <SettingsLink title="Catégories" subtitle="Créer, renommer et supprimer des catégories" icon="pricetags-outline" route="/settings-categories" />
        <SettingsLink title="Partage du compte" subtitle="Inviter ou retirer une personne de confiance" icon="people-outline" route="/settings-sharing" />
      </Card>

      <Banner message={error} />

      <Button title="Se déconnecter" variant="ghost" onPress={confirmLogout} disabled={busy} />
      {PRIVACY_URL ? <Button title="Politique de confidentialité" variant="ghost" onPress={() => Linking.openURL(PRIVACY_URL)} /> : null}
      <Button title="Supprimer mon compte" variant="danger" onPress={confirmDeleteAccount} disabled={busy} />
      <FormModal
        visible={deleteConfirmOpen}
        title="Confirmer la suppression du compte"
        onClose={() => {
          if (!busy) {
            setDeleteConfirmOpen(false);
            setDeleteConfirmText('');
          }
        }}
      >
        <Text style={{ color: c.muted, lineHeight: 20 }}>
          Pour confirmer la suppression définitive, saisis ton nom d'utilisateur : {user?.username}
        </Text>
        {activeAccount?.isShared ? (
          <Text style={{ color: c.warn, lineHeight: 20 }}>
            Cela supprimera uniquement ton compte personnel FinTrack, pas celui de {activeAccount.username}.
          </Text>
        ) : null}
        <Input
          label="Nom d'utilisateur"
          value={deleteConfirmText}
          onChangeText={setDeleteConfirmText}
          autoCapitalize="none"
        />
        <Banner message={error} />
        <Button
          title="Supprimer définitivement"
          variant="danger"
          onPress={submitDeleteAccount}
          loading={busy}
          disabled={busy}
        />
        <Button
          title="Annuler"
          variant="ghost"
          onPress={() => {
            setDeleteConfirmOpen(false);
            setDeleteConfirmText('');
          }}
          disabled={busy}
        />
      </FormModal>

      <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center', marginTop: 8 }}>
        FinTrack {Constants.expoConfig?.version || ''} · serveur {host}
      </Text>
    </ScrollView>
  );
}
