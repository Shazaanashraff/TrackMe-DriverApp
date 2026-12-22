// Unmounted (2026-10-06): the Trips tab is hidden in AppNavigator until ending a journey
// records a trip. Kept with its tests so the tab can return once the backend logs trips.
import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StatusBar, StyleSheet, View } from 'react-native';
// react-native's own SafeAreaView is a no-op on Android; only this one applies insets there.
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useDriverTripsQuery } from '../hooks/trips';
import { theme } from '../theme';
import AppText from '../components/ui/AppText';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import OfflineBanner from '../components/ui/OfflineBanner';
import { formatTime } from '../helpers/formatters';

const TripHistoryScreen = () => {
  // Shared TanStack Query cache (see docs/DATA_LAYER.md) — gives an instant cached
  // list on revisit and, unlike the old useState/useEffect version, never clears the
  // list to [] just because a background refresh failed (issue #15).
  const { data, isLoading, isError, refetch } = useDriverTripsQuery();
  const [refreshing, setRefreshing] = useState(false);
  const trips = data?.trips || [];

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const renderTrip = useCallback(({ item }) => {
    const tripDate = new Date(item.journeyDate).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const routeTitle = item.routeId?.source && item.routeId?.destination
      ? `${item.routeId.source} → ${item.routeId.destination}`
      : 'Route unavailable';

    const metrics = [];
    metrics.push(tripDate);
    if (typeof item.totalPassengers === 'number') {
      metrics.push(`${item.totalPassengers} ${item.totalPassengers === 1 ? 'passenger' : 'passengers'}`);
    }
    if (typeof item.totalDistance === 'number' && item.totalDistance > 0) {
      metrics.push(`${item.totalDistance.toFixed(1)} km`);
    }

    return (
      <Card style={styles.tripCard}>
        <View style={styles.tripRow}>
          <View style={styles.iconBadge}>
            <Ionicons name="bus" size={20} color={theme.color.primary[500]} />
          </View>
          <View style={styles.textBlock}>
            <AppText variant="body" weight="medium" numberOfLines={1}>
              {routeTitle}
            </AppText>
            <AppText variant="caption" color={theme.color.text.muted} numberOfLines={1}>
              {metrics.join(' • ')}
            </AppText>
          </View>
          {item.startTime ? (
            <AppText variant="caption" color={theme.color.text.muted}>{formatTime(item.startTime)}</AppText>
          ) : null}
        </View>
      </Card>
    );
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <OfflineBanner />
      <View style={styles.header}>
        <AppText variant="h1">Trips</AppText>
        <AppText variant="label" color={theme.color.text.secondary}>Your completed journeys</AppText>
      </View>

      {isLoading ? (
        <View style={styles.listContent}>
          <Skeleton height={92} style={styles.skeletonRow} />
          <Skeleton height={92} style={styles.skeletonRow} />
          <Skeleton height={92} />
        </View>
      ) : (
        <FlatList
          data={trips}
          keyExtractor={(item) => String(item._id)}
          renderItem={renderTrip}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            isError ? (
              <EmptyState
                fill
                icon="cloud-offline-outline"
                title="Couldn't load your trips"
                subtitle="Connect to the internet and pull down to try again."
              />
            ) : (
              <EmptyState
                fill
                icon="receipt-outline"
                title="No trips yet"
                subtitle="Finish a journey and it will show up here."
              />
            )
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.color.primary[500]} />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.color.surface.page,
  },
  header: {
    padding: theme.space[5],
    paddingBottom: theme.space[3],
  },
  listContent: {
    padding: theme.space[5],
    paddingTop: 0,
    paddingBottom: theme.space[8],
    // Lets the empty state claim the full remaining height instead of stranding
    // itself under the header.
    flexGrow: 1,
  },
  skeletonRow: {
    marginBottom: theme.space[3],
  },
  tripCard: {
    marginBottom: theme.space[3],
  },
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.control,
    backgroundColor: theme.color.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
  },
});

export default TripHistoryScreen;
