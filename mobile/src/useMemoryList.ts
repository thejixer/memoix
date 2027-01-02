import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { subscribeHealthStatus } from './healthSync';
import type { MemoryPage, MemorySortOrder } from './database';

const batchSize = 40;

export function useMemoryList<T>(
  loadPage: (limit: number, offset: number, order: MemorySortOrder) => Promise<MemoryPage>,
  loadSummary: () => Promise<T>,
  delay = 0,
) {
  const [sortOrder, setSortOrder] = useState<MemorySortOrder>('newest');
  const [page, setPage] = useState<MemoryPage>({ items: [], total: 0 });
  const [summary, setSummary] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failure, setFailure] = useState<Error | null>(null);
  const active = useRef<{ busy: boolean } | null>(null);
  const previous = useRef<{ loadPage: typeof loadPage; order: MemorySortOrder; limit: number } | null>(null);

  const startRefresh = useCallback(() => {
    const request = { busy: true };
    active.current = request;
    // On return, refresh the entire loaded range without unmounting the existing cards.
    const last = previous.current;
    const sameList = last?.loadPage === loadPage && last.order === sortOrder;
    const limit = sameList ? last.limit : batchSize;
    // Reordering keeps the same filters and counts. Keep them visible until the new page arrives.
    if (last?.loadPage !== loadPage) {
      setPage({ items: [], total: 0 });
      setSummary(undefined);
    }
    setFailure(null);
    setLoading(true);
    setLoadingMore(false);
    const refresh = async () => {
      try {
        const [result, info] = await Promise.all([loadPage(limit, 0, sortOrder), loadSummary()]);
        if (active.current !== request) return;
        previous.current = { loadPage, order: sortOrder, limit };
        setPage(result);
        setSummary(info);
      } catch (error) {
        if (active.current === request) setFailure(error as Error);
      } finally {
        if (active.current === request) {
          request.busy = false;
          setLoading(false);
        }
      }
    };
    const timer = setTimeout(refresh, delay);
    return () => {
      clearTimeout(timer);
      active.current = null;
    };
  }, [delay, loadPage, loadSummary, sortOrder]);

  useFocusEffect(useCallback(() => {
    let cancel = startRefresh();
    const unsubscribe = subscribeHealthStatus(() => {
      cancel();
      cancel = startRefresh();
    });
    return () => {
      unsubscribe();
      cancel();
    };
  }, [startRefresh]));

  const onScroll = async ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const request = active.current;
    if (!request || request.busy || loading || loadingMore || page.items.length >= page.total) return;
    const { contentOffset, layoutMeasurement, contentSize } = nativeEvent;
    if (contentOffset.y + layoutMeasurement.height < contentSize.height - 240) return;
    request.busy = true;
    setLoadingMore(true);
    try {
      const result = await loadPage(batchSize, page.items.length, sortOrder);
      if (active.current !== request) return;
      const items = [...page.items, ...result.items];
      previous.current = { loadPage, order: sortOrder, limit: Math.max(batchSize, items.length) };
      setPage({ items, total: result.total });
    } catch (error) {
      if (active.current === request) setFailure(error as Error);
    } finally {
      if (active.current === request) {
        request.busy = false;
        setLoadingMore(false);
      }
    }
  };

  return {
    memories: page.items, totalMemories: page.total, summary, sortOrder, onScroll,
    loading, loadingMore, failure, setFailure,
    toggleSortOrder: () => setSortOrder(order => order === 'newest' ? 'oldest' : 'newest'),
  };
}
