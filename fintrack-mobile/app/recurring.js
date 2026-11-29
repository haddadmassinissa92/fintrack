// app/recurring.js
// Gestion des transactions récurrentes et abonnements : création,
// mise en pause, modification et suppression.

import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { Banner, Button, Card, Chips, Empty, Input, Loading, Segmented } from '../src/components/ui';
import FormModal from '../src/components/FormModal';
import {
  createRecurring,
  fetchCategories,
  fetchRecurring,
  processRecurring,
  removeRecurring,
  toggleRecurring,
  updateRecurring,
} from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useCurrentCurrency } from '../src/hooks/useCurrentCurrency';
import { useTheme } from '../src/theme';
import { formatAmount, formatDate, parseAmount, parseInputDate, toInputDate } from '../src/lib/format';

const FREQUENCIES = [
  { value: 'weekly', label: 'Hebdomadaire' },
  { value: 'monthly', label: 'Mensuelle' },
  { value: 'yearly', label: 'Annuelle' },
];

export default function RecurringScreen() {
  const { c } = useTheme();
  const currency = useCurrentCurrency();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState({ expense: [], income: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, cats] = await Promise.all([fetchRecurring(), fetchCategories()]);
      setItems(list);
      setCategories({ expense: cats.expense || [], income: cats.income || [] });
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
    setForm({ id: null, type: 'dépense', amount: '', category: categories.expense[0] || '', description: '', frequency: 'monthly', date: toInputDate(new Date()) });
  };

  const openEdit = (item) => {
    setFormError(null);
    setForm({
      id: item._id,
      type: item.type,
      amount: String(item.amount),
      category: item.category,
      description: item.description || '',
      frequency: item.frequency,
      date: toInputDate(new Date(item.nextDueDate)),
    });
  };

  const submit = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const amount = parseAmount(form.amount);
      if (!(amount > 0)) throw new Error('Saisis un montant supérieur à 0.');
      if (!form.category) throw new Error('Choisis une catégorie.');
      const date = parseInputDate(form.date);
      if (!date) throw new Error('Date invalide. Format attendu : AAAA-MM-JJ.');
      const body = {
        type: form.type,
        amount,
        category: form.category,
        description: form.description.trim(),
        frequency: form.frequency,
        nextDueDate: date.toISOString(),
      };
      if (form.id) await updateRecurring(form.id, body);
      else await createRecurring({ ...body, startDate: date.toISOString() });
      setForm(null);
      await load();
    } catch (e) {
      setFormError(e.response?.data?.message || e.message || errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (item) => {
    Alert.alert('Supprimer cette récurrence ?', item.description || item.category, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try { await removeRecurring(item._id); await load(); } catch (e) { setError(errMsg(e)); }
      } },
    ]);
  };

  const handleProcess = async () => {
    setSaving(true);
    setError(null);
    try {
      const result = await processRecurring();
      setError(result.message);
      await load();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const categoryOptions = form?.type === 'revenu' ? categories.income : categories.expense;

  return (
    <>
      <Stack.Screen options={{ title: 'Abonnements & récurrences' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      >
        <Banner message={error} tone="info" />
        {loading ? <Loading /> : items.length === 0 ? (
          <Empty title="Aucune récurrence" hint="Ajoute un abonnement, un loyer ou un revenu régulier." />
        ) : items.map((item) => (
          <Card key={item._id} style={{ gap: 9 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{item.description || item.category}</Text>
                <Text style={{ color: c.muted, fontSize: 12 }}>{item.category} · {FREQUENCIES.find((frequency) => frequency.value === item.frequency)?.label}</Text>
              </View>
              <Text style={{ color: item.type === 'revenu' ? c.income : c.expense, fontSize: 15, fontWeight: '800' }}>
                {item.type === 'revenu' ? '+' : '-'}{formatAmount(item.amount, currency)}
              </Text>
            </View>
            <Text style={{ color: c.muted, fontSize: 13 }}>Prochaine échéance : {formatDate(item.nextDueDate)}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: item.active ? c.income : c.muted, fontSize: 13 }}>{item.active ? 'Active' : 'En pause'}</Text>
              <Switch
                value={item.active}
                onValueChange={async () => {
                  try { await toggleRecurring(item._id); await load(); } catch (e) { setError(errMsg(e)); }
                }}
                trackColor={{ false: c.border, true: c.primary }}
                thumbColor="#fff"
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button title="Modifier" variant="ghost" onPress={() => openEdit(item)} style={{ flex: 1 }} />
              <Button title="Supprimer" variant="danger" onPress={() => confirmDelete(item)} style={{ flex: 1 }} />
            </View>
          </Card>
        ))}
        <Button title="Ajouter une récurrence" onPress={openCreate} disabled={loading} />
        <Button title="Actualiser maintenant" variant="ghost" onPress={handleProcess} loading={saving} disabled={loading} />
      </ScrollView>

      <FormModal visible={form !== null} title={form?.id ? 'Modifier la récurrence' : 'Nouvelle récurrence'} onClose={() => setForm(null)}>
        {form ? (
          <>
            <Segmented
              options={[{ value: 'dépense', label: 'Dépense' }, { value: 'revenu', label: 'Revenu' }]}
              value={form.type}
              onChange={(type) => setForm({ ...form, type, category: '' })}
            />
            <Input label={`Montant (${currency})`} value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} keyboardType="decimal-pad" placeholder="0" />
            <Chips label="Catégorie" options={categoryOptions} value={form.category} onChange={(category) => setForm({ ...form, category })} />
            <Chips label="Fréquence" options={FREQUENCIES} value={form.frequency} onChange={(frequency) => setForm({ ...form, frequency })} />
            <Input label="Description" value={form.description} onChangeText={(description) => setForm({ ...form, description })} placeholder="Ex. Abonnement internet" />
            <Input label="Prochaine date" value={form.date} onChangeText={(date) => setForm({ ...form, date })} placeholder="AAAA-MM-JJ" keyboardType="numbers-and-punctuation" />
            <Banner message={formError} />
            <Button title="Enregistrer" onPress={submit} loading={saving} />
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : null}
      </FormModal>
    </>
  );
}
