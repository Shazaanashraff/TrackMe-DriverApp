import React, { useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StatusBar, View, StyleSheet } from 'react-native';
// react-native's own SafeAreaView is a no-op on Android; only this one applies insets there.
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useAuth } from '../context/AuthContext';
import { connectSocket } from '../services/socket';
import { useMyVehicleQuery } from '../hooks/vehicle';
import { useRouteDetailsQuery } from '../hooks/route';
import { useCreateJourney, useCustomRouteQuery, useRouteRecorder } from '../hooks/customRoute';
import { discardRecording, peekInterruptedRecording, restoreRecording } from '../services/routeRecorder';
import { useTrackingSession } from '../hooks/useTrackingSession';
import { useLocationBroadcast } from '../hooks/useLocationBroadcast';
import { useBackgroundTracking } from '../hooks/useBackgroundTracking';
import { getBufferedCount, onShiftRefused, subscribeToBufferCount } from '../services/locationDispatch';
import BackgroundLocationDisclosure from '../features/dashboard/BackgroundLocationDisclosure';
import { theme } from '../theme';
import AppText from '../components/ui/AppText';
import OfflineBanner from '../components/ui/OfflineBanner';
import PressableScale from '../components/ui/PressableScale';
import ConfirmSheet from '../components/ui/ConfirmSheet';
import DutyHero from '../features/dashboard/DutyHero';
import VehicleCard from '../features/dashboard/VehicleCard';
import OnBoardCard from '../features/dashboard/OnBoardCard';
import CustomRouteCard from '../features/dashboard/CustomRouteCard';
import JourneyPicker from '../features/dashboard/JourneyPicker';
import SetUpJourneyCard from '../features/dashboard/SetUpJourneyCard';
import {
  Journey,
  JOURNEY_LABEL,
  availableJourneys,
  canSetUp,
  defaultJourney,
  journeyProgress,
} from '../features/dashboard/journeys';
import StopNameSheet from '../features/dashboard/StopNameSheet';
import { describeRunOutcome, describeStopResult } from '../features/dashboard/customRouteMessages';
import { useSocketConnection } from '../features/dashboard/useSocketConnection';
import BroadcastPanel from '../features/communications/BroadcastPanel';

type Vehicle = {
  vehicleId?: string;
  _id?: string;
  routeId?: string;
  assignedRoute?: string;
  vehicleName?: string;
  routeName?: string;
  registrationNumber?: string;
  shuttle?: { _id: string; name: string; status: string; assignmentVersion: number } | null;
};

function unwrap<T>(response: unknown): T {
  return ((response as { data?: T })?.data ?? response) as T;
}

// Persisted so a driver whose vehicle was unassigned while the app was closed
// still sees the distinct "removed" message (not "never registered") on
// reopen, rather than only within the session that saw it happen — issue #21.
const HAD_VEHICLE_KEY = 'driver_had_vehicle_before';

const KEEP_AWAKE_TAG = 'driver-on-duty';

type Props = {
  navigation: { navigate: (screen: string, params?: Record<string, unknown>) => void };
};

