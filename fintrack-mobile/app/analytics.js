// app/analytics.js
// Rapports mobiles : comparaison avec le mois précédent et bilan annuel.

import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { Banner, Card, Loading, ProgressBar, Segmented } from '../src/components/ui';
import MonthSwitcher from '../src/components/MonthSwitcher';
import { fetchAnnualReport, fetchMonthComparison } from '../src/api/endpoints';
import { errMsg } from '../src/api/client';
import { useCurrentCurrency } from '../src/hooks/useCurrentCurrency';
import { useTheme } from '../src/theme';
import { formatAmount, percentText } from '../src/lib/format';

export default function AnalyticsScreen() {
  const { c } = useTheme();
  const currency = useCurrentCurrency();
  const now = new Date();
  const [period, setPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [mode, setMode] = useState('month');
  const [comparison, setComparison] = useState(null);
  const [annual, setAnnual] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      if (mode === 'month') setComparison(await fetchMonthComparison(period.month, period.year));
      else setAnnual(await fetchAnnualReport(period.year));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mode, period]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const totals = comparison?.totals;
  const categoryRows = comparison?.categoryComparison || [];

  return (
    <>
      <Stack.Screen options={{ title: 'Analyses & rapports' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} />}
      >
        <Segmented
          options={[{ value: 'month', label: 'Mois par mois' }, { value: 'year', label: 'Bilan annuel' }]}
          value={mode}
          onChange={(next) => { setMode(next); setLoading(true); }}
        />
        {mode === 'month' ? (
          <MonthSwitcher month={period.month} year={period.year} onChange={(next) => { setLoading(true); setPeriod(next); }} />
        ) : (
          <MonthSwitcher month={1} year={period.year} onChange={(next) => { setLoading(true); setPeriod(next); }} />
        )}
        <Banner message={error} />

        {loading ? <Loading /> : mode === 'month' ? (
          totals ? (
            <>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Card style={{ flex: 1, gap: 5 }}>
                  <Text style={{ color: c.muted, fontSize: 12 }}>Revenus</Text>
                  <Text style={{ color: c.income, fontSize: 17, fontWeight: '800' }}>{formatAmount(totals.current.income, currency)}</Text>
                  <Text style={{ color: c.muted, fontSize: 11 }}>{percentText(totals.evolution.income)} vs mois précédent</Text>
                </Card>
                <Card style={{ flex: 1, gap: 5 }}>
                  <Text style={{ color: c.muted, fontSize: 12 }}>Dépenses</Text>
                  <Text style={{ color: c.expense, fontSize: 17, fontWeight: '800' }}>{formatAmount(totals.current.expense, currency)}</Text>
                  <Text style={{ color: c.muted, fontSize: 11 }}>{percentText(totals.evolution.expense)} vs mois précédent</Text>
                </Card>
              </View>
              <Card style={{ gap: 6 }}>
                <Text style={{ color: c.muted, fontSize: 12 }}>Solde net</Text>
                <Text style={{ color: totals.current.balance >= 0 ? c.income : c.expense, fontSize: 22, fontWeight: '800' }}>{formatAmount(totals.current.balance, currency)}</Text>
                <Text style={{ color: c.muted, fontSize: 12 }}>Taux d'épargne : {totals.current.savingsRate}%</Text>
              </Card>
              {comparison.highestIncrease ? (
                <Card style={{ gap: 5 }}>
                  <Text style={{ color: c.expense, fontSize: 13, fontWeight: '700' }}>Plus forte augmentation</Text>
                  <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{comparison.highestIncrease.category}</Text>
                  <Text style={{ color: c.muted, fontSize: 12 }}>{formatAmount(comparison.highestIncrease.diff, currency)} de plus</Text>
                </Card>
              ) : null}
              {categoryRows.length > 0 ? (
                <Card style={{ gap: 12 }}>
                  <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Dépenses par catégorie</Text>
                  {categoryRows.map((row) => {
                    const max = Math.max(...categoryRows.map((item) => item.current), 1);
                    return (
                      <View key={row.category} style={{ gap: 5 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                          <Text style={{ color: c.text, flex: 1 }} numberOfLines={1}>{row.category}</Text>
                          <Text style={{ color: row.status === 'hausse' ? c.expense : c.income, fontSize: 13 }}>
                            {formatAmount(row.current, currency)}
                          </Text>
                        </View>
                        <ProgressBar ratio={row.current / max} color={row.status === 'hausse' ? c.expense : c.primary} />
                      </View>
                    );
                  })}
                </Card>
              ) : null}
            </>
          ) : null
        ) : annual ? (
          <>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Card style={{ flex: 1, gap: 5 }}>
                <Text style={{ color: c.muted, fontSize: 12 }}>Revenus annuels</Text>
                <Text style={{ color: c.income, fontSize: 17, fontWeight: '800' }}>{formatAmount(annual.totalIncome, currency)}</Text>
              </Card>
              <Card style={{ flex: 1, gap: 5 }}>
                <Text style={{ color: c.muted, fontSize: 12 }}>Dépenses annuelles</Text>
                <Text style={{ color: c.expense, fontSize: 17, fontWeight: '800' }}>{formatAmount(annual.totalExpense, currency)}</Text>
              </Card>
            </View>
            <Card style={{ gap: 7 }}>
              <Text style={{ color: c.muted, fontSize: 12 }}>Épargne nette</Text>
              <Text style={{ color: annual.netSavings >= 0 ? c.income : c.expense, fontSize: 22, fontWeight: '800' }}>{formatAmount(annual.netSavings, currency)}</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>Taux d'épargne : {annual.annualSavingsRate}%</Text>
            </Card>
            {annual.bestMonth ? (
              <Card style={{ gap: 5 }}>
                <Text style={{ color: c.primary, fontSize: 13, fontWeight: '700' }}>Moins économe / meilleur mois</Text>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{annual.bestMonth.name}</Text>
                <Text style={{ color: c.muted, fontSize: 12 }}>Taux d'épargne : {annual.bestMonth.savingsRate}%</Text>
              </Card>
            ) : null}
            {annual.topCategories?.length ? (
              <Card style={{ gap: 10 }}>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Top catégories</Text>
                {annual.topCategories.map((item) => (
                  <View key={item.category} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ color: c.text, flex: 1 }} numberOfLines={1}>{item.category}</Text>
                    <Text style={{ color: c.expense, fontWeight: '700' }}>{formatAmount(item.amount, currency)}</Text>
                  </View>
                ))}
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </>
  );
}
