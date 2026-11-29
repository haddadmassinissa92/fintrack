// app/(tabs)/index.js
//
// Accueil : résumé financier, comptes, échéances, analyses, graphiques et
// dernières transactions.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Card, Empty, Loading, ProgressBar, Skeleton } from '../../src/components/ui';
import MonthSwitcher from '../../src/components/MonthSwitcher';
import {
  fetchBudgets,
  fetchGoals,
  fetchInsights,
  fetchRecurring,
  fetchStats,
  fetchTransactions,
  fetchWallets,
} from '../../src/api/endpoints';
import { errMsg } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { useAccountStore } from '../../src/store/account';
import { useCurrentCurrency } from '../../src/hooks/useCurrentCurrency';
import { useTheme } from '../../src/theme';
import { formatAmount, formatDate, percentText } from '../../src/lib/format';
import { computeDailyBudget } from '../../src/lib/dailyBudget';
import { loadGoalPlans } from '../../src/lib/goalPlans';
import { notifyBudgetAlerts, scheduleMarginReminder } from '../../src/lib/marginReminder';

const DAY_MS = 24 * 60 * 60 * 1000;
const CATEGORY_COLORS = ['#eab308', '#0ea5e9', '#f97316', '#a855f7', '#ec4899', '#14b8a6'];

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function StatCard({ label, value, change, color, positiveIsGood, icon }) {
  const { c } = useTheme();
  const text = percentText(change);
  const good = change === null || change === undefined ? null : positiveIsGood ? change >= 0 : change <= 0;
  return (
    <Card style={{ flex: 1, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Ionicons name={icon} size={16} color={color} />
        <Text style={{ color: c.muted, fontSize: 13, flex: 1 }} numberOfLines={1}>{label}</Text>
      </View>
      <Text style={{ color, fontSize: 18, fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {text ? (
        <Text style={{ color: good ? c.income : c.expense, fontSize: 11 }}>{text} vs mois précédent</Text>
      ) : null}
    </Card>
  );
}

function InsightText({ insight, currency }) {
  switch (insight.type) {
    case 'month_projection':
      return {
        title: `Projection : ${formatAmount(insight.projectedTotal, currency)} de dépenses`,
        detail: `${formatAmount(insight.dailyAverage, currency)} par jour · ${insight.daysLeft} jours restants`,
        color: '#c084fc',
        icon: 'sparkles-outline',
      };
    case 'smart_tip':
      return {
        title: `Conseil FinTrack · ${insight.category}`,
        detail: insight.tip,
        color: '#c084fc',
        icon: 'bulb-outline',
      };
    case 'overall':
      return {
        title: `Dépenses ${insight.percent}% ${insight.direction === 'up' ? 'au-dessus' : 'sous'} de ta moyenne`,
        detail: `${formatAmount(insight.current, currency)} contre ${formatAmount(insight.average, currency)} en moyenne`,
        color: insight.direction === 'up' ? '#f59e0b' : '#34d399',
        icon: insight.direction === 'up' ? 'trending-up-outline' : 'trending-down-outline',
      };
    case 'category_spike':
    case 'category_drop': {
      const increased = insight.type === 'category_spike';
      return {
        title: `${insight.category} : ${increased ? '+' : '−'}${insight.percent}% vs ta moyenne`,
        detail: `${formatAmount(insight.current, currency)} contre ${formatAmount(insight.average, currency)}`,
        color: increased ? '#f59e0b' : '#34d399',
        icon: increased ? 'trending-up-outline' : 'trending-down-outline',
      };
    }
    case 'savings_rate':
      return {
        title: insight.rate < 0
          ? `Tes dépenses dépassent tes revenus de ${Math.abs(insight.rate)}%`
          : `Tu as mis de côté ${insight.rate}% de tes revenus`,
        detail: `${formatAmount(insight.income - insight.expense, currency)} d'écart ce mois-ci`,
        color: insight.rate < 0 ? '#f87171' : '#34d399',
        icon: 'leaf-outline',
      };
    default:
      return null;
  }
}

export default function Dashboard() {
  const { c } = useTheme();
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const activeAccount = useAccountStore((state) => state.activeAccount);
  const currency = useCurrentCurrency();

  const now = new Date();
  const [period, setPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [stats, setStats] = useState(null);
  const [wallets, setWallets] = useState([]);
  const [balanceChartWidth, setBalanceChartWidth] = useState(0);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [insights, setInsights] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [goals, setGoals] = useState([]);
  const [goalPlans, setGoalPlans] = useState({});
  const [todayExpenses, setTodayExpenses] = useState([]);
  // false si budgets, objectifs ou échéances n'ont pas pu être chargés : l'estimation serait fausse
  const [budgetDataOk, setBudgetDataOk] = useState(false);
  const [todayDataOk, setTodayDataOk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    const results = await Promise.allSettled([
      fetchStats(period.month, period.year),
      fetchWallets(),
      fetchTransactions({ page: 1, limit: 5 }),
      fetchInsights(period.month, period.year),
      fetchRecurring(),
      fetchBudgets(period.month, period.year),
      fetchGoals(),
      fetchTransactions({ page: 1, limit: 100, type: 'dépense' }),
    ]);
    if (id !== requestId.current) return;

    const failures = [];
    const [
      statsResult,
      walletsResult,
      transactionsResult,
      insightsResult,
      recurringResult,
      budgetsResult,
      goalsResult,
      todayResult,
    ] = results;
    if (statsResult.status === 'fulfilled') setStats(statsResult.value);
    else failures.push(errMsg(statsResult.reason));
    if (walletsResult.status === 'fulfilled') setWallets(walletsResult.value);
    else failures.push(errMsg(walletsResult.reason));
    if (transactionsResult.status === 'fulfilled') {
      setRecentTransactions(transactionsResult.value.transactions || []);
    } else failures.push(errMsg(transactionsResult.reason));
    if (insightsResult.status === 'fulfilled') {
      setInsights(insightsResult.value.insights || []);
    } else failures.push(errMsg(insightsResult.reason));
    if (recurringResult.status === 'fulfilled') setRecurring(recurringResult.value || []);
    else failures.push(errMsg(recurringResult.reason));
    if (budgetsResult.status === 'fulfilled') setBudgets(budgetsResult.value || []);
    else failures.push(errMsg(budgetsResult.reason));
    if (goalsResult.status === 'fulfilled') setGoals(goalsResult.value || []);
    else failures.push(errMsg(goalsResult.reason));
    if (todayResult.status === 'fulfilled') setTodayExpenses(todayResult.value.transactions || []);
    else failures.push(errMsg(todayResult.reason));
    if (goalsResult.status === 'fulfilled') {
      const plans = await loadGoalPlans(goalsResult.value || []);
      if (id !== requestId.current) return;
      setGoalPlans(plans);
    }
    setBudgetDataOk(
      recurringResult.status === 'fulfilled' &&
        budgetsResult.status === 'fulfilled' &&
        goalsResult.status === 'fulfilled',
    );
    setTodayDataOk(todayResult.status === 'fulfilled');

    setError([...new Set(failures)].join('\n') || null);
    if (id === requestId.current) {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period]);

  // Recharge à chaque fois que l'écran redevient visible (ex. après un ajout)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const changePeriod = (next) => {
    setLoading(true);
    setPeriod(next);
  };

  const totalBalance = wallets.reduce((sum, w) => sum + (Number(w.balance) || 0), 0);
  const trend = stats?.monthlyTrend || [];
  const balanceTrend = stats?.balanceTrend || [];
  const trendMax = Math.max(1, ...trend.flatMap((m) => [m.income, m.expense]));
  const balanceValues = balanceTrend.map((m) => Number(m.balance) || 0);
  const balanceMin = Math.min(0, ...balanceValues);
  const balanceMax = Math.max(0, ...balanceValues);
  const balanceRange = balanceMax - balanceMin || 1;
  const chartHeight = 142;
  const chartTop = 12;
  const chartBottom = 18;
  const balancePoints = balanceTrend.map((item, index) => ({
    x: balanceTrend.length > 1 ? (index / (balanceTrend.length - 1)) * balanceChartWidth : balanceChartWidth / 2,
    y:
      chartTop +
      ((balanceMax - (Number(item.balance) || 0)) / balanceRange) * (chartHeight - chartTop - chartBottom),
  }));
  const zeroY = chartTop + (balanceMax / balanceRange) * (chartHeight - chartTop - chartBottom);
  const categories = (stats?.byCategory || []).slice(0, 6);
  const today = new Date();
  const todayStart = startOfDay(today);
  const nextMonthStart = new Date(todayStart.getTime() + 31 * DAY_MS);
  const upcoming = recurring
    .filter((item) => {
      if (!item.active || item.type !== 'dépense') return false;
      const due = new Date(item.nextDueDate);
      return Number.isFinite(due.getTime()) && due >= todayStart && due < nextMonthStart;
    })
    .sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime())
    .slice(0, 3);
  const upcomingTotal = upcoming.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  // Budget par jour (calcul dans src/lib/dailyBudget.js)
  const isCurrentMonth = period.month === today.getMonth() + 1 && period.year === today.getFullYear();
  const showBudget = isCurrentMonth && !!stats;
  const budgetInfo =
    showBudget && budgetDataOk
      ? computeDailyBudget({
          now: today,
          balance: Number(stats.balance) || 0,
          budgets,
          goals,
          recurring,
          todayExpenses: todayDataOk ? todayExpenses : [],
          goalPlans,
        })
      : null;

  // Notification du matin avec la marge de demain (si les notifications sont activées)
  const reminderAmount = budgetInfo ? Math.round(budgetInfo.perDayTomorrow) : null;
  useEffect(() => {
    if (reminderAmount === null) return;
    scheduleMarginReminder({ perDay: reminderAmount, currency });
  }, [reminderAmount, currency]);

  // Alertes à 80 % et 100 % d'un budget (une fois par mois et par budget)
  useEffect(() => {
    if (!isCurrentMonth || !budgetDataOk) return;
    notifyBudgetAlerts({ budgets, currency, month: period.month, year: period.year });
  }, [budgets, budgetDataOk, isCurrentMonth, currency, period.month, period.year]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 16 }}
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
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="wallet-outline" size={20} color={c.primaryText} />
          </View>
          <Text style={{ color: c.text, fontSize: 19, fontWeight: '800' }}>FinTrack</Text>
        </View>
        <Pressable
          onPress={() => router.push('/transaction')}
          accessibilityRole="button"
          accessibilityLabel="Ajouter une transaction"
          style={({ pressed }) => ({
            width: 42,
            height: 42,
            borderRadius: 21,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.primary,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Ionicons name="add" size={25} color={c.primaryText} />
        </Pressable>
      </View>
      <View style={{ gap: 3 }}>
        <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>
          Bonjour{(activeAccount?.username || user?.username) ? ` ${activeAccount?.username || user?.username}` : ''} 👋
        </Text>
        <Text style={{ color: c.muted, fontSize: 14 }}>Voici le résumé de tes finances</Text>
      </View>
      {activeAccount?.isShared ? (
        <Pressable
          onPress={() => router.push('/settings-sharing')}
          accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}
        >
          <Ionicons name="people-outline" size={18} color={c.primary} />
          <Text style={{ color: c.muted, flex: 1, fontSize: 12, lineHeight: 18 }}>
            Compte partagé de {activeAccount.username}. Les changements effectués ici seront visibles par son propriétaire.
          </Text>
          <Ionicons name="chevron-forward" size={16} color={c.muted} />
        </Pressable>
      ) : null}
      <MonthSwitcher month={period.month} year={period.year} onChange={changePeriod} />
      <Banner message={error} />

      {loading && !stats ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={110} radius={14} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Skeleton height={84} radius={14} style={{ flex: 1, width: undefined }} />
            <Skeleton height={84} radius={14} style={{ flex: 1, width: undefined }} />
          </View>
          <Skeleton height={140} radius={14} />
          <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>
            Chargement… le premier appel peut être lent si le serveur était en veille.
          </Text>
        </View>
      ) : stats ? (
        <>
          <Card style={{ gap: 8, padding: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="wallet-outline" size={17} color={c.primary} />
              <Text style={{ color: c.muted, fontSize: 13 }}>Patrimoine total</Text>
            </View>
            <Text style={{ color: c.text, fontSize: 29, fontWeight: '800' }} numberOfLines={1} adjustsFontSizeToFit>
              {formatAmount(totalBalance, currency)}
            </Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>
              Résultat du mois :{' '}
              <Text style={{ color: stats.balance >= 0 ? c.income : c.expense, fontWeight: '700' }}>
                {stats.balance >= 0 ? '+' : ''}{formatAmount(stats.balance, currency)}
              </Text>
            </Text>
          </Card>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <StatCard
              label="Revenus"
              value={formatAmount(stats.totalIncome, currency)}
              change={stats.incomeChange}
              color={c.income}
              positiveIsGood
              icon="trending-up-outline"
            />
            <StatCard
              label="Dépenses"
              value={formatAmount(stats.totalExpense, currency)}
              change={stats.expenseChange}
              color={c.expense}
              positiveIsGood={false}
              icon="trending-down-outline"
            />
          </View>
          <StatCard
            label="Solde du mois"
            value={formatAmount(stats.balance, currency)}
            change={stats.balanceChange}
            color={stats.balance >= 0 ? c.income : c.expense}
            positiveIsGood
            icon="wallet-outline"
          />

          {wallets.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Mes portefeuilles & comptes</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {wallets.map((w) => (
                  <Card key={w._id} style={{ minWidth: 150, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: w.color || c.primary }} />
                      <Text style={{ color: c.muted, fontSize: 13 }} numberOfLines={1}>
                        {w.name}
                      </Text>
                    </View>
                    <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }} numberOfLines={1}>
                      {formatAmount(w.balance, currency)}
                    </Text>
                  </Card>
                ))}
              </ScrollView>
            </View>
          )}

          {upcoming.length > 0 && (
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Prochainement</Text>
                  <Text style={{ color: c.muted, fontSize: 12 }}>
                    {upcoming.length} prélèvement{upcoming.length > 1 ? 's' : ''} dans les 30 prochains jours
                  </Text>
                </View>
                <Text style={{ color: c.expense, fontSize: 14, fontWeight: '700' }}>
                  {formatAmount(upcomingTotal, currency)}
                </Text>
              </View>
              {upcoming.map((item) => {
                const due = new Date(item.nextDueDate);
                const days = Math.round((startOfDay(due).getTime() - todayStart.getTime()) / DAY_MS);
                const dueLabel = days <= 0 ? "Aujourd'hui" : days === 1 ? 'Demain' : `Dans ${days} jours`;
                return (
                  <View key={item._id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#f8717120', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="calendar-outline" size={16} color={c.expense} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }} numberOfLines={1}>
                        {item.description || item.category}
                      </Text>
                      <Text style={{ color: days <= 2 ? c.warn : c.muted, fontSize: 12 }}>
                        {dueLabel} · {formatDate(due)}
                      </Text>
                    </View>
                    <Text style={{ color: c.expense, fontSize: 13, fontWeight: '600' }}>
                      −{formatAmount(item.amount, currency)}
                    </Text>
                  </View>
                );
              })}
            </Card>
          )}

          {(insights.length > 0 || showBudget) && (
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="sparkles-outline" size={18} color="#c084fc" />
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Coach financier</Text>
              </View>
              {showBudget && !budgetInfo ? (
                <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>
                  Estimation du budget par jour indisponible : impossible de charger tes budgets, objectifs ou
                  prélèvements. Tire pour actualiser.
                </Text>
              ) : null}
              {budgetInfo ? (
                <View style={{ padding: 14, borderRadius: 12, backgroundColor: c.inputBg, gap: 6 }}>
                  <Text style={{ color: c.muted, fontSize: 12 }}>
                    Après tes budgets et tes objectifs, ta marge libre est d'environ
                  </Text>
                  <Text
                    style={{ color: budgetInfo.perDay > 0 ? c.income : c.expense, fontSize: 24, fontWeight: '800' }}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {budgetInfo.perDay > 0 ? `${formatAmount(budgetInfo.perDay, currency)} / jour` : 'Plus de marge ce mois-ci'}
                  </Text>
                  <Text style={{ color: c.muted, fontSize: 12 }}>
                    sur {budgetInfo.daysLeft} jour{budgetInfo.daysLeft > 1 ? 's' : ''} restant{budgetInfo.daysLeft > 1 ? 's' : ''}
                  </Text>

                  {todayDataOk && budgetInfo.perDay > 0 ? (
                    <View style={{ gap: 3, marginTop: 4 }}>
                      <Text style={{ color: budgetInfo.leftToday >= 0 ? c.text : c.expense, fontSize: 14, fontWeight: '700' }}>
                        {budgetInfo.leftToday >= 0
                          ? `Aujourd'hui : il te reste ${formatAmount(budgetInfo.leftToday, currency)}`
                          : `Aujourd'hui : dépassé de ${formatAmount(Math.abs(budgetInfo.leftToday), currency)}`}
                      </Text>
                      <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>
                        {budgetInfo.spentTodayFree > 0
                          ? `Déjà dépensé aujourd'hui : ${formatAmount(budgetInfo.spentTodayFree, currency)} (hors budgets).`
                          : "Rien dépensé aujourd'hui hors de tes budgets."}
                        {budgetInfo.leftToday < 0 && budgetInfo.daysLeft > 1
                          ? ` Ta marge passe à ${formatAmount(budgetInfo.perDayTomorrow, currency)} / jour dès demain.`
                          : ''}
                      </Text>
                    </View>
                  ) : null}

                  <View style={{ gap: 4, marginTop: 8 }}>
                    {[
                      ['Solde du mois', budgetInfo.balance, 1],
                      ['Budgets : reste à dépenser', budgetInfo.budgetReserve, -1],
                      ['Prélèvements hors budget', budgetInfo.otherDue, -1],
                      ['Objectifs à alimenter', budgetInfo.goalReserve, -1],
                    ]
                      .filter(([label, amount]) => label === 'Solde du mois' || amount > 0)
                      .map(([label, amount, sign]) => (
                        <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                          <Text style={{ color: c.muted, fontSize: 12, flexShrink: 1 }}>{label}</Text>
                          <Text style={{ color: c.text, fontSize: 12 }}>
                            {sign < 0 ? '−' : ''}{formatAmount(amount, currency)}
                          </Text>
                        </View>
                      ))}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 6 }}>
                      <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>Reste libre</Text>
                      <Text style={{ color: budgetInfo.remaining > 0 ? c.income : c.expense, fontSize: 12, fontWeight: '700' }}>
                        {formatAmount(budgetInfo.remaining, currency)}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: c.muted, fontSize: 11, lineHeight: 16, marginTop: 4 }}>
                    Seules les dépenses hors budgets réduisent ta marge libre : les autres sont prises sur leur budget.
                  </Text>
                </View>
              ) : null}
              {insights.slice(0, 3).map((insight, index) => {
                const copy = InsightText({ insight, currency });
                if (!copy) return null;
                return (
                  <View key={`${insight.type}-${index}`} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: `${copy.color}20`, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={copy.icon} size={16} color={copy.color} />
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={{ color: copy.color, fontSize: 13, fontWeight: '600' }}>{copy.title}</Text>
                      <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>{copy.detail}</Text>
                    </View>
                  </View>
                );
              })}
            </Card>
          )}

          <Card style={{ gap: 12 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Dépenses par catégorie</Text>
            {categories.length === 0 ? (
              <Empty title="Aucune dépense ce mois-ci" hint="Ajoute une transaction avec le bouton + de l'onglet Transactions." />
            ) : (
              categories.map((item, index) => (
                <View key={item.category} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: c.text, fontSize: 14, flexShrink: 1 }} numberOfLines={1}>
                      {item.category}
                    </Text>
                    <Text style={{ color: c.muted, fontSize: 14 }}>{formatAmount(item.total, currency)}</Text>
                  </View>
                  <ProgressBar
                    ratio={stats.totalExpense > 0 ? item.total / stats.totalExpense : 0}
                    color={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                  />
                </View>
              ))
            )}
          </Card>

          <Card style={{ gap: 12 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Tendance sur 6 mois</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 110 }}>
              {trend.map((m, index) => (
                <View key={`${m.label}-${index}`} style={{ alignItems: 'center', flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 90 }}>
                    <View
                      style={{
                        width: 10,
                        height: Math.max(2, (m.income / trendMax) * 90),
                        borderRadius: 3,
                        backgroundColor: c.income,
                      }}
                    />
                    <View
                      style={{
                        width: 10,
                        height: Math.max(2, (m.expense / trendMax) * 90),
                        borderRadius: 3,
                        backgroundColor: c.expense,
                      }}
                    />
                  </View>
                  <Text style={{ color: c.muted, fontSize: 11 }}>{m.label}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Text style={{ color: c.income, fontSize: 12 }}>● Revenus</Text>
              <Text style={{ color: c.expense, fontSize: 12 }}>● Dépenses</Text>
            </View>
          </Card>

          <Card style={{ gap: 12 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Évolution du solde</Text>
            <View
              onLayout={(event) => setBalanceChartWidth(event.nativeEvent.layout.width)}
              style={{ height: chartHeight, position: 'relative' }}
            >
              {[chartTop, zeroY, chartHeight - chartBottom].map((y, index) => (
                <View
                  key={`grid-${index}`}
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: y,
                    height: 1,
                    backgroundColor: index === 1 ? c.border : `${c.border}80`,
                  }}
                />
              ))}
              {balancePoints.slice(1).map((point, index) => {
                const previous = balancePoints[index];
                const dx = point.x - previous.x;
                const dy = point.y - previous.y;
                const length = Math.sqrt(dx * dx + dy * dy);
                const angle = Math.atan2(dy, dx);
                return (
                  <View
                    key={`line-${index}`}
                    style={{
                      position: 'absolute',
                      left: (previous.x + point.x - length) / 2,
                      top: (previous.y + point.y) / 2 - 1.5,
                      width: length,
                      height: 3,
                      borderRadius: 2,
                      backgroundColor: c.primary,
                      transform: [{ rotate: `${angle}rad` }],
                    }}
                  />
                );
              })}
              {balancePoints.map((point, index) => (
                <View
                  key={`point-${index}`}
                  style={{
                    position: 'absolute',
                    left: point.x - 4,
                    top: point.y - 4,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: c.primary,
                    borderWidth: 1,
                    borderColor: c.card,
                  }}
                />
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {balanceTrend.map((item, index) => (
                <Text key={`${item.label}-${index}`} style={{ color: c.muted, fontSize: 11 }}>
                  {item.label}
                </Text>
              ))}
            </View>
          </Card>

          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <View style={{ padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ gap: 3 }}>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Dernières transactions</Text>
                <Text style={{ color: c.muted, fontSize: 12 }}>Aperçu récent de ton compte</Text>
              </View>
              <Pressable
                onPress={() => router.push('/transactions')}
                accessibilityRole="button"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
              >
                <Text style={{ color: c.primary, fontSize: 12, fontWeight: '600' }}>Voir tout</Text>
                <Ionicons name="arrow-forward" size={14} color={c.primary} />
              </Pressable>
            </View>
            {recentTransactions.length === 0 ? (
              <Empty title="Aucune transaction récente" hint="Ajoute une opération pour la voir apparaître ici." />
            ) : (
              recentTransactions.map((item) => {
                const isIncome = item.type === 'revenu';
                const isTransfer = item.type === 'transfert';
                const amountColor = isTransfer ? c.muted : isIncome ? c.income : c.expense;
                const title = item.description || (isTransfer ? 'Virement interne' : item.category);
                return (
                  <Pressable
                    key={item._id}
                    onPress={() => router.push({ pathname: '/transaction', params: { tx: JSON.stringify(item) } })}
                    accessibilityRole="button"
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingHorizontal: 16,
                      paddingVertical: 13,
                      borderTopWidth: 1,
                      borderTopColor: c.border,
                      backgroundColor: pressed ? c.inputBg : 'transparent',
                    })}
                  >
                    <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: `${amountColor}20`, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons
                        name={isTransfer ? 'swap-horizontal-outline' : isIncome ? 'arrow-up-outline' : 'arrow-down-outline'}
                        size={16}
                        color={amountColor}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }} numberOfLines={1}>{title}</Text>
                      <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={1}>
                        {[item.category, formatDate(item.date)].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <Text style={{ color: amountColor, fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
                      {isTransfer ? '⇄ ' : isIncome ? '+' : '−'}{formatAmount(item.amount, currency)}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
}
