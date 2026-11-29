// app/transaction.js
//
// Ajout ou modification d'une transaction (écran modal). En modification,
// la transaction arrive dans le paramètre "tx" (JSON) ; il n'existe pas de
// route "GET /transactions/:id" côté serveur.

import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Banner, Button, Chips, Input, Loading, Segmented } from '../src/components/ui';
import {
  createTransaction,
  deleteTransaction,
  fetchCategories,
  fetchWallets,
  updateTransaction,
} from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useCurrentCurrency } from '../src/hooks/useCurrentCurrency';
import { useTheme } from '../src/theme';
import { parseAmount, parseInputDate, toInputDate } from '../src/lib/format';

const TYPES = [
  { value: 'dépense', label: 'Dépense' },
  { value: 'revenu', label: 'Revenu' },
  { value: 'transfert', label: 'Virement' },
];

export default function TransactionForm() {
  const { c } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const currency = useCurrentCurrency();

  const editing = useMemo(() => {
    try {
      return params.tx ? JSON.parse(String(params.tx)) : null;
    } catch {
      return null;
    }
  }, [params.tx]);

  const [type, setType] = useState(editing?.type || 'dépense');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [category, setCategory] = useState(editing && editing.type !== 'transfert' ? editing.category : '');
  const [description, setDescription] = useState(editing?.description || '');
  const [dateText, setDateText] = useState(toInputDate(editing ? new Date(editing.date) : new Date()));
  const [walletId, setWalletId] = useState(editing?.wallet?._id || null);
  const [toWalletId, setToWalletId] = useState(editing?.toWallet?._id || null);

  const [categories, setCategories] = useState({ expense: [], income: [] });
  const [wallets, setWallets] = useState([]);
  const [loadingLists, setLoadingLists] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Charge les catégories et les comptes proposés dans le formulaire
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cats, wals] = await Promise.all([fetchCategories(), fetchWallets()]);
        if (!active) return;
        setCategories({ expense: cats.expense || [], income: cats.income || [] });
        setWallets(wals);
        // Nouvelle transaction : on propose le compte par défaut
        if (!editing) {
          const def = wals.find((w) => w.isDefault) || wals[0];
          if (def) setWalletId(def._id);
        }
      } catch (e) {
        if (active) setError(errMsg(e));
      } finally {
        if (active) setLoadingLists(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editing]);

  const categoryOptions = type === 'revenu' ? categories.income : categories.expense;

  const changeType = (next) => {
    setType(next);
    // La catégorie d'une dépense n'existe pas forcément pour un revenu
    setCategory('');
    setError(null);
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const save = async () => {
    const value = parseAmount(amount);
    if (!(value > 0)) return setError('Saisis un montant supérieur à 0.');
    const date = parseInputDate(dateText);
    if (!date) return setError('Date invalide. Format attendu : AAAA-MM-JJ (ex. 2026-09-12).');

    const body = {
      type,
      amount: value,
      description: description.trim(),
      date: date.toISOString(),
    };

    if (type === 'transfert') {
      if (!walletId || !toWalletId) return setError('Choisis le compte source et le compte destination.');
      if (walletId === toWalletId) return setError('Les deux comptes doivent être différents.');
      body.wallet = walletId;
      body.toWallet = toWalletId;
      body.category = 'Virement interne';
    } else {
      if (!category) return setError('Choisis une catégorie.');
      body.category = category;
      if (walletId) body.wallet = walletId;
      // En modification, on retire un éventuel compte destination d'un ancien virement
      if (editing) body.toWallet = null;
    }

    setSaving(true);
    setError(null);
    try {
      if (editing) await updateTransaction(editing._id, body);
      else await createTransaction(body);
      goBack();
    } catch (e) {
      setError(errMsg(e));
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert('Supprimer cette transaction ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await deleteTransaction(editing._id);
            goBack();
          } catch (e) {
            setError(errMsg(e));
            setSaving(false);
          }
        },
      },
    ]);
  };

  const walletOptions = wallets.map((w) => ({ value: w._id, label: w.name }));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: editing ? 'Modifier la transaction' : 'Nouvelle transaction' }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Segmented options={TYPES} value={type} onChange={changeType} />

        <Input
          label={`Montant (${currency})`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
        />

        {loadingLists ? (
          <Loading />
        ) : type === 'transfert' ? (
          <>
            <Chips label="Depuis le compte" options={walletOptions} value={walletId} onChange={setWalletId} />
            <Chips label="Vers le compte" options={walletOptions} value={toWalletId} onChange={setToWalletId} />
          </>
        ) : (
          <>
            <Chips label="Catégorie" options={categoryOptions} value={category} onChange={setCategory} />
            {walletOptions.length > 0 && (
              <Chips label="Compte" options={walletOptions} value={walletId} onChange={setWalletId} />
            )}
          </>
        )}

        <Input
          label="Description (facultatif)"
          value={description}
          onChangeText={setDescription}
          autoCapitalize="sentences"
          placeholder="Ex. courses du marché"
        />

        <View style={{ gap: 8 }}>
          <Input
            label="Date"
            value={dateText}
            onChangeText={setDateText}
            keyboardType="numbers-and-punctuation"
            placeholder="AAAA-MM-JJ"
            hint="Format AAAA-MM-JJ, par exemple 2026-09-12."
          />
          <Button title="Aujourd'hui" variant="ghost" onPress={() => setDateText(toInputDate(new Date()))} />
        </View>

        <Banner message={error} />

        <Button title={editing ? 'Enregistrer' : 'Ajouter'} onPress={save} loading={saving} />
        {editing ? <Button title="Supprimer" variant="danger" onPress={confirmDelete} disabled={saving} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
