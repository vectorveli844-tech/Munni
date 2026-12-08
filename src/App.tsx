import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  HardDriveDownload,
  Map as MapIcon,
  MessageSquareWarning,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
  Tent,
  FileCheck2,
  WifiOff,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from './firebase';
import {
  INITIAL_TRAIL_REPORTS,
  NEPAL_LODGES,
  NEPAL_TRAILS,
  OFFLINE_MAP_PACKS,
} from './data/nepalData';
import type {
  AdventureType,
  LodgeBookingItem,
  LodgeItem,
  NepalTrail,
  RecordedRouteItem,
  RegionId,
  TrackPoint,
  TrailReportItem,
  TrailWaypoint,
} from './types/nepal';
import { buildGpxXml, haversineKm } from './utils/gpx';
import { triggerHaptic } from './utils/haptics';
import {
  getCachedMapPacks,
  getLocalBookings,
  getLocalReports,
  getLocalRoutes,
  removeOfflineMapPack,
  saveLocalBooking,
  saveLocalReport,
  saveLocalRoute,
  saveOfflineMapPack,
} from './utils/offlineStorage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { TopographicMap } from './components/TopographicMap';
import { ElevationProfile } from './components/ElevationProfile';
import { TrailTrackerPanel } from './components/TrailTrackerPanel';
import { LodgesPanel } from './components/LodgesPanel';
import { PermitsGuidesGearPanel } from './components/PermitsGuidesGearPanel';
import { CommunityForumPanel } from './components/CommunityForumPanel';
import { EmergencySosModal } from './components/EmergencySosModal';
import { SettingsModal } from './components/SettingsModal';
import { PWAInstallButton } from './components/PWAInstallButton';

type AppTab = 'explore' | 'lodges' | 'permits' | 'community';

