// app/(tabs)/budgets.js
//
// Budgets mensuels par catégorie de dépense : dépensé / limite, avec une
// barre qui passe à l'orange à 80 % et au rouge au-delà de la limite.

import React, { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Banner, Button, Card, Chips, Empty, Input, Loading, ProgressBar } from '../../src/components/ui';
import FormModal from '../../src/components/FormModal';
import MonthSwitcher from '../../src/components/MonthSwitcher';
import { fetchBudgets, fetchCategories, removeBudget, saveBudget } from '../../src/api/endpoints';
import { errMsg } from '../../src/api/client';
import { useCurrentCurrency } from '../../src/hooks/useCurrentCurrency';
import { useTheme } from '../../src/theme';
import { formatAmount, parseAmount } from '../../src/lib/format';

export default function Budgets() {
  const { c } = useTheme();
  const currency = useCurrentCurrency();

  const now = new Date();
  const [period, setPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [budgets, setBudgets] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  // Formulaire : null = fermé ; sinon { id?, category, limit }
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const [list, cats] = await Promise.all([fetchBudgets(period.month, period.year), fetchCategories()]);
      if (id !== requestId.current) return;
      setBudgets(list);
      setExpenseCategories(cats.expense || []);
      setError(null);
    } catch (e) {
      if (id !== requestId.current) return;
      setError(errMsg(e));
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [period]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const changePeriod = (next) => {
    setLoading(true);
    setPeriod(next);
  };

  const budgeted = new Set(budgets.map((b) => b.category));
  const available = expenseCategories.filter((name) => !budgeted.has(name));

  const openNew = () => {
    setFormError(null);
    setForm({ category: available[0] || '', limit: '' });
  };

  const openEdit = (budget) => {
    setFormError(null);
    setForm({ id: budget._id, category: budget.category, limit: String(budget.monthlyLimit) });
  };

  const submit = async () => {
    const limit = parseAmount(form.limit);
    if (!form.category) return setFormError('Choisis une catégorie.');
    if (!(limit > 0)) return setFormError('Saisis une limite supérieure à 0.');
    setSaving(true);
    setFormError(null);
    try {
      await saveBudget(form.category, limit);
      setForm(null);
      await load();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert('Supprimer ce budget ?', form.category, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await removeBudget(form.id);
            setForm(null);
            await load();
          } catch (e) {
            setFormError(errMsg(e));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={c.primary}
          />
        }
      >
        <MonthSwitcher month={period.month} year={period.year} onChange={changePeriod} />
        <Banner message={error} />

        {loading ? (
          <Loading />
        ) : budgets.length === 0 ? (
          <Empty title="Aucun budget" hint="Fixe une limite mensuelle pour une catégorie de dépense." />
        ) : (
          budgets.map((budget) => {
            const ratio = budget.monthlyLimit > 0 ? budget.spent / budget.monthlyLimit : 0;
            const color = ratio >= 1 ? c.danger : ratio >= 0.8 ? c.warn : c.primary;
            return (
              <Pressable key={budget._id} onPress={() => openEdit(budget)} accessibilityRole="button">
                <Card style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ color: c.text, fontSize: 16, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
                      {budget.category}
                    </Text>
                    <Text style={{ color, fontSize: 14, fontWeight: '700' }}>{Math.round(ratio * 100)} %</Text>
                  </View>
                  <ProgressBar ratio={ratio} color={color} />
                  <Text style={{ color: c.muted, fontSize: 13 }}>
                    {formatAmount(budget.spent, currency)} dépensés sur {formatAmount(budget.monthlyLimit, currency)}
                  </Text>
                  {ratio >= 1 ? (
                    <Text style={{ color: c.danger, fontSize: 12 }}>
                      Dépassé de {formatAmount(budget.spent - budget.monthlyLimit, currency)}
                    </Text>
                  ) : null}
                </Card>
              </Pressable>
            );
          })
        )}

        <Button
          title="Ajouter un budget"
          onPress={openNew}
          disabled={loading || available.length === 0}
          style={{ marginTop: 4 }}
        />
        {!loading && available.length === 0 && budgets.length > 0 ? (
          <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>
            Toutes tes catégories de dépense ont déjà un budget.
          </Text>
        ) : null}
      </ScrollView>

      <FormModal visible={form !== null} title={form?.id ? 'Modifier le budget' : 'Nouveau budget'} onClose={() => setForm(null)}>
        {form ? (
          <>
            {form.id ? (
              <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{form.category}</Text>
            ) : (
              <Chips
                label="Catégorie"
                options={available}
                value={form.category}
                onChange={(category) => setForm({ ...form, category })}
              />
            )}
            <Input
              label={`Limite mensuelle (${currency})`}
              value={form.limit}
              onChangeText={(limit) => setForm({ ...form, limit })}
              keyboardType="decimal-pad"
              placeholder="0"
            />
            <Banner message={formError} />
            <Button title="Enregistrer" onPress={submit} loading={saving} />
            {form.id ? <Button title="Supprimer ce budget" variant="danger" onPress={confirmDelete} disabled={saving} /> : null}
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : null}
      </FormModal>
    </>
  );
}
