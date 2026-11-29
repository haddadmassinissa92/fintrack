// app/settings-categories.js
// Création, renommage, classification et suppression des catégories.

import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, Chips, Empty, Input, Loading, Segmented } from '../src/components/ui';
import FormModal from '../src/components/FormModal';
import { createCategory, fetchCategories, removeCategory, updateCategory } from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useTheme } from '../src/theme';

const COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4', '#64748b'];
const ICONS = [
  ['Tag', 'pricetag-outline'],
  ['House', 'home-outline'],
  ['ShoppingCart', 'cart-outline'],
  ['ShoppingBag', 'bag-outline'],
  ['Car', 'car-outline'],
  ['Fuel', 'flame-outline'],
  ['HeartPulse', 'heart-outline'],
  ['Film', 'film-outline'],
  ['Gamepad2', 'game-controller-outline'],
  ['Music', 'musical-notes-outline'],
  ['Receipt', 'receipt-outline'],
  ['GraduationCap', 'school-outline'],
  ['BookOpen', 'book-outline'],
  ['PiggyBank', 'wallet-outline'],
  ['Gift', 'gift-outline'],
  ['Briefcase', 'briefcase-outline'],
  ['TrendingUp', 'trending-up-outline'],
  ['Utensils', 'restaurant-outline'],
  ['Coffee', 'cafe-outline'],
  ['Plane', 'airplane-outline'],
  ['Smartphone', 'phone-portrait-outline'],
  ['PawPrint', 'paw-outline'],
  ['Wrench', 'construct-outline'],
  ['Dumbbell', 'barbell-outline'],
  ['Shirt', 'shirt-outline'],
  ['Baby', 'happy-outline'],
  ['Wallet', 'wallet-outline'],
  ['Banknote', 'cash-outline'],
];

export default function SettingsCategories() {
  const { c } = useTheme();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await fetchCategories();
      setCategories(result.all || []);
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
    setForm({ id: null, name: '', type: 'dépense', budgetType: 'envie', color: COLORS[0], icon: 'Tag' });
  };

  const openEdit = (category) => {
    setFormError(null);
    setForm({
      id: category._id,
      name: category.name,
      type: category.type,
      budgetType: category.budgetType || null,
      color: category.color || COLORS[0],
      icon: category.icon || 'Tag',
    });
  };

  const submit = async () => {
    setSaving(true);
    setFormError(null);
    try {
      if (!form.name.trim()) throw new Error('Saisis un nom de catégorie.');
      const body = {
        name: form.name.trim(),
        ...(!form.id ? { type: form.type } : {}),
        budgetType: form.type === 'dépense' ? form.budgetType : null,
        icon: form.icon,
        color: form.color,
      };
      if (form.id) await updateCategory(form.id, body);
      else await createCategory(body);
      setForm(null);
      await load();
    } catch (e) {
      setFormError(e.response?.data?.message || e.message || errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (category) => {
    Alert.alert(
      'Supprimer cette catégorie ?',
      `${category.name}\n\nLes transactions déjà enregistrées garderont le nom de cette catégorie.`,
      [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        setSaving(true);
        setFormError(null);
        try {
          await removeCategory(category._id);
          setForm(null);
          await load();
        } catch (e) {
          setFormError(errMsg(e));
        } finally {
          setSaving(false);
        }
      } },
      ],
    );
  };

  const expenses = categories.filter((category) => category.type === 'dépense');
  const incomes = categories.filter((category) => category.type === 'revenu');

  const CategoryList = ({ title, items }) => (
    <Card style={{ gap: 8 }}>
      <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{title}</Text>
      {items.length === 0 ? <Text style={{ color: c.muted }}>Aucune catégorie.</Text> : items.map((category) => (
        <Pressable
          key={category._id}
          onPress={() => openEdit(category)}
          accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
        >
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: category.color || c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={ICONS.find(([name]) => name === category.icon)?.[1] || 'pricetag-outline'} size={17} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{category.name}</Text>
            {category.budgetType ? <Text style={{ color: c.muted, fontSize: 12 }}>{category.budgetType}</Text> : null}
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.muted} />
        </Pressable>
      ))}
    </Card>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Catégories',
          headerShown: true,
          headerStyle: { backgroundColor: c.card },
          headerTintColor: c.text,
          headerTitleStyle: { color: c.text },
          headerShadowVisible: false,
        }}
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      >
        <Banner message={error} />
        {loading ? <Loading /> : categories.length === 0 ? (
          <Empty title="Aucune catégorie" hint="Crée ta première catégorie personnalisée." />
        ) : (
          <>
            <CategoryList title="Dépenses" items={expenses} />
            <CategoryList title="Revenus" items={incomes} />
          </>
        )}
        <Button title="Nouvelle catégorie" onPress={openCreate} disabled={loading} />
      </ScrollView>

      <FormModal visible={form !== null} title={form?.id ? 'Modifier la catégorie' : 'Nouvelle catégorie'} onClose={() => setForm(null)}>
        {form ? (
          <>
            <Input label="Nom" value={form.name} onChangeText={(name) => setForm({ ...form, name })} placeholder="Ex. Études" />
            {!form.id ? (
              <Segmented
                options={[{ value: 'dépense', label: 'Dépense' }, { value: 'revenu', label: 'Revenu' }]}
                value={form.type}
                onChange={(type) => setForm({ ...form, type })}
              />
            ) : null}
            {form.type === 'dépense' ? (
              <Chips
                label="Classification"
                options={[{ value: 'besoin', label: 'Besoin' }, { value: 'envie', label: 'Envie' }, { value: 'épargne', label: 'Épargne' }]}
                value={form.budgetType}
                onChange={(budgetType) => setForm({ ...form, budgetType })}
              />
            ) : null}
            <Chips
              label="Icône"
              options={ICONS.map(([icon]) => ({ value: icon, label: icon }))}
              value={form.icon}
              onChange={(icon) => setForm({ ...form, icon })}
            />
            <View style={{ gap: 6 }}>
              <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>Couleur</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {COLORS.map((color) => (
                  <Pressable
                    key={color}
                    onPress={() => setForm({ ...form, color })}
                    accessibilityRole="button"
                    accessibilityLabel={`Couleur ${color}`}
                    accessibilityState={{ selected: form.color === color }}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      backgroundColor: color,
                      borderWidth: form.color === color ? 3 : 1,
                      borderColor: form.color === color ? c.text : c.border,
                    }}
                  />
                ))}
              </View>
            </View>
            <Banner message={formError} />
            <Button title="Enregistrer" onPress={submit} loading={saving} disabled={saving} />
            {form.id ? <Button title="Supprimer cette catégorie" variant="danger" onPress={() => confirmDelete({ _id: form.id, name: form.name })} disabled={saving} /> : null}
            <Button title="Annuler" variant="ghost" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : null}
      </FormModal>
    </>
  );
}
