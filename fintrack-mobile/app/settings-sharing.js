// app/settings-sharing.js
// Affichage des comptes partagés et invitations d'une personne de confiance.

import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { Banner, Button, Card, Empty, Input, Loading } from '../src/components/ui';
import {
  createAccountShare,
  fetchSharedAccounts,
  previewAccountMember,
  removeAccountShare,
} from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useTheme } from '../src/theme';
import { useAccountStore } from '../src/store/account';

export default function SettingsSharing() {
  const { c } = useTheme();
  const router = useRouter();
  const activeAccount = useAccountStore((state) => state.activeAccount);
  const switching = useAccountStore((state) => state.switching);
  const switchAccount = useAccountStore((state) => state.switchAccount);
  const usePersonalAccount = useAccountStore((state) => state.usePersonalAccount);
  const [accounts, setAccounts] = useState({ sharedByMe: [], sharedWithMe: [] });
  const [email, setEmail] = useState('');
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const load = useCallback(async () => {
    try {
      setAccounts(await fetchSharedAccounts());
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const previewMember = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    setPreview(null);
    try {
      setPreview(await previewAccountMember(email.trim()));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const shareAccount = async () => {
    setSaving(true);
    setError(null);
    try {
      await createAccountShare({ email: email.trim() });
      setEmail('');
      setPreview(null);
      setSuccess('Le compte a été partagé avec cette personne.');
      await load();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const removeShare = (item) => {
    Alert.alert('Retirer ce partage ?', item.member?.username || item.owner?.username || 'Cette personne', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: async () => {
        setSaving(true);
        setError(null);
        try {
          await removeAccountShare(item._id);
          if (!item.member && activeAccount?.ownerId === item.owner?._id) {
            usePersonalAccount();
          }
          await load();
        } catch (e) {
          setError(errMsg(e));
        } finally {
          setSaving(false);
        }
      } },
    ]);
  };

  const openSharedAccount = async (ownerId) => {
    setSaving(true);
    setError(null);
    try {
      await switchAccount(ownerId);
      router.replace('/');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const openPersonalAccount = () => {
    usePersonalAccount();
    router.replace('/');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
    >
      <Stack.Screen
        options={{
          title: 'Partage du compte',
          headerShown: true,
          headerStyle: { backgroundColor: c.card },
          headerTintColor: c.text,
          headerTitleStyle: { color: c.text },
          headerShadowVisible: false,
        }}
      />
      <Banner message={error} />
      <Banner message={success} tone="info" />

      <Card style={{ gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Compte actuellement consulté</Text>
        <Text style={{ color: c.muted }}>
          {activeAccount?.isShared
            ? `Compte de ${activeAccount.username} · ${activeAccount.currency}`
            : 'Ton compte personnel'}
        </Text>
        {activeAccount?.isShared ? (
          <Button title="Revenir à mon compte" variant="ghost" onPress={openPersonalAccount} disabled={switching || saving} />
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Partager avec une personne</Text>
        <Text style={{ color: c.muted, lineHeight: 20 }}>
          Cette personne pourra consulter et modifier les données du compte. Vérifie soigneusement son identité avant de confirmer ; tu peux révoquer son accès à tout moment.
        </Text>
        <Input label="Adresse email" value={email} onChangeText={(value) => { setEmail(value); setPreview(null); }} keyboardType="email-address" autoCapitalize="none" />
        {!preview ? (
          <Button title="Vérifier cette personne" variant="ghost" onPress={previewMember} loading={saving} />
        ) : (
          <>
            <Text style={{ color: c.income, fontWeight: '700' }}>{preview.username} · {preview.emailMasked}</Text>
            <Button title="Confirmer le partage" onPress={shareAccount} loading={saving} />
            <Button title="Annuler" variant="ghost" onPress={() => setPreview(null)} />
          </>
        )}
      </Card>

      {loading ? <Loading /> : (
        <>
          <Card style={{ gap: 8 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>J’ai partagé mon compte avec</Text>
            {accounts.sharedByMe.length === 0 ? <Text style={{ color: c.muted }}>Aucun partage actif.</Text> : accounts.sharedByMe.map((item) => (
              <View key={item._id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontWeight: '600' }}>{item.member.username}</Text>
                  <Text style={{ color: c.muted, fontSize: 12 }}>{item.member.emailMasked}</Text>
                </View>
                <Button title="Retirer" variant="danger" onPress={() => removeShare(item)} style={{ minHeight: 38, paddingVertical: 8 }} />
              </View>
            ))}
          </Card>

          <Card style={{ gap: 8 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Comptes partagés avec moi</Text>
            {accounts.sharedWithMe.length === 0 ? <Text style={{ color: c.muted }}>Aucun compte partagé.</Text> : accounts.sharedWithMe.map((item) => (
              <View key={item._id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8 }}>
                <Text style={{ color: c.text, flex: 1, fontWeight: '600' }}>{item.owner.username}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={activeAccount?.ownerId === item.owner._id ? 'Actif' : 'Consulter'}
                    variant={activeAccount?.ownerId === item.owner._id ? 'ghost' : 'primary'}
                    onPress={() => openSharedAccount(item.owner._id)}
                    disabled={switching || saving || activeAccount?.ownerId === item.owner._id}
                    style={{ minHeight: 38, paddingVertical: 8, paddingHorizontal: 10 }}
                  />
                  <Button title="Quitter" variant="danger" onPress={() => removeShare(item)} disabled={saving} style={{ minHeight: 38, paddingVertical: 8, paddingHorizontal: 10 }} />
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
    </ScrollView>
  );
}