export default function App() {
  const isOnline = useOnlineStatus();

  // Theme & Accessibility (Light sun-readable vs OLED Black)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('himaltrail_theme') === 'black';
  });
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() => {
    return localStorage.getItem('himaltrail_haptics') !== 'false';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      localStorage.setItem('himaltrail_theme', 'black');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('himaltrail_theme', 'light');
    }
  }, [isDarkMode]);

  // Auth & Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<AppTab>('explore');
  const [adventureFilter, setAdventureFilter] = useState<AdventureType | 'all'>('all');
  const [selectedTrailId, setSelectedTrailId] = useState<string>(NEPAL_TRAILS[0].id);
  const [selectedWaypoint, setSelectedWaypoint] = useState<TrailWaypoint | null>(null);
  const [lodgeRegionFilter, setLodgeRegionFilter] = useState<RegionId | 'all'>('all');

  // Modals
  const [sosOpen, setSosOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Offline Map Packs
  const [cachedPacks, setCachedPacks] = useState<Record<string, number>>({});

  // Private ICE & Checklists
  const [emergencyContactName, setEmergencyContactName] = useState(
    () => localStorage.getItem('himaltrail_ice_name') || ''
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    () => localStorage.getItem('himaltrail_ice_phone') || ''
  );
  const [bloodType, setBloodType] = useState(
    () => localStorage.getItem('himaltrail_blood') || ''
  );
  const [gearCheckedIds, setGearCheckedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('himaltrail_gear') || '[]');
    } catch {
      return [];
    }
  });
  const [permitsObtainedIds, setPermitsObtainedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('himaltrail_permits') || '[]');
    } catch {
      return [];
    }
  });

  // Live GPS & Elevation Recording
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [useSimulator, setUseSimulator] = useState(true);
  const [recordedPoints, setRecordedPoints] = useState<TrackPoint[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedDistanceKm, setRecordedDistanceKm] = useState(0);
  const [recordedGainM, setRecordedGainM] = useState(0);
  const [userPosition, setUserPosition] = useState<TrackPoint | null>(null);
  const [nearbyWaypoint, setNearbyWaypoint] = useState<TrailWaypoint | null>(null);
  const alertedWaypointsRef = useRef<Set<string>>(new Set());
  const simProgressRef = useRef<number>(0);

  // Wearable Bluetooth Sensor
  const [wearableName, setWearableName] = useState<string | null>(null);
  const [wearableHr, setWearableHr] = useState<number | null>(null);

  // Domain Collections
  const [savedRoutes, setSavedRoutes] = useState<RecordedRouteItem[]>([]);
  const [publicRoutes, setPublicRoutes] = useState<RecordedRouteItem[]>([]);
  const [bookings, setBookings] = useState<LodgeBookingItem[]>([]);
  const [reports, setReports] = useState<TrailReportItem[]>(INITIAL_TRAIL_REPORTS);

  const visibleTrails = useMemo(
    () =>
      adventureFilter === 'all'
        ? NEPAL_TRAILS
        : NEPAL_TRAILS.filter((t) => t.adventureType === adventureFilter),
    [adventureFilter]
  );

  const activeTrail: NepalTrail = useMemo(() => {
    return (
      visibleTrails.find((t) => t.id === selectedTrailId) ||
      visibleTrails[0] ||
      NEPAL_TRAILS[0]
    );
  }, [visibleTrails, selectedTrailId]);

  // Boot: Check Firestore connection & load IndexedDB offline caches
  useEffect(() => {
    testConnection();
    getCachedMapPacks().then(setCachedPacks);
    getLocalRoutes().then((localR) => {
      if (localR.length) setSavedRoutes(localR);
    });
    getLocalBookings().then((localB) => {
      if (localB.length) setBookings(localB);
    });
    getLocalReports().then((localRep) => {
      if (localRep.length) {
        setReports((prev) => {
          const ids = new Set(localRep.map((r) => r.id));
          return [...localRep, ...prev.filter((p) => !ids.has(p.id))];
        });
      }
    });

    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load Firestore data once authReady
  const loadCloudData = useCallback(async (currentUser: User | null) => {
    // Public trail reports
    try {
      const repQ = query(
        collection(db, 'trail_reports'),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      const repSnap = await getDocs(repQ);
      const cloudReports: TrailReportItem[] = repSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          authorId: data.authorId,
          authorName: data.authorName,
          region: data.region,
          trailName: data.trailName,
          severity: data.severity,
          hazardType: data.hazardType,
          description: data.description,
          photoDataUrl: data.photoDataUrl,
          lat: data.lat,
          lon: data.lon,
          confirmCount: data.confirmCount || 1,
          createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
        };
      });
      if (cloudReports.length > 0) {
        setReports((prev) => {
          const cloudIds = new Set(cloudReports.map((c) => c.id));
          const localOnly = prev.filter((p) => !cloudIds.has(p.id));
          return [...cloudReports, ...localOnly];
        });
      }
    } catch {
      // Offline or unconfigured gracefully falls back to local/seeded reports
    }

    // Public shared routes
    try {
      const pubQ = query(
        collection(db, 'routes'),
        where('visibility', '==', 'public'),
        limit(20)
      );
      const pubSnap = await getDocs(pubQ);
      setPublicRoutes(
        pubSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            ownerName: data.ownerName,
            title: data.title,
            region: data.region,
            adventureType: data.adventureType,
            visibility: data.visibility,
            shareCode: data.shareCode,
            distanceKm: data.distanceKm,
            elevationGainM: data.elevationGainM,
            maxElevationM: data.maxElevationM,
            durationSec: data.durationSec,
            gpxData: data.gpxData,
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        })
      );
    } catch {
      // Gracefully ignore when offline
    }

    if (!currentUser) return;

    // User profile & private settings
    try {
      const privRef = doc(db, 'users', currentUser.uid, 'private', 'info');
      const privSnap = await getDoc(privRef);
      if (privSnap.exists()) {
        const p = privSnap.data();
        if (p.emergencyContactName) setEmergencyContactName(p.emergencyContactName);
        if (p.emergencyContactPhone) setEmergencyContactPhone(p.emergencyContactPhone);
        if (p.bloodType) setBloodType(p.bloodType);
        if (Array.isArray(p.gearCheckedIds)) setGearCheckedIds(p.gearCheckedIds);
        if (Array.isArray(p.permitsObtainedIds)) setPermitsObtainedIds(p.permitsObtainedIds);
        if (p.wearableDeviceName) setWearableName(p.wearableDeviceName);
      }

      const myRoutesQ = query(
        collection(db, 'routes'),
        where('ownerId', '==', currentUser.uid),
        limit(25)
      );
      const myRoutesSnap = await getDocs(myRoutesQ);
      if (!myRoutesSnap.empty) {
        const cloudUserRoutes: RecordedRouteItem[] = myRoutesSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            ownerName: data.ownerName,
            title: data.title,
            region: data.region,
            adventureType: data.adventureType,
            visibility: data.visibility,
            shareCode: data.shareCode,
            distanceKm: data.distanceKm,
            elevationGainM: data.elevationGainM,
            maxElevationM: data.maxElevationM,
            durationSec: data.durationSec,
            gpxData: data.gpxData,
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setSavedRoutes((prev) => {
          const ids = new Set(cloudUserRoutes.map((r) => r.id));
          return [...cloudUserRoutes, ...prev.filter((p) => !ids.has(p.id))];
        });
      }

      const myBookingsQ = query(
        collection(db, 'bookings'),
        where('userId', '==', currentUser.uid),
        limit(25)
      );
      const myBookingsSnap = await getDocs(myBookingsQ);
      if (!myBookingsSnap.empty) {
        const cloudBookings: LodgeBookingItem[] = myBookingsSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: data.userId,
            lodgeId: data.lodgeId,
            lodgeName: data.lodgeName,
            region: data.region,
            checkInDate: data.checkInDate,
            nights: data.nights,
            guests: data.guests,
            status: data.status,
            notes: data.notes,
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setBookings((prev) => {
          const ids = new Set(cloudBookings.map((b) => b.id));
          return [...cloudBookings, ...prev.filter((p) => !ids.has(p.id))];
        });
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.LIST, 'users/private');
      }
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    loadCloudData(user);
  }, [authReady, user, loadCloudData]);

  // Check URL for shared route (?route=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedId = params.get('route');
    if (sharedId) {
      setActiveTab('community');
    }
  }, []);

  // Waypoint proximity haptic detection
  const checkWaypointProximity = useCallback(
    (pos: TrackPoint) => {
      let closestNear: TrailWaypoint | null = null;
      for (const wpt of activeTrail.waypoints) {
        const distKm = haversineKm(pos.lat, pos.lon, wpt.lat, wpt.lon);
        if (distKm <= 0.35) {
          closestNear = wpt;
          if (!alertedWaypointsRef.current.has(wpt.id)) {
            alertedWaypointsRef.current.add(wpt.id);
            triggerHaptic(wpt.kind === 'hazard' ? 'offTrailWarning' : 'waypointApproach', hapticsEnabled);
          }
          break;
        }
      }
      setNearbyWaypoint(closestNear);
    },
    [activeTrail.waypoints, hapticsEnabled]
  );

  // GPS Recording Loop (Real Geolocation or Nepal Trail Simulator)
  useEffect(() => {
    if (!isRecording || isPaused) return;

    const secTimer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);

    if (useSimulator) {
      const simTimer = window.setInterval(() => {
        const pts = activeTrail.points;
        if (pts.length < 2) return;
        simProgressRef.current = Math.min(pts.length - 1, simProgressRef.current + 0.15);
        const idx = Math.floor(simProgressRef.current);
        const frac = simProgressRef.current - idx;
        const p1 = pts[idx];
        const p2 = pts[Math.min(pts.length - 1, idx + 1)];

        const nextPt: TrackPoint = {
          lat: p1.lat + (p2.lat - p1.lat) * frac,
          lon: p1.lon + (p2.lon - p1.lon) * frac,
          ele: p1.ele + (p2.ele - p1.ele) * frac,
          surface: p1.surface,
          timestamp: new Date().toISOString(),
        };

        setUserPosition(nextPt);
        checkWaypointProximity(nextPt);
        setRecordedPoints((prev) => {
          if (prev.length > 0) {
            const last = prev[prev.length - 1];
            const dKm = haversineKm(last.lat, last.lon, nextPt.lat, nextPt.lon);
            setRecordedDistanceKm((d) => d + dKm);
            if (nextPt.ele > last.ele) {
              setRecordedGainM((g) => g + (nextPt.ele - last.ele));
            }
          }
          return [...prev, nextPt];
        });
      }, 1200);

      return () => {
        clearInterval(secTimer);
        clearInterval(simTimer);
      };
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return () => clearInterval(secTimer);
    }

    const watchId = navigator.geolocation.watchPosition(
      (geo) => {
        const nextPt: TrackPoint = {
          lat: geo.coords.latitude,
          lon: geo.coords.longitude,
          ele: geo.coords.altitude ?? activeTrail.points[0].ele,
          surface: 'alpine_singletrack',
          timestamp: new Date(geo.timestamp).toISOString(),
        };
        setUserPosition(nextPt);
        checkWaypointProximity(nextPt);
        setRecordedPoints((prev) => {
          if (prev.length > 0) {
            const last = prev[prev.length - 1];
            const dKm = haversineKm(last.lat, last.lon, nextPt.lat, nextPt.lon);
            setRecordedDistanceKm((d) => d + dKm);
            if (nextPt.ele > last.ele) {
              setRecordedGainM((g) => g + (nextPt.ele - last.ele));
            }
          }
          return [...prev, nextPt];
        });
      },
      () => {
        // Fallback smoothly if GPS denied outdoors/indoors
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );

    return () => {
      clearInterval(secTimer);
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isRecording, isPaused, useSimulator, activeTrail, checkWaypointProximity]);

  const currentPosition: TrackPoint = userPosition || activeTrail.points[0];

  const handleStartRecording = () => {
    alertedWaypointsRef.current.clear();
    simProgressRef.current = 0;
    const startPt = { ...activeTrail.points[0], timestamp: new Date().toISOString() };
    setRecordedPoints([startPt]);
    setUserPosition(startPt);
    setElapsedSec(0);
    setRecordedDistanceKm(0);
    setRecordedGainM(0);
    setIsPaused(false);
    setIsRecording(true);
    triggerHaptic('recordingStart', hapticsEnabled);
  };

  const handleStopAndSave = async (visibility: 'private' | 'shared' | 'public') => {
    setIsRecording(false);
    setIsPaused(false);
    const pts = recordedPoints.length > 1 ? recordedPoints : activeTrail.points;
    const gpxData = buildGpxXml({
      title: activeTrail.name,
      region: activeTrail.regionLabel,
      adventureType: activeTrail.adventureType,
      points: pts,
      waypoints: activeTrail.waypoints,
    });
    const maxEle = Math.max(...pts.map((p) => p.ele));
    const shareCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    const localId = `route-${Date.now()}`;

    const newRoute: RecordedRouteItem = {
      id: localId,
      ownerId: user?.uid || 'local-trekker',
      ownerName: user?.displayName || 'Local Trekker',
      title: `${activeTrail.name} Session`,
      region: activeTrail.regionLabel,
      adventureType: activeTrail.adventureType,
      visibility,
      shareCode,
      distanceKm: Number((recordedDistanceKm || activeTrail.distanceKm).toFixed(2)),
      elevationGainM: Math.round(recordedGainM || activeTrail.elevationGainM),
      maxElevationM: Math.round(maxEle),
      durationSec: elapsedSec || 3600,
      gpxData,
      createdAtMs: Date.now(),
    };

    await saveLocalRoute(newRoute);
    setSavedRoutes((prev) => [newRoute, ...prev]);

    if (user && isOnline) {
      try {
        const docRef = await addDoc(collection(db, 'routes'), {
          ownerId: user.uid,
          ownerName: user.displayName || 'HimalTrail Trekker',
          title: newRoute.title.slice(0, 120),
          region: newRoute.region.slice(0, 60),
          adventureType: newRoute.adventureType,
          visibility: newRoute.visibility,
          shareCode: newRoute.shareCode,
          distanceKm: newRoute.distanceKm,
          elevationGainM: newRoute.elevationGainM,
          maxElevationM: newRoute.maxElevationM,
          durationSec: newRoute.durationSec,
          gpxData: newRoute.gpxData.slice(0, 179000),
          createdAt: serverTimestamp(),
        });
        const syncedRoute = { ...newRoute, id: docRef.id };
        setSavedRoutes((prev) => prev.map((r) => (r.id === localId ? syncedRoute : r)));
        return syncedRoute;
      } catch (err) {
        if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(err, OperationType.CREATE, 'routes');
        }
      }
    }
    return newRoute;
  };

  const handleConnectWearable = async () => {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: { filters: { services: string[] }[] }) => Promise<{
          name?: string;
          gatt?: {
            connect: () => Promise<{
              getPrimaryService: (s: string) => Promise<{
                getCharacteristic: (c: string) => Promise<{
                  startNotifications: () => Promise<void>;
                  addEventListener: (ev: string, cb: (e: Event) => void) => void;
                }>;
              }>;
            }>;
          };
        }>;
      };
    };

    if (!nav.bluetooth) {
      throw new Error(
        'Web Bluetooth is unavailable in this browser. Use "Import Watch GPX" to sync Garmin/Coros/Suunto activities.'
      );
    }
    const device = await nav.bluetooth.requestDevice({
      filters: [{ services: ['heart_rate'] }],
    });
    const label = device.name || 'GPS Fitness Watch';
    setWearableName(label);
    if (device.gatt) {
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService('heart_rate');
      const char = await service.getCharacteristic('heart_rate_measurement');
      await char.startNotifications();
      char.addEventListener('characteristicvaluechanged', (ev: Event) => {
        const target = ev.target as unknown as { value?: DataView };
        if (target?.value) {
          const flags = target.value.getUint8(0);
          const hr = flags & 0x1 ? target.value.getUint16(1, true) : target.value.getUint8(1);
          setWearableHr(hr);
        }
      });
    }
  };

  const handleImportGpxRoute = async (parsed: {
    title: string;
    points: TrackPoint[];
    distanceKm: number;
    elevationGainM: number;
    maxElevationM: number;
  }) => {
    const gpxData = buildGpxXml({
      title: parsed.title,
      region: activeTrail.regionLabel,
      adventureType: activeTrail.adventureType,
      points: parsed.points,
    });
    const imported: RecordedRouteItem = {
      id: `watch-${Date.now()}`,
      ownerId: user?.uid || 'local-trekker',
      ownerName: user?.displayName || 'Wearable Sync',
      title: parsed.title,
      region: activeTrail.regionLabel,
      adventureType: activeTrail.adventureType,
      visibility: 'private',
      shareCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
      distanceKm: parsed.distanceKm,
      elevationGainM: parsed.elevationGainM,
      maxElevationM: parsed.maxElevationM,
      durationSec: parsed.points.length * 10,
      gpxData,
      createdAtMs: Date.now(),
    };
    await saveLocalRoute(imported);
    setSavedRoutes((prev) => [imported, ...prev]);
    setRecordedPoints(parsed.points);
    triggerHaptic('tap', hapticsEnabled);
  };

  const handleCreateBooking = async (input: {
    lodge: LodgeItem;
    checkInDate: string;
    nights: number;
    guests: number;
    notes: string;
  }) => {
    const booking: LodgeBookingItem = {
      id: `bk-${Date.now()}`,
      userId: user?.uid || 'local-trekker',
      lodgeId: input.lodge.id,
      lodgeName: input.lodge.name,
      region: input.lodge.region,
      checkInDate: input.checkInDate,
      nights: input.nights,
      guests: input.guests,
      status: 'confirmed',
      notes: input.notes,
      createdAtMs: Date.now(),
      pendingSync: !user || !isOnline,
    };
    await saveLocalBooking(booking);
    setBookings((prev) => [booking, ...prev]);

    if (user && isOnline) {
      try {
        const ref = await addDoc(collection(db, 'bookings'), {
          userId: user.uid,
          lodgeId: booking.lodgeId,
          lodgeName: booking.lodgeName,
          region: booking.region,
          checkInDate: booking.checkInDate,
          nights: booking.nights,
          guests: booking.guests,
          status: 'confirmed',
          ...(booking.notes ? { notes: booking.notes.slice(0, 300) } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setBookings((prev) =>
          prev.map((b) => (b.id === booking.id ? { ...b, id: ref.id, pendingSync: false } : b))
        );
      } catch (err) {
        if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(err, OperationType.CREATE, 'bookings');
        }
      }
    }
    triggerHaptic('tap', hapticsEnabled);
  };

  const handleCancelBooking = async (bookingId: string) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b))
    );
    if (user && isOnline && !bookingId.startsWith('bk-')) {
      try {
        await updateDoc(doc(db, 'bookings', bookingId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
        }
      }
    }
  };

  const handleSubmitReport = async (input: {
    region: RegionId;
    trailName: string;
    severity: 'clear' | 'caution' | 'hazard';
    hazardType: string;
    description: string;
    photoDataUrl?: string;
    lat?: number;
    lon?: number;
  }) => {
    const newRep: TrailReportItem = {
      id: `rep-${Date.now()}`,
      authorId: user?.uid || 'local-trekker',
      authorName: user?.displayName || 'Trail Reporter',
      region: input.region,
      trailName: input.trailName,
      severity: input.severity,
      hazardType: input.hazardType,
      description: input.description,
      photoDataUrl: input.photoDataUrl,
      lat: input.lat,
      lon: input.lon,
      confirmCount: 1,
      createdAtMs: Date.now(),
      pendingSync: !user || !isOnline,
    };

    await saveLocalReport(newRep);
    setReports((prev) => [newRep, ...prev]);

    if (user && isOnline) {
      try {
        const ref = await addDoc(collection(db, 'trail_reports'), {
          authorId: user.uid,
          authorName: (user.displayName || 'HimalTrail Trekker').slice(0, 80),
          region: input.region,
          trailName: input.trailName.slice(0, 120),
          severity: input.severity,
          hazardType: input.hazardType.slice(0, 50),
          description: input.description.slice(0, 600),
          ...(input.photoDataUrl ? { photoDataUrl: input.photoDataUrl.slice(0, 179000) } : {}),
          ...(typeof input.lat === 'number' ? { lat: input.lat } : {}),
          ...(typeof input.lon === 'number' ? { lon: input.lon } : {}),
          confirmCount: 1,
          createdAt: serverTimestamp(),
        });
        setReports((prev) =>
          prev.map((r) => (r.id === newRep.id ? { ...r, id: ref.id, pendingSync: false } : r))
        );
      } catch (err) {
        if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(err, OperationType.CREATE, 'trail_reports');
        }
      }
    }
    triggerHaptic('tap', hapticsEnabled);
  };

  const handleConfirmReport = async (reportId: string) => {
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, confirmCount: r.confirmCount + 1 } : r))
    );
    if (user && isOnline && !reportId.startsWith('seed-') && !reportId.startsWith('rep-')) {
      try {
        await updateDoc(doc(db, 'trail_reports', reportId), {
          confirmCount: increment(1),
        });
      } catch (err) {
        if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(err, OperationType.UPDATE, `trail_reports/${reportId}`);
        }
      }
    }
  };

  const syncPrivateInfo = async (patch: {
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    bloodType?: string;
    gearCheckedIds?: string[];
    permitsObtainedIds?: string[];
  }) => {
    if (!user || !isOnline) return;
    try {
      await setDoc(
        doc(db, 'users', user.uid, 'private', 'info'),
        {
          uid: user.uid,
          emergencyContactName: patch.emergencyContactName ?? emergencyContactName,
          emergencyContactPhone: patch.emergencyContactPhone ?? emergencyContactPhone,
          bloodType: patch.bloodType ?? bloodType,
          gearCheckedIds: (patch.gearCheckedIds ?? gearCheckedIds).slice(0, 100),
          permitsObtainedIds: (patch.permitsObtainedIds ?? permitsObtainedIds).slice(0, 40),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/private/info`);
      }
    }
  };

  const handleToggleGear = (id: string) => {
    const next = gearCheckedIds.includes(id)
      ? gearCheckedIds.filter((g) => g !== id)
      : [...gearCheckedIds, id];
    setGearCheckedIds(next);
    localStorage.setItem('himaltrail_gear', JSON.stringify(next));
    syncPrivateInfo({ gearCheckedIds: next });
  };

  const handleTogglePermit = (id: string) => {
    const next = permitsObtainedIds.includes(id)
      ? permitsObtainedIds.filter((p) => p !== id)
      : [...permitsObtainedIds, id];
    setPermitsObtainedIds(next);
    localStorage.setItem('himaltrail_permits', JSON.stringify(next));
    syncPrivateInfo({ permitsObtainedIds: next });
  };

  const handleSaveEmergencyInfo = async (name: string, phone: string, blood: string) => {
    setEmergencyContactName(name);
    setEmergencyContactPhone(phone);
    setBloodType(blood);
    localStorage.setItem('himaltrail_ice_name', name);
    localStorage.setItem('himaltrail_ice_phone', phone);
    localStorage.setItem('himaltrail_blood', blood);
    await syncPrivateInfo({
      emergencyContactName: name,
      emergencyContactPhone: phone,
      bloodType: blood,
    });
  };

  const handleDownloadPack = async (region: RegionId) => {
    const regionTrails = NEPAL_TRAILS.filter((t) => t.region === region);
    const regionLodges = NEPAL_LODGES.filter((l) => l.region === region);
    await saveOfflineMapPack(region, {
      trails: regionTrails,
      lodges: regionLodges,
      packMeta: OFFLINE_MAP_PACKS.find((p) => p.region === region),
    });
    const updated = await getCachedMapPacks();
    setCachedPacks(updated);
    triggerHaptic('tap', hapticsEnabled);
  };

  const handleDeletePack = async (region: RegionId) => {
    await removeOfflineMapPack(region);
    const updated = await getCachedMapPacks();
    setCachedPacks(updated);
  };

  const handleTransmitSos = async (
    channel: 'cellular' | 'satellite_relay',
    message: string
  ) => {
    triggerHaptic('sosPulse', hapticsEnabled);
    if (user && isOnline) {
      try {
        await addDoc(collection(db, 'sos_alerts'), {
          userId: user.uid,
          lat: currentPosition.lat,
          lon: currentPosition.lon,
          elevationM: Math.round(currentPosition.ele),
          channel,
          message: message.slice(0, 400),
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(err, OperationType.CREATE, 'sos_alerts');
        }
      }
    }
  };

  const handleSignIn = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const u = cred.user;
    try {
      await setDoc(
        doc(db, 'users', u.uid),
        {
          uid: u.uid,
          displayName: (u.displayName || 'HimalTrail Trekker').slice(0, 80),
          preferredTheme: isDarkMode ? 'black' : 'light',
          hapticsEnabled,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Ignore if profile already exists with immutable createdAt
    }
  };

  const handleLoadSharedRoute = (route: RecordedRouteItem) => {
    setActiveTab('explore');
    setSavedRoutes((prev) => {
      if (prev.some((r) => r.id === route.id)) return prev;
      return [route, ...prev];
    });
  };

  return (
    <div className="min-h-screen bg-white dark:bg-black text-slate-950 dark:text-zinc-50 flex flex-col pb-20 md:pb-8">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-300 dark:border-zinc-800 bg-white/95 dark:bg-black/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('explore');
            }}
            className="text-lg font-extrabold font-display tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
          >
            HimalTrail Nepal
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-700 dark:text-zinc-300">
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'explore'
                  ? 'text-orange-600 dark:text-orange-400 underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              Topo &amp; Trails
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lodges')}
              className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'lodges'
                  ? 'text-orange-600 dark:text-orange-400 underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              Lodges
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('permits')}
              className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'permits'
                  ? 'text-orange-600 dark:text-orange-400 underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              Permits &amp; Gear
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('community')}
              className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'community'
                  ? 'text-orange-600 dark:text-orange-400 underline underline-offset-8 decoration-2'
                  : ''
              }`}
            >
              Trail Alerts
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldAlert className="w-4 h-4" />
              SOS Emergency
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-6">
        {/* Workspace Utility & Sunlight/Black Mode Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800">
            {(['all', 'trekking', 'hiking', 'cycling', 'paragliding', 'overland'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAdventureFilter(mode)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 ${
                  adventureFilter === mode
                    ? 'bg-slate-950 text-white dark:bg-white dark:text-black'
                    : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {mode === 'all' ? 'All Nepal' : mode}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold">
                <WifiOff className="w-3.5 h-3.5" />
                Offline Trail Mode
              </span>
            )}
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setIsDarkMode((d) => !d)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-semibold text-slate-950 dark:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0"
            >
              {isDarkMode ? <Sun className="w-3.5 h-3.5 text-orange-400" /> : <Moon className="w-3.5 h-3.5" />}
              {isDarkMode ? 'Daylight' : 'Black Mode'}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-semibold text-slate-950 dark:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              Offline &amp; Sync
            </button>
          </div>
        </div>

        {/* TAB 1: TOPOGRAPHIC EXPLORER & GPS RECORDING */}
        {activeTab === 'explore' && (
          <div className="space-y-6">
            {/* Trail Selector Carousel + Hero Context */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-5 rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden flex flex-col">
                <div className="aspect-[16/9] w-full bg-slate-200 dark:bg-zinc-900 relative">
                  <img
                    src={activeTrail.heroImage}
                    alt={activeTrail.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4 text-white">
                    <div className="text-xs font-mono tabular-nums opacity-90">
                      {activeTrail.regionLabel} · {activeTrail.adventureType.toUpperCase()}
                    </div>
                    <h1 className="text-xl font-bold font-display leading-tight mt-0.5">
                      {activeTrail.name}
                    </h1>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                      {activeTrail.summary}
                    </p>
                    <div className="grid grid-cols-3 gap-2 pt-1 font-mono tabular-nums text-xs">
                      <div className="rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-zinc-800 p-2">
                        <span className="text-slate-500 dark:text-zinc-400 block">Distance</span>
                        <span className="font-bold">{activeTrail.distanceKm} km</span>
                      </div>
                      <div className="rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-zinc-800 p-2">
                        <span className="text-slate-500 dark:text-zinc-400 block">Max Elev</span>
                        <span className="font-bold">{activeTrail.maxElevationM} m</span>
                      </div>
                      <div className="rounded-lg bg-slate-50 dark:bg-black border border-slate-200 dark:border-zinc-800 p-2">
                        <span className="text-slate-500 dark:text-zinc-400 block">Gain</span>
                        <span className="font-bold">+{activeTrail.elevationGainM} m</span>
                      </div>
                    </div>
                  </div>

                  {/* Trail Switcher List */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-zinc-800">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-zinc-400">
                      <span>Select Nepal Corridor</span>
                      {!cachedPacks[activeTrail.region] && (
                        <button
                          type="button"
                          onClick={() => handleDownloadPack(activeTrail.region)}
                          className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400 hover:underline"
                        >
                          <HardDriveDownload className="w-3.5 h-3.5" />
                          Cache Region Offline
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto pr-1">
                      {visibleTrails.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedTrailId(t.id);
                            setSelectedWaypoint(null);
                            alertedWaypointsRef.current.clear();
                          }}
                          className={`min-h-[44px] w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                            t.id === activeTrail.id
                              ? 'border-orange-600 bg-orange-50 dark:bg-orange-950/30 text-slate-950 dark:text-zinc-50 font-semibold'
                              : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-900 text-slate-800 dark:text-zinc-200'
                          }`}
                        >
                          <span className="text-xs truncate">{t.name}</span>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-zinc-400 shrink-0">
                            {t.maxElevationM}m
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-4">
                <TopographicMap
                  trail={activeTrail}
                  visibleTrails={visibleTrails}
                  adventureFilter={adventureFilter}
                  recordedPoints={recordedPoints}
                  userPosition={userPosition}
                  nearbyWaypoint={nearbyWaypoint}
                  reports={reports}
                  isOnline={isOnline}
                  isRegionCached={Boolean(cachedPacks[activeTrail.region])}
                  isDarkMode={isDarkMode}
                  onSelectTrail={(id) => {
                    setSelectedTrailId(id);
                    setSelectedWaypoint(null);
                    alertedWaypointsRef.current.clear();
                  }}
                  onSelectWaypoint={setSelectedWaypoint}
                  selectedWaypoint={selectedWaypoint}
                />
                <ElevationProfile
                  trail={activeTrail}
                  recordedPoints={recordedPoints}
                  currentElevationM={currentPosition.ele}
                  isDarkMode={isDarkMode}
                />
              </div>
            </div>

            <TrailTrackerPanel
              trail={activeTrail}
              isRecording={isRecording}
              isPaused={isPaused}
              useSimulator={useSimulator}
              recordedPoints={recordedPoints}
              elapsedSec={elapsedSec}
              distanceKm={recordedDistanceKm}
              elevationGainM={recordedGainM}
              currentElevationM={currentPosition.ele}
              wearableName={wearableName}
              wearableHr={wearableHr}
              savedRoutes={savedRoutes}
              onStartRecording={handleStartRecording}
              onTogglePause={() => setIsPaused((p) => !p)}
              onStopAndSave={handleStopAndSave}
              onToggleSimulator={setUseSimulator}
              onConnectWearable={handleConnectWearable}
              onImportGpxRoute={handleImportGpxRoute}
            />
          </div>
        )}

        {/* TAB 2: LODGES & TEAHOUSES */}
        {activeTab === 'lodges' && (
          <LodgesPanel
            selectedRegion={lodgeRegionFilter}
            onRegionFilter={setLodgeRegionFilter}
            bookings={bookings}
            onCreateBooking={handleCreateBooking}
            onCancelBooking={handleCancelBooking}
          />
        )}

        {/* TAB 3: PERMITS, GEAR & GUIDES */}
        {activeTab === 'permits' && (
          <PermitsGuidesGearPanel
            selectedRegion={lodgeRegionFilter}
            gearCheckedIds={gearCheckedIds}
            permitsObtainedIds={permitsObtainedIds}
            onToggleGear={handleToggleGear}
            onTogglePermit={handleTogglePermit}
          />
        )}

        {/* TAB 4: COMMUNITY TRAIL REPORTS & FRIEND ROUTE SHARING */}
        {activeTab === 'community' && (
          <CommunityForumPanel
            reports={reports}
            publicRoutes={publicRoutes}
            currentPosition={{ lat: currentPosition.lat, lon: currentPosition.lon }}
            onSubmitReport={handleSubmitReport}
            onConfirmReport={handleConfirmReport}
            onLoadSharedRoute={handleLoadSharedRoute}
          />
        )}
      </main>

      {/* Mobile Fixed Thumb Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-300 dark:border-zinc-800 bg-white/95 dark:bg-black/95 backdrop-blur-md pb-safe">
        <div className="grid grid-cols-5 items-center h-16">
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className={`flex flex-col items-center justify-center min-h-[48px] ${
              activeTab === 'explore'
                ? 'text-orange-600 dark:text-orange-400 font-bold'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            <MapIcon className="w-5 h-5" />
            <span className="text-[10px] mt-1">Topo Map</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lodges')}
            className={`flex flex-col items-center justify-center min-h-[48px] ${
              activeTab === 'lodges'
                ? 'text-orange-600 dark:text-orange-400 font-bold'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            <Tent className="w-5 h-5" />
            <span className="text-[10px] mt-1">Lodges</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('permits')}
            className={`flex flex-col items-center justify-center min-h-[48px] ${
              activeTab === 'permits'
                ? 'text-orange-600 dark:text-orange-400 font-bold'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            <FileCheck2 className="w-5 h-5" />
            <span className="text-[10px] mt-1">Permits</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('community')}
            className={`flex flex-col items-center justify-center min-h-[48px] ${
              activeTab === 'community'
                ? 'text-orange-600 dark:text-orange-400 font-bold'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            <MessageSquareWarning className="w-5 h-5" />
            <span className="text-[10px] mt-1">Alerts</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex flex-col items-center justify-center min-h-[48px] text-slate-600 dark:text-zinc-400"
          >
            <Compass className="w-5 h-5" />
            <span className="text-[10px] mt-1">Offline</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <EmergencySosModal
        isOpen={sosOpen}
        onClose={() => setSosOpen(false)}
        position={currentPosition}
        emergencyContactName={emergencyContactName}
        emergencyContactPhone={emergencyContactPhone}
        bloodType={bloodType}
        isOnline={isOnline}
        onTransmitSos={handleTransmitSos}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        isDarkMode={isDarkMode}
        onToggleTheme={() => setIsDarkMode((d) => !d)}
        hapticsEnabled={hapticsEnabled}
        onToggleHaptics={() => {
          const next = !hapticsEnabled;
          setHapticsEnabled(next);
          localStorage.setItem('himaltrail_haptics', String(next));
        }}
        onTestHaptic={() => triggerHaptic('waypointApproach', true)}
        cachedPacks={cachedPacks}
        onDownloadPack={handleDownloadPack}
        onDeletePack={handleDeletePack}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={() => signOut(auth)}
        emergencyContactName={emergencyContactName}
        emergencyContactPhone={emergencyContactPhone}
        bloodType={bloodType}
        onSaveEmergencyInfo={handleSaveEmergencyInfo}
      />
    </div>
  );
}
