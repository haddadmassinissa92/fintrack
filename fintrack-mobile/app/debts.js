// app/debts.js
// Gestion des dettes : argent que l'on doit ou que l'on nous doit,
// suivi du reste dû et ajout ou annulation de remboursements.

import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, Empty, Input, Loading, ProgressBar, Segmented } from '../src/components/ui';
import FormModal from '../src/components/FormModal';
import { addDebtPayment, createDebt, fetchDebts, removeDebt } from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useCurrentCurrency } from '../src/hooks/useCurrentCurrency';
import { useTheme } from '../src/theme';
import { formatAmount, parseAmount, parseInputDate, toInputDate } from '../src/lib/format';

export default function DebtsScreen() {
  const { c } = useTheme();
  const currency = useCurrentCurrency();
  const [debts, setDebts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setDebts(await fetchDebts());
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
    setForm({ mode: 'create', person: '', direction: 'owed_to_me', amount: '', dueDate: '', note: '' });
  };

  const openPayment = (debt) => {
    setFormError(null);
    setForm({ mode: 'payment', debt, amount: '', date: toInputDate(new Date()) });
  };

  const submit = async () => {
    setSaving(true);
    setFormError(null);
    try {
      if (form.mode === 'create') {
        const amount = parseAmount(form.amount);
        if (!form.person.trim()) throw new Error('Indique le nom de la personne.');
        if (!(amount > 0)) throw new Error('Saisis un montant supérieur à 0.');
        let dueDate = null;
        if (form.dueDate.trim()) {
          const parsed = parseInputDate(form.dueDate);
          if (!parsed) throw new Error('Date invalide. Format attendu : AAAA-MM-JJ.');
          dueDate = parsed.toISOString();
        }
        await createDebt({ person: form.person.trim(), direction: form.direction, amount, dueDate, note: form.note.trim() });
      } else {
        const amount = parseAmount(form.amount);
        if (!(amount > 0)) throw new Error('Saisis un montant supérieur à 0.');
        await addDebtPayment(form.debt._id, { amount });
      }
      setForm(null);
      await load();
    } catch (e) {
      setFormError(e.response?.data?.message || e.message || errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (debt) => {
    Alert.alert('Supprimer cette dette ?', debt.person, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try { await removeDebt(debt._id); await load(); } catch (e) { setError(errMsg(e)); }
      } },
    ]);
  };

  const oweMeTotal = debts.filter((debt) => debt.direction === 'owed_to_me').reduce((sum, debt) => sum + Number(debt.amount) - Number(debt.paidAmount || 0), 0);
  const iOweTotal = debts.filter((debt) => debt.direction === 'i_owe').reduce((sum, debt) => sum + Number(debt.amount) - Number(debt.paidAmount || 0), 0);

  return (
    <>
      <Stack.Screen options={{ title: 'Dettes' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      >
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: c.muted, fontSize: 12 }}>On me doit</Text>
            <Text style={{ color: c.income, fontSize: 17, fontWeight: '800' }}>{formatAmount(oweMeTotal, currency)}</Text>
          </Card>
          <Card style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: c.muted, fontSize: 12 }}>Je dois</Text>
            <Text style={{ color: c.expense, fontSize: 17, fontWeight: '800' }}>{formatAmount(iOweTotal, currency)}</Text>
          </Card>
        </View>
        <Banner message={error} />
        {loading ? <Loading /> : debts.length === 0 ? (
          <Empty title="Aucune dette" hint="Ajoute une dette ou un prêt pour suivre son remboursement." />
        ) : debts.map((debt) => {
          const paid = Number(debt.paidAmount || 0);
          const remaining = Math.max(0, Number(debt.amount) - paid);
          const ratio = debt.amount > 0 ? paid / debt.amount : 0;
          const iOwe = debt.direction === 'i_owe';
          return (
            <Card key={debt._id} style={{ gap: 9 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{debt.person}</Text>
                  <Text style={{ color: iOwe ? c.expense : c.income, fontSize: 12 }}>
                    {iOwe ? 'Tu dois' : 'On te doit'} · {formatAmount(debt.amount, currency)}
                  </Text>
                </View>
                <Pressable onPress={() => confirmDelete(debt)} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Supprimer la dette de ${debt.person}`}>
                  <Ionicons name="trash-outline" size={20} color={c.muted} />
                </Pressable>
              </View>
              <ProgressBar ratio={ratio} color={ratio >= 1 ? c.income : c.primary} />
              <Text style={{ color: c.muted, fontSize: 13 }}>
                {formatAmount(paid, currency)} remboursés · reste {formatAmount(remaining, currency)}
              </Text>
              {debt.note ? <Text style={{ color: c.muted, fontSize: 12 }}>{debt.note}</Text> : null}
              {remaining > 0 ? <Button title="Ajouter un remboursement" variant="ghost" onPress={() => openPayment(debt)} /> : (
                <Text style={{ color: c.income, fontSize: 13, fontWeight: '700' }}>Dette remboursée</Text>
              )}
            </Card>
          );
        })}
        <Button title="Nouvelle dette" onPress={openCreate} disabled={loading} />
      </ScrollView>

      <FormModal visible={form !== null} title={form?.mode === 'create' ? 'Nouvelle dette' : 'Remboursement'} onClose={() => setForm(null)}>
        {form?.mode === 'create' ? (
          <>
            <Segmented
              options={[{ value: 'owed_to_me', label: 'On me doit' }, { value: 'i_owe', label: 'Je dois' }]}
              value={form.direction}
              onChange={(direction) => setForm({ ...form, direction })}
            />
            <Input label="Qui te doit / à qui tu dois" value={form.person} onChangeText={(person) => setForm({ ...form, person })} placeholder="Ex. Karim" />
            <Input label={`Montant (${currency})`} value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} keyboardType="decimal-pad" placeholder="0" />
            <Input label="Échéance (facultatif)" value={form.dueDate} onChangeText={(dueDate) => setForm({ ...form, dueDate })} placeholder="AAAA-MM-JJ" keyboardType="numbers-and-punctuation" />
            <Input label="Note (facultatif)" value={form.note} onChangeText={(note) => setForm({ ...form, note })} placeholder="Ex. prêt pour le loyer" />
            <Banner message={formError} />
            <Button title="Créer" onPress={submit} loading={saving} />
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : form ? (
          <>
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{form.debt.person}</Text>
            <Input label={`Montant (${currency})`} value={form.amount} onChangeText={(amount) => setForm({ ...form, amount })} keyboardType="decimal-pad" placeholder="0" />
            <Banner message={formError} />
            <Button title="Valider le remboursement" onPress={submit} loading={saving} />
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : null}
      </FormModal>
    </>
  );
}
