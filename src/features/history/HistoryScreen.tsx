import Ionicons from '@expo/vector-icons/Ionicons';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthContext';
import { Button, Screen, Text, Toast, colors, radius, spacing, typography } from '@/shared/ui';
import { useOnline } from '@/shared/ui/OfflineBanner';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/StateView';
import { useSlowRequest } from '@/shared/ui/useRequest';
import { HistoryCard } from './HistoryCard';
import { getHistory, type HistoryFilter } from './repository';

const filters: { label: string; value?: HistoryFilter }[] = [
  { label: 'Tất cả' },
  { label: 'Học xong', value: 'completed' },
  { label: 'Rời sớm', value: 'left_early' },
  { label: 'Chưa báo', value: 'unconfirmed' },
];

export function HistoryScreen() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>();

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const history = useInfiniteQuery({
    queryKey: ['schedule', 'history', session?.user.id, query, filter],
    queryFn: ({ pageParam }) => getHistory(query, filter, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: page => {
      const cursor: unknown = page.nextCursor;
      return typeof cursor === 'string' && cursor ? cursor : undefined;
    },
    enabled: !!session,
  });

  const online = useOnline();
  const slow = useSlowRequest(history.isFetching && !history.data);
  const retry = () => {
    if (!online) Toast('Chưa có mạng');
    void history.refetch({ cancelRefetch: false });
  };
  const failed = !history.isFetching && (history.isError || history.isPaused || !online);

  const items = history.data?.pages.flatMap(page => page.items)
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt)) ?? [];

  function reset() {
    setSearch('');
    setQuery('');
    setFilter(undefined);
  }

  return (
    <Screen title="Lịch sử" edges={['top', 'left', 'right']}>
      <View style={styles.controls}>
        <View style={styles.search}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            accessibilityLabel="Tìm buổi học"
            placeholder="Tìm buổi học"
            placeholderTextColor={colors.placeholder}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            style={styles.input}
          />
          {!!search && (
            <Pressable accessibilityRole="button" accessibilityLabel="Xóa từ khóa" onPress={() => setSearch('')} style={styles.clear}>
              <Ionicons name="close-circle" size={20} color={colors.neutral} />
            </Pressable>
          )}
        </View>
        <View style={styles.filters}>
          {filters.map(option => {
            const selected = filter === option.value;
            return (
              <Pressable key={option.label} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setFilter(option.value)}
                style={[styles.chip, selected && styles.activeChip]}>
                <Text variant="secondary" color={selected ? 'onPrimary' : 'text'} numberOfLines={1}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <HistoryCard item={item} onPress={() => router.push({ pathname: '/commitments/[id]', params: { id: item.id } })} />}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={{ paddingBottom: spacing.group, flexGrow: items.length ? 0 : 1 }}
        keyboardShouldPersistTaps="handled"
        refreshing={history.isRefetching}
        onRefresh={() => void history.refetch()}
        onEndReached={() => { if (history.hasNextPage && !history.isFetching) void history.fetchNextPage(); }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={history.isFetchingNextPage ? <ActivityIndicator style={{ margin: 16 }} color={colors.primary} /> : history.isFetchNextPageError ? (
          <Button title="Thử lại" variant="secondary" onPress={() => void history.fetchNextPage()} />
        ) : undefined}
        ListEmptyComponent={!history.data
          ? failed ? <ErrorState error={history.error} offline={!online} onRetry={retry} /> : <LoadingState slow={slow} />
          : <EmptyState icon="time-outline"
            title={query ? `Không tìm thấy “${query}”` : filter ? 'Không tìm thấy buổi học phù hợp' : 'Chưa có buổi học nào kết thúc'}
            action={query || filter ? { title: 'Xem tất cả', onPress: reset } : undefined} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 10, marginBottom: 12 },
  search: { backgroundColor: colors.neutralSoft, borderRadius: radius.group, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, minHeight: spacing.touch, gap: 8 },
  input: { ...typography.secondary, flex: 1, color: colors.text, paddingVertical: 10, paddingRight: 12, minHeight: spacing.touch },
  clear: { minWidth: spacing.touch, minHeight: spacing.touch, alignItems: 'center', justifyContent: 'center' },
  filters: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, minHeight: spacing.touch, borderRadius: radius.pill, backgroundColor: colors.neutralSoft },
  activeChip: { backgroundColor: colors.primary },
});
