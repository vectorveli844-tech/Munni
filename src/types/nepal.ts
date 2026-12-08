export type AdventureType = 'hiking' | 'trekking' | 'cycling' | 'paragliding' | 'overland';

export type RegionId =
  | 'khumbu'
  | 'annapurna'
  | 'langtang'
  | 'pokhara'
  | 'manaslu'
  | 'mustang'
  | 'kathmandu';

export type SurfaceType =
  | 'paved_highway'
  | 'dirt_jeep'
  | 'stone_steps'
  | 'gravel_moraine'
  | 'alpine_singletrack'
  | 'mtb_singletrack'
  | 'glacial_ice'
  | 'suspension_bridge'
  | 'paragliding_corridor';

export interface NepalPlace {
  id: string;
  name: string;
  category: 'City / Hub' | 'Trailhead' | 'Mountain Pass' | 'Lake / Valley' | 'Peak';
  region: RegionId;
  lat: number;
  lon: number;
  ele: number;
}

export interface TrackPoint {
  lat: number;
  lon: number;
  ele: number;
  surface: SurfaceType;
  timestamp?: string;
}

export interface TrailWaypoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  ele: number;
  kind: 'lodge' | 'pass' | 'water' | 'hazard' | 'launch' | 'helipad' | 'checkpoint';
  note: string;
  criticalHaptic?: boolean;
}

export interface NepalTrail {
  id: string;
  name: string;
  region: RegionId;
  regionLabel: string;
  adventureType: AdventureType;
  difficulty: 'Moderate' | 'Challenging' | 'Alpine' | 'Thermal XC';
  distanceKm: number;
  durationLabel: string;
  maxElevationM: number;
  elevationGainM: number;
  heroImage: string;
  summary: string;
  bounds: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
  };
  peaks: { name: string; ele: number; lat: number; lon: number }[];
  points: TrackPoint[];
  waypoints: TrailWaypoint[];
}

export interface LodgeItem {
  id: string;
  name: string;
  region: RegionId;
  village: string;
  elevationM: number;
  priceNpr: number;
  bedsAvailable: number;
  amenities: string[];
  image: string;
  lat: number;
  lon: number;
  phone: string;
}

export interface PermitItem {
  id: string;
  name: string;
  region: RegionId;
  authority: string;
  feeForeignNpr: string;
  feeSaarcNpr: string;
  whereToObtain: string;
  requirements: string[];
}

export interface GearItem {
  id: string;
  label: string;
  category: AdventureType | 'all';
  weightGrams: number;
  essential: boolean;
}

export interface GuideProfile {
  id: string;
  name: string;
  role: 'Mountain Guide' | 'Tandem Paragliding Pilot' | 'High-Altitude Sherpa';
  region: RegionId;
  licenseId: string;
  experienceYears: number;
  languages: string[];
  dailyRateUsd: number;
  specialties: string[];
  verified: boolean;
}

export interface TrailReportItem {
  id: string;
  authorId: string;
  authorName: string;
  region: string;
  trailName: string;
  severity: 'clear' | 'caution' | 'hazard';
  hazardType: string;
  description: string;
  photoDataUrl?: string;
  lat?: number;
  lon?: number;
  confirmCount: number;
  createdAtMs: number;
  pendingSync?: boolean;
}

export interface RecordedRouteItem {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  region: string;
  adventureType: AdventureType;
  visibility: 'private' | 'shared' | 'public';
  shareCode: string;
  distanceKm: number;
  elevationGainM: number;
  maxElevationM: number;
  durationSec: number;
  gpxData: string;
  createdAtMs: number;
}

export interface LodgeBookingItem {
  id: string;
  userId: string;
  lodgeId: string;
  lodgeName: string;
  region: string;
  checkInDate: string;
  nights: number;
  guests: number;
  status: 'confirmed' | 'cancelled';
  notes?: string;
  createdAtMs: number;
  pendingSync?: boolean;
}

export interface OfflinePackInfo {
  region: RegionId;
  label: string;
  sizeMb: number;
  tileCount: number;
  contoursResolutionM: number;
  cachedAtMs?: number;
}
