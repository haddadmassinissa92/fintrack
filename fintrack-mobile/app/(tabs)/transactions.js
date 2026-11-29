// app/(tabs)/transactions.js
//
// Liste des transactions : recherche, filtre par type, défilement infini
// (page par page), tirer pour rafraîchir, appui = modifier, appui long = supprimer.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Chips, Empty, Loading } from '../../src/components/ui';
import { deleteTransaction, fetchTransactions } from '../../src/api/endpoints';
import { errMsg } from '../../src/api/client';
import { useCurrentCurrency } from '../../src/hooks/useCurrentCurrency';
import { useTheme } from '../../src/theme';
import { formatAmount, formatDate } from '../../src/lib/format';

const PAGE_SIZE = 20;

const FILTERS = [
  { value: '', label: 'Tout' },
  { value: 'dépense', label: 'Dépenses' },
  { value: 'revenu', label: 'Revenus' },
  { value: 'transfert', label: 'Virements' },
];

function Row({ item, currency, onPress, onLongPress }) {
  const { c } = useTheme();
  const isTransfer = item.type === 'transfert';
  const isIncome = item.type === 'revenu';
  const color = isTransfer ? c.muted : isIncome ? c.income : c.expense;
  const sign = isTransfer ? '' : isIncome ? '+' : '-';
  const subtitle = isTransfer
    ? `${item.wallet?.name || '?'} → ${item.toWallet?.name || '?'}`
    : [item.description, item.wallet?.name].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: pressed ? c.inputBg : c.card,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>
          {item.category}
        </Text>
        {subtitle ? (
          <Text style={{ color: c.muted, fontSize: 13 }} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        <Text style={{ color: c.muted, fontSize: 12 }}>{formatDate(item.date)}</Text>
      </View>
      <Text style={{ color, fontSize: 15, fontWeight: '700' }}>
        {sign}
        {formatAmount(item.amount, currency)}
      </Text>
    </Pressable>
  );
}

export default function Transactions() {
  const { c } = useTheme();
  const router = useRouter();
  const currency = useCurrentCurrency();

  const [type, setType] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);
  const appliedSearch = useRef('');

  // On n'interroge pas le serveur à chaque lettre tapée : 400 ms après la dernière
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next !== appliedSearch.current) {
        appliedSearch.current = next;
        setLoading(true);
        setSearch(next);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (pageToLoad, append) => {
      const id = ++requestId.current;
      try {
        const params = { page: pageToLoad, limit: PAGE_SIZE };
        if (type) params.type = type;
        if (search) params.search = search;
        const data = await fetchTransactions(params);
        if (id !== requestId.current) return;
        setItems((previous) => (append ? [...previous, ...data.transactions] : data.transactions));
        setPage(data.page);
        setHasMore(Boolean(data.hasMore));
        setError(null);
      } catch (e) {
        if (id !== requestId.current) return;
        setError(errMsg(e));
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [type, search],
  );

  // Repart de la page 1 à chaque retour sur l'écran et à chaque changement de filtre
  useFocusEffect(
    useCallback(() => {
      loadPage(1, false);
    }, [loadPage]),
  );

  const onEndReached = () => {
    if (!hasMore || loadingMore || loading || refreshing) return;
    setLoadingMore(true);
    loadPage(page + 1, true);
  };

  const changeType = (value) => {
    setLoading(true);
    setType(value);
  };

  const openEditor = (item) =>
    router.push({ pathname: '/transaction', params: { tx: JSON.stringify(item) } });

  const confirmDelete = (item) => {
    Alert.alert(
      'Supprimer cette transaction ?',
      `${item.category} · ${formatAmount(item.amount, currency)}`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTransaction(item._id);
              setItems((previous) => previous.filter((t) => t._id !== item._id));
            } catch (e) {
              Alert.alert('Suppression impossible', errMsg(e));
            }
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ padding: 16, gap: 12 }}>
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder="Rechercher dans les descriptions…"
          placeholderTextColor={c.muted}
          autoCapitalize="none"
          returnKeyType="search"
          style={{
            backgroundColor: c.card,
            color: c.text,
            borderColor: c.border,
            borderWidth: 1,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 10,
            fontSize: 15,
          }}
        />
        <Chips options={FILTERS} value={type} onChange={changeType} />
        <Banner message={error} />
      </View>

      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <Row
              item={item}
              currency={currency}
              onPress={() => openEditor(item)}
              onLongPress={() => confirmDelete(item)}
            />
          )}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadPage(1, false);
              }}
              tintColor={c.primary}
            />
          }
          ListEmptyComponent={
            <Empty
              title={search || type ? 'Aucun résultat' : 'Aucune transaction'}
              hint={search || type ? 'Essaie un autre filtre.' : 'Appuie sur le bouton + pour ajouter la première.'}
            />
          }
          ListFooterComponent={loadingMore ? <ActivityIndicator color={c.primary} style={{ margin: 16 }} /> : null}
          contentContainerStyle={{ paddingBottom: 96 }}
        />
      )}

      <Pressable
        onPress={() => router.push('/transaction')}
        accessibilityRole="button"
        accessibilityLabel="Ajouter une transaction"
        style={({ pressed }) => ({
          position: 'absolute',
          right: 20,
          bottom: 20,
          width: 58,
          height: 58,
          borderRadius: 29,
          backgroundColor: c.primary,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.85 : 1,
          elevation: 4,
        })}
      >
        <Ionicons name="add" size={30} color={c.primaryText} />
      </Pressable>
    </View>
  );
}