const DriverDashboard = ({ navigation }: Props) => {
  const { user, token } = useAuth() as { user: { name?: string } | null; token: string | null };

  const myVehicleQuery = useMyVehicleQuery();
  useEffect(() => {
    if (!token) return undefined;
    const socket = connectSocket(token);
    const refreshAssignment = () => myVehicleQuery.refetch?.();
    // Reconcile changes missed while the device was offline.
    socket.on('connect', refreshAssignment);
    socket.on('driver:assignment', refreshAssignment);
    return () => {
      socket.off('connect', refreshAssignment);
      socket.off('driver:assignment', refreshAssignment);
    };
  }, [token, myVehicleQuery.refetch]);
  const vehicle = unwrap<Vehicle>(myVehicleQuery.data) as Vehicle | null;
  const vehicleId = vehicle?.vehicleId || vehicle?._id || '';
  const routeId = vehicle?.routeId || vehicle?.assignedRoute || '';
  const hasVehicle = !!vehicle;

  // QR boarding is the manager's per-route switch (Route.qrEnabled). Off, or no
  // route yet, means this shuttle doesn't scan passes, so the On board card and
  // the scanner stay out of the way.
  const routeQuery = useRouteDetailsQuery(routeId || undefined);
  const qrBoarding = hasVehicle && routeQuery.data?.qrEnabled === true;

  const [hadVehicleBefore, setHadVehicleBefore] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(HAD_VEHICLE_KEY).then((v) => {
      if (v === 'true') setHadVehicleBefore(true);
    });
  }, []);
  useEffect(() => {
    if (hasVehicle) {
      setHadVehicleBefore(true);
      AsyncStorage.setItem(HAD_VEHICLE_KEY, 'true').catch(() => {});
    }
  }, [hasVehicle]);

  const session = useTrackingSession();
  const tracking = session.status === 'tracking';
  // A shift started with no signal ('pending') is on duty locally: the GPS
  // pipeline runs and buffers, the screen stays awake, background tracking is
  // eligible. It just hasn't reached the server yet (chunk 1).
  const onDuty = tracking || session.status === 'pending';

  // A custom-route vehicle records its first rides: the same GO -> End journey the
  // driver always does, with the GPS track kept for the manager's route.
  const customRouteQuery = useCustomRouteQuery();
  const customRouteData = hasVehicle ? customRouteQuery.data ?? null : null;

  // A shuttle that runs two journeys (morning pickup, afternoon drop) lets the driver say
  // which one this ride is. A single-route vehicle, or an older backend, shows no choice.
  const journeys = availableJourneys(customRouteData);
  const journeyChoice = journeys.length > 1;
  const [pickedJourney, setPickedJourney] = useState<Journey | null>(null);
  const journey: Journey = pickedJourney && journeys.includes(pickedJourney)
    ? pickedJourney
    : defaultJourney(journeys);
  const customRoute = journeyChoice ? journeyProgress(customRouteData, journey) : customRouteData;
  const createJourney = useCreateJourney();
  const recordingRides = customRoute?.status === 'RECORDING';
  const recorder = useRouteRecorder({
    enabled: recordingRides,
    onDuty,
    vehicleId,
    routeId: journeyChoice ? customRoute?.routeId : undefined,
  });
  const [stopNotice, setStopNotice] = useState('');
  useEffect(() => {
    if (!stopNotice) return undefined;
    const timer = setTimeout(() => setStopNotice(''), 3000);
    return () => clearTimeout(timer);
  }, [stopNotice]);
  const background = useBackgroundTracking(onDuty);
  const broadcast = useLocationBroadcast({
    active: onDuty,
    vehicleId,
    routeId,
    backgroundActive: background.isActive,
  });
  const { connecting } = useSocketConnection(token);

  const [bufferedCount, setBufferedCount] = useState(getBufferedCount());
  useEffect(() => subscribeToBufferCount(setBufferedCount), []);

  // While on duty in the foreground, don't let the screen sleep and silently
  // demote a foreground-only shift into no shift at all.
  useEffect(() => {
    if (!onDuty || background.isActive) return undefined;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [onDuty, background.isActive]);

  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [enablingBackground, setEnablingBackground] = useState(false);

  // "Go on duty" failing server-side (e.g. bus already tracked elsewhere) was captured
  // in session.error but never shown to the driver — see issue #20. Fires once per new
  // error instance (a fresh AppError object each failed start() call).
  useEffect(() => {
    if (session.status === 'error' && session.error) {
      if (session.error.kind === 'shift-ended') {
        Alert.alert('Journey ended', session.error.message);
        void myVehicleQuery.refetch();
        return;
      }
      Alert.alert("Couldn't go on duty", session.error.message);
    }
  }, [session.status, session.error]); // eslint-disable-line react-hooks/exhaustive-deps

  // A fix the server refuses for good ends the shift here too (see
  // locationDispatch SHIFT_ENDING_CODES).
  const endByServer = session.endByServer;
  useEffect(() => onShiftRefused(() => endByServer?.()), [endByServer]);

  // A failed stop-tracking ack leaves status at 'tracking' rather than
  // flipping to 'idle' (issue #12) — surface it the same way as a failed
  // start so the driver knows to try End journey again.
  useEffect(() => {
    if (session.status === 'tracking' && session.error) {
      Alert.alert("Couldn't confirm you're off duty", session.error.message);
    }
  }, [session.status, session.error]);


  const handleStart = () => {
    if (!journeyChoice) return session.start(vehicleId);
    // The chosen journey must exist before riders can be told which way the vehicle is going.
    if (!customRoute) {
      Alert.alert(
        `Set up the ${JOURNEY_LABEL[journey]} journey first`,
        `Tap "Set up ${JOURNEY_LABEL[journey]} journey" below, or pick the other journey.`,
      );
      return undefined;
    }
    // Remember the choice so it cannot flip (e.g. at noon) in the middle of the ride.
    setPickedJourney(journey);
    return session.start(vehicleId, journey);
  };

  const handleSetUpJourney = () => {
    createJourney.mutate(journey, {
      onError: (error: unknown) => {
        Alert.alert(`Couldn't set up the ${JOURNEY_LABEL[journey]} journey`, (error as Error)?.message || 'Try again in a moment.');
      },
    });
  };

  const handleEnableBackground = async () => {
    setEnablingBackground(true);
    const granted = await background.enableBackground();
    setEnablingBackground(false);
    if (!granted) {
      background.dismissOffer();
      Alert.alert(
        'Location sharing will pause',
        "Without background access your vehicle stops broadcasting when your screen locks. You can turn this on later in your phone's settings.",
      );
    }
  };

  const showOutcome = (outcome: Parameters<typeof describeRunOutcome>[0] | null) => {
    const message = outcome ? describeRunOutcome(outcome) : null;
    if (message) Alert.alert(message.title, message.body);
  };

  // Ending the journey also sends the ride being recorded (or saves it for later when
  // there is no signal). Off a custom route this is exactly what it always was.
  const handleStop = async () => {
    setShowEndConfirm(false);
    const outcome = recorder.isRecording ? await recorder.finish() : null;
    session.stop(vehicleId);
    showOutcome(outcome);
  };

  // The stop's position is saved on the tap; the name is asked for straight after, once
  // the vehicle is stationary, and can be skipped.
  const [namingStop, setNamingStop] = useState<number | null>(null);
  const handleAddStop = () => {
    const result = recorder.addStop();
    setStopNotice(describeStopResult(result));
    if (result.ok) setNamingStop(result.stop.t);
  };
  const handleSaveStopName = (name: string) => {
    if (namingStop !== null && name && recorder.nameStop(namingStop, name)) {
      setStopNotice(`Stop saved as "${name}"`);
    }
    setNamingStop(null);
  };

  const handleDiscardRide = () => {
    Alert.alert('Discard this ride?', 'It will not count towards your route.', [
      { text: 'Keep recording', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => { void recorder.discard(); } },
    ]);
  };

  // A ride cut off by a crash or a killed app is offered back once, before a new shift.
  useEffect(() => {
    if (!recordingRides || onDuty) return undefined;
    let cancelled = false;
    void peekInterruptedRecording().then((saved) => {
      if (cancelled || !saved) return;
      Alert.alert('Unfinished ride', 'Your last ride was cut off. Send what was recorded, or throw it away?', [
        { text: 'Throw away', style: 'destructive', onPress: () => { void discardRecording(); } },
        {
          text: 'Send it',
          onPress: () => {
            void restoreRecording().then(() => recorder.finish()).then(showOutcome);
          },
        },
      ]);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingRides, onDuty]);

  const firstName = user?.name?.split(' ')[0];

  // Pull down on Home to re-check the vehicle assignment and route right away,
  // instead of waiting for the manager's change to arrive over the socket.
  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([myVehicleQuery.refetch(), routeQuery.refetch?.()]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.safeArea}>
        <OfflineBanner />
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.color.primary[500]}
              colors={[theme.color.primary[500]]}
            />
          )}
        >
          <DutyHero
            firstName={firstName}
            vehicleName={vehicle?.shuttle?.name || vehicle?.vehicleName}
            status={session.status}
            isReconnecting={session.isReconnecting}
            connecting={connecting}
            permission={broadcast.permission}
            lastFix={onDuty ? broadcast.lastFix : null}
            lostConnection={session.status === 'tracking' ? broadcast.lostConnection : false}
            bufferedCount={bufferedCount}
            hasVehicle={hasVehicle}
            hadVehicleBefore={hadVehicleBefore}
            onGoPress={handleStart}
            onEndPress={() => setShowEndConfirm(true)}
          />

          {journeyChoice ? (
            <JourneyPicker
              journeys={journeys}
              selected={journey}
              onSelect={setPickedJourney}
              locked={onDuty}
            />
          ) : null}

          {journeyChoice && !customRoute && canSetUp(customRouteData, journey) ? (
            <SetUpJourneyCard
              journey={journey}
              loading={createJourney.isPending}
              onSetUp={handleSetUpJourney}
            />
          ) : null}

          {customRoute && customRoute.status !== 'ACTIVE' ? (
            <CustomRouteCard
              journeyLabel={journeyChoice ? JOURNEY_LABEL[journey] : undefined}
              status={customRoute.status}
              acceptedRuns={customRoute.acceptedRuns}
              requiredRuns={customRoute.requiredRuns}
              onDuty={onDuty}
              distanceMeters={recorder.distanceMeters}
              stopCount={recorder.stopCount}
              lastStopName={recorder.lastStopName}
              onAddStop={handleAddStop}
              onDiscard={handleDiscardRide}
              notice={stopNotice}
            />
          ) : null}

          <AppText variant="overline" color={theme.color.text.muted} style={styles.sectionTitle}>
            {vehicle?.shuttle ? `${vehicle.shuttle.name} · YOUR VEHICLE` : 'YOUR VEHICLE'}
          </AppText>
          <VehicleCard
            vehicle={vehicle ? { ...vehicle, routeName: vehicle.routeName || routeQuery.data?.routeName } : vehicle}
          />

          {qrBoarding ? (
            <OnBoardCard vehicleId={vehicleId} onPress={() => navigation.navigate('BoardingRoster', { vehicleId })} />
          ) : null}

          <AppText variant="overline" color={theme.color.text.muted} style={styles.sectionTitleSpaced}>QUICK ACTIONS</AppText>

          {qrBoarding ? (
            <PressableScale
              testID="scan-rider-qr-row"
              accessibilityRole="button"
              style={({ pressed }) => [styles.quickActionBlock, pressed && styles.quickActionBlockPressed]}
              onPress={() => navigation.navigate('QRScanner', { vehicleId })}
            >
              <View style={styles.quickActionIcon}>
                <Ionicons name="scan-outline" size={20} color={theme.color.primary[600]} />
              </View>
              <View style={styles.quickActionText}>
                <AppText variant="body" weight="medium" color={theme.color.primary[900]}>Scan rider QR</AppText>
                <AppText variant="label" color={theme.color.text.secondary}>Record boarding or alighting</AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.color.primary[300]} />
            </PressableScale>
          ) : null}

          <BroadcastPanel navigation={navigation} />
        </ScrollView>
      </SafeAreaView>

      <BackgroundLocationDisclosure
        visible={background.shouldOfferUpgrade && broadcast.permission === 'granted'}
        loading={enablingBackground}
        onAllow={handleEnableBackground}
        onDismiss={background.dismissOffer}
      />

      <StopNameSheet
        visible={namingStop !== null}
        onSave={handleSaveStopName}
        onSkip={() => setNamingStop(null)}
      />
      <ConfirmSheet
        visible={showEndConfirm}
        title="End this journey?"
        message="Riders will stop seeing your vehicle."
        confirmLabel="End journey"
        onConfirm={handleStop}
        onCancel={() => setShowEndConfirm(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.color.surface.page,
  },
  safeArea: {
    flex: 1,
    backgroundColor: theme.color.surface.page,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.space[3],
    paddingBottom: theme.space[6],
  },
  sectionTitle: {
    marginBottom: theme.space[2],
    marginTop: theme.space[1],
    paddingHorizontal: theme.space[1],
  },
  sectionTitleSpaced: {
    marginTop: theme.space[4],
    marginBottom: theme.space[2],
    paddingHorizontal: theme.space[1],
  },
  quickActionBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.color.primary[50],
    borderRadius: theme.radius.card,
    padding: theme.space[3],
    marginBottom: theme.space[4],
    borderWidth: 1,
    borderColor: theme.color.primary[100],
  },
  quickActionBlockPressed: {
    backgroundColor: theme.color.primary[100],
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.color.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.space[3],
    ...theme.elevation.card,
  },
  quickActionText: {
    flex: 1,
  },
});

export default DriverDashboard;
