// app/(tabs)/goals.js
//
// Objectifs d'épargne : progression, versements (ou retraits) et création.

import React, { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, Empty, Input, Loading, ProgressBar, Segmented } from '../../src/components/ui';
import FormModal from '../../src/components/FormModal';
import { contributeToGoal, createGoal, fetchGoals, removeGoal } from '../../src/api/endpoints';
import { errMsg } from '../../src/api/client';
import { useCurrentCurrency } from '../../src/hooks/useCurrentCurrency';
import { useTheme } from '../../src/theme';
import { formatAmount, formatDate, monthLabel, parseAmount, parseInputDate } from '../../src/lib/format';
import { loadGoalPlans, saveGoalPlan } from '../../src/lib/goalPlans';
import { projectGoal } from '../../src/lib/goalProjection';

export default function Goals() {
  const { c } = useTheme();
  const currency = useCurrentCurrency();

  const [goals, setGoals] = useState([]);
  // Versement mensuel prévu par objectif ({ [id]: montant }), gardé sur le téléphone
  const [goalPlans, setGoalPlans] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  // Formulaire : null = fermé ; { mode: 'create', name, target, date } ou
  // { mode: 'contribute', goal, direction: 'add' | 'remove', amount }
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const list = await fetchGoals();
      const plans = await loadGoalPlans(list);
      if (id !== requestId.current) return;
      setGoals(list);
      setGoalPlans(plans);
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
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openCreate = () => {
    setFormError(null);
    setForm({ mode: 'create', name: '', target: '', date: '' });
  };

  const openPlan = (goal) => {
    setFormError(null);
    setForm({ mode: 'plan', goal, amount: goalPlans[goal._id] ? String(goalPlans[goal._id]) : '' });
  };

  const openContribute = (goal) => {
    setFormError(null);
    setForm({ mode: 'contribute', goal, direction: 'add', amount: '' });
  };

  const submit = async () => {
    setFormError(null);

    if (form.mode === 'plan') {
      const raw = form.amount.trim();
      const value = raw === '' ? 0 : parseAmount(raw);
      if (!(value >= 0)) return setFormError('Saisis un montant valide (laisse vide pour retirer le versement prévu).');
      setSaving(true);
      try {
        await saveGoalPlan(form.goal._id, value);
        setGoalPlans((previous) => ({ ...previous, [form.goal._id]: value }));
        setForm(null);
      } catch (e) {
        setFormError(errMsg(e));
      } finally {
        setSaving(false);
      }
      return;
    }

    if (form.mode === 'create') {
      const target = parseAmount(form.target);
      if (!form.name.trim()) return setFormError("Donne un nom à l'objectif.");
      if (!(target > 0)) return setFormError('Saisis un montant visé supérieur à 0.');
      let targetDate = null;
      if (form.date.trim()) {
        const parsed = parseInputDate(form.date);
        if (!parsed) return setFormError('Date invalide. Format attendu : AAAA-MM-JJ.');
        targetDate = parsed.toISOString();
      }
      setSaving(true);
      try {
        await createGoal({ name: form.name.trim(), targetAmount: target, targetDate });
        setForm(null);
        await load();
      } catch (e) {
        setFormError(errMsg(e));
      } finally {
        setSaving(false);
      }
      return;
    }

    // Versement ou retrait : le serveur attend un nombre, négatif pour un retrait
    const value = parseAmount(form.amount);
    if (!(value > 0)) return setFormError('Saisis un montant supérieur à 0.');
    setSaving(true);
    try {
      await contributeToGoal(form.goal._id, form.direction === 'add' ? value : -value);
      setForm(null);
      await load();
    } catch (e) {
      setFormError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (goal) => {
    Alert.alert('Supprimer cet objectif ?', goal.name, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeGoal(goal._id);
            setGoals((previous) => previous.filter((g) => g._id !== goal._id));
          } catch (e) {
            Alert.alert('Suppression impossible', errMsg(e));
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
        <Banner message={error} />

        {loading ? (
          <Loading />
        ) : goals.length === 0 ? (
          <Empty title="Aucun objectif" hint="Crée un objectif d'épargne : vacances, achat, fonds d'urgence…" />
        ) : (
          goals.map((goal) => {
            const ratio = goal.targetAmount > 0 ? goal.currentAmount / goal.targetAmount : 0;
            const done = ratio >= 1;
            const projection = projectGoal(goal, goalPlans[goal._id]);
            return (
              <Card key={goal._id} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ color: c.text, fontSize: 16, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
                    {goal.name}
                  </Text>
                  <Pressable
                    onPress={() => confirmDelete(goal)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Supprimer ${goal.name}`}
                  >
                    <Ionicons name="trash-outline" size={20} color={c.muted} />
                  </Pressable>
                </View>
                <ProgressBar ratio={ratio} color={done ? c.income : c.primary} />
                <Text style={{ color: c.muted, fontSize: 13 }}>
                  {formatAmount(goal.currentAmount, currency)} sur {formatAmount(goal.targetAmount, currency)} (
                  {Math.round(ratio * 100)} %)
                </Text>
                {goal.targetDate ? (
                  <Text style={{ color: c.muted, fontSize: 12 }}>Échéance : {formatDate(goal.targetDate)}</Text>
                ) : null}
                {done ? <Text style={{ color: c.income, fontSize: 13, fontWeight: '600' }}>Objectif atteint 🎉</Text> : null}
                {!done ? (
                  <Pressable onPress={() => openPlan(goal)} accessibilityRole="button" hitSlop={8}>
                    <Text style={{ color: c.primary, fontSize: 13, fontWeight: '600' }}>
                      {goalPlans[goal._id] > 0
                        ? `Versement mensuel prévu : ${formatAmount(goalPlans[goal._id], currency)} (modifier)`
                        : 'Définir un versement mensuel prévu'}
                    </Text>
                  </Pressable>
                ) : null}
                {projection ? (
                  <Text style={{ color: projection.late ? c.warn : c.muted, fontSize: 12, lineHeight: 18 }}>
                    À ce rythme, objectif atteint en {monthLabel(projection.month, projection.year)}
                    {projection.late ? ' — après ta date cible' : ''}.
                  </Text>
                ) : null}
                <Button title="Verser ou retirer" variant="ghost" onPress={() => openContribute(goal)} />
              </Card>
            );
          })
        )}

        <Button title="Nouvel objectif" onPress={openCreate} style={{ marginTop: 4 }} />
      </ScrollView>

      <FormModal
        visible={form !== null}
        title={form?.mode === 'create' ? 'Nouvel objectif' : form?.goal?.name || 'Objectif'}
        onClose={() => setForm(null)}
      >
        {form?.mode === 'create' ? (
          <>
            <Input
              label="Nom"
              value={form.name}
              onChangeText={(name) => setForm({ ...form, name })}
              autoCapitalize="sentences"
              placeholder="Ex. Voyage"
            />
            <Input
              label={`Montant visé (${currency})`}
              value={form.target}
              onChangeText={(target) => setForm({ ...form, target })}
              keyboardType="decimal-pad"
              placeholder="0"
            />
            <Input
              label="Date cible (facultatif)"
              value={form.date}
              onChangeText={(date) => setForm({ ...form, date })}
              keyboardType="numbers-and-punctuation"
              placeholder="AAAA-MM-JJ"
            />
            <Banner message={formError} />
            <Button title="Créer l'objectif" onPress={submit} loading={saving} />
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : form?.mode === 'plan' ? (
          <>
            <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>
              Somme que tu veux mettre de côté chaque mois pour cet objectif. Elle est réservée dans ton budget par jour,
              avant le calcul de ta marge libre. Laisse vide pour la retirer.
            </Text>
            <Input
              label={`Versement mensuel (${currency})`}
              value={form.amount}
              onChangeText={(amount) => setForm({ ...form, amount })}
              keyboardType="decimal-pad"
              placeholder="0"
            />
            <Banner message={formError} />
            <Button title="Enregistrer" onPress={submit} loading={saving} />
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : form ? (
          <>
            <Segmented
              options={[
                { value: 'add', label: 'Verser' },
                { value: 'remove', label: 'Retirer' },
              ]}
              value={form.direction}
              onChange={(direction) => setForm({ ...form, direction })}
            />
            <Input
              label={`Montant (${currency})`}
              value={form.amount}
              onChangeText={(amount) => setForm({ ...form, amount })}
              keyboardType="decimal-pad"
              placeholder="0"
            />
            <Banner message={formError} />
            <Button title="Valider" onPress={submit} loading={saving} />
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : null}
      </FormModal>
    </>
  );
}
