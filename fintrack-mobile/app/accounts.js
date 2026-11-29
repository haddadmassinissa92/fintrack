// app/accounts.js
// Gestion des comptes financiers : solde, création, modification, suppression
// et virement interne entre deux portefeuilles.

import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, Chips, Empty, Input, Loading, Segmented } from '../src/components/ui';
import FormModal from '../src/components/FormModal';
import {
  createWallet,
  fetchWallets,
  removeWallet,
  transferBetweenWallets,
  updateWallet,
} from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useCurrentCurrency } from '../src/hooks/useCurrentCurrency';
import { useTheme } from '../src/theme';
import { formatAmount, parseAmount } from '../src/lib/format';

const WALLET_TYPES = [
  { value: 'courant', label: 'Compte courant' },
  { value: 'épargne', label: 'Épargne' },
  { value: 'cash', label: 'Espèces' },
  { value: 'investissement', label: 'Investissement' },
];

const COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4', '#64748b'];

export default function AccountsScreen() {
  const { c } = useTheme();
  const currency = useCurrentCurrency();
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setWallets(await fetchWallets());
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openCreate = () => {
    setFormError(null);
    setForm({ mode: 'wallet', wallet: null, name: '', type: 'courant', initialBalance: '', color: COLORS[0] });
  };

  const openEdit = (wallet) => {
    setFormError(null);
    setForm({
      mode: 'wallet',
      wallet,
      name: wallet.name,
      type: wallet.type || 'courant',
      initialBalance: String(wallet.initialBalance ?? 0),
      color: wallet.color || COLORS[0],
    });
  };

  const openTransfer = () => {
    setFormError(null);
    setForm({
      mode: 'transfer',
      fromWalletId: wallets.find((wallet) => wallet.isDefault)?._id || wallets[0]?._id || '',
      toWalletId: wallets.find((wallet) => !wallet.isDefault)?._id || '',
      amount: '',
      description: '',
    });
  };

  const submit = async () => {
    setSaving(true);
    setFormError(null);
    try {
      if (form.mode === 'transfer') {
        const amount = parseAmount(form.amount);
        if (!form.fromWalletId || !form.toWalletId) throw new Error('Choisis les deux comptes.');
        if (form.fromWalletId === form.toWalletId) throw new Error('Les deux comptes doivent être différents.');
        if (!(amount > 0)) throw new Error('Saisis un montant supérieur à 0.');
        await transferBetweenWallets({
          fromWalletId: form.fromWalletId,
          toWalletId: form.toWalletId,
          amount,
          description: form.description.trim(),
        });
      } else {
        if (!form.name.trim()) throw new Error('Saisis un nom de compte.');
        const body = {
          name: form.name.trim(),
          type: form.type,
          initialBalance: parseAmount(form.initialBalance) || 0,
          color: form.color,
          icon: 'Wallet',
        };
        if (form.wallet) await updateWallet(form.wallet._id, body);
        else await createWallet(body);
      }
      setForm(null);
      await load();
    } catch (e) {
      setFormError(e.response?.data?.message || e.message || errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (wallet) => {
    if (wallet.isDefault) {
      Alert.alert('Compte principal', 'Impossible de supprimer le compte principal par défaut.');
      return;
    }
    Alert.alert('Supprimer ce compte ?', 'Ses transactions seront réassignées au compte principal.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeWallet(wallet._id);
            setForm(null);
            await load();
          } catch (e) {
            setFormError(errMsg(e));
          }
        },
      },
    ]);
  };

  const walletOptions = wallets.map((wallet) => ({ value: wallet._id, label: wallet.name }));

  return (
    <>
      <Stack.Screen options={{ title: 'Portefeuilles & comptes' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      >
        <Banner message={error} />
        {loading ? <Loading /> : wallets.length === 0 ? (
          <Empty title="Aucun compte" hint="Ajoute un portefeuille pour organiser ton argent." />
        ) : (
          wallets.map((wallet) => (
            <Pressable key={wallet._id} onPress={() => openEdit(wallet)} accessibilityRole="button">
              <Card style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: wallet.color || c.primary, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="wallet-outline" size={21} color="#fff" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{wallet.name}</Text>
                    <Text style={{ color: c.muted, fontSize: 12 }}>
                      {wallet.isDefault ? 'Compte principal' : WALLET_TYPES.find((type) => type.value === wallet.type)?.label || wallet.type}
                    </Text>
                  </View>
                  <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>{formatAmount(wallet.balance, currency)}</Text>
                </View>
              </Card>
            </Pressable>
          ))
        )}
        <View style={{ gap: 10, marginTop: 4 }}>
          <Button title="Virement interne" onPress={openTransfer} disabled={loading || wallets.length < 2} />
          <Button title="Nouvel compte" variant="ghost" onPress={openCreate} disabled={loading} />
        </View>
      </ScrollView>

      <FormModal
        visible={form !== null}
        title={form?.mode === 'transfer' ? 'Virement interne' : form?.wallet ? 'Modifier le compte' : 'Nouveau compte'}
        onClose={() => setForm(null)}
      >
        {form?.mode === 'transfer' ? (
          <>
            <Chips label="Depuis le compte" options={walletOptions} value={form.fromWalletId} onChange={(fromWalletId) => setForm({ ...form, fromWalletId })} />
            <Chips label="Vers le compte" options={walletOptions} value={form.toWalletId} onChange={(toWalletId) => setForm({ ...form, toWalletId })} />
            <Input label={`Montant (${currency})`} value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} keyboardType="decimal-pad" placeholder="0" />
            <Input label="Description (facultatif)" value={form.description} onChangeText={(description) => setForm({ ...form, description })} placeholder="Ex. Épargne du mois" />
            <Banner message={formError} />
            <Button title="Effectuer le virement" onPress={submit} loading={saving} />
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : form ? (
          <>
            <Input label="Nom du compte" value={form.name} onChangeText={(name) => setForm({ ...form, name })} placeholder="Ex. Livret épargne" />
            <Segmented options={WALLET_TYPES} value={form.type} onChange={(type) => setForm({ ...form, type })} />
            <Input label={`Solde initial (${currency})`} value={form.initialBalance} onChangeText={(initialBalance) => setForm({ ...form, initialBalance })} keyboardType="decimal-pad" placeholder="0" />
            <Chips
              label="Couleur"
              options={COLORS.map((color) => ({ value: color, label: ' ' }))}
              value={form.color}
              onChange={(color) => setForm({ ...form, color })}
            />
            <Banner message={formError} />
            <Button title={form.wallet ? 'Enregistrer' : 'Créer le compte'} onPress={submit} loading={saving} />
            {form.wallet ? <Button title="Supprimer ce compte" variant="danger" onPress={() => confirmDelete(form.wallet)} disabled={saving} /> : null}
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : null}
      </FormModal>
    </>
  );
}
