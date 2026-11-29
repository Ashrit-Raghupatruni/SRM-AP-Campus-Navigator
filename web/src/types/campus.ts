export interface CampusFeatureProperties {
  id?: string | number;
  name?: string;
  building?: string;
  levels?: number | string;
  height?: number;
  type?: string;
  highway?: string;
  amenity?: string;
  leisure?: string;
  sport?: string;
  surface?: string;
  [key: string]: any;
}

export type LocationStatus = 'missing' | 'pending' | 'verified';

export interface FacultyLocation {
  id: string;
  facultyId: string;
  name: string;
  designation: string;
  department: string;
  email?: string;
  profileUrl?: string;
  blockId?: string;
  blockName?: string;
  floor?: number;
  cabinNumber?: string;
  entranceNodeId?: string;
  position?: { lat: number; lng: number };
  indoorLocation?: { x: number; y: number };
  directionsNote?: string;
  photoKey?: string;
  status: LocationStatus;
  updatedAt?: string;
}

export interface DestinationLocation {
  id: string;
  type: 'lab' | 'equipment';
  name: string;
  department?: string;
  parentLabId?: string;
  equipmentType?: string;
  blockId?: string;
  blockName?: string;
  floor?: number;
  graphNodeId?: string;
  position?: { lat: number; lng: number };
  indoorPosition?: { x: number; y: number };
  directionsNote?: string;
  photoKey?: string;
  status: LocationStatus;
  updatedAt?: string;
}

export interface LocationContribution {
  id: string;
  destinationId: string;
  destinationType: 'faculty' | 'lab' | 'equipment';
  destinationName: string;
  submittedBy: string;
  proposedLocation: {
    blockId?: string;
    blockName: string;
    floor: number;
    cabinNumber?: string;
    parentLabId?: string;
    position?: { lat: number; lng: number };
    directionsNote?: string;
  };
  photoKey?: string;
  source: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  lat: number;
  lng: number;
}

export interface RouteResult {
  coordinates: [number, number][]; // [lat, lng]
  totalDistanceMeters: number;
  estimatedMinutes: number;
  steps: RouteStep[];
}

export interface CampusLabel {
  id: string;
  name: string;
  category: string;
  color: string;
  x: number;
  z: number;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface SolarInfo {
  sunrise: Date;
  sunset: Date;
  dawn: Date;
  dusk: Date;
  goldenHourMorning: Date;
  goldenHourEvening: Date;
  isNight: boolean;
  isGoldenHour: boolean;
  sunAltitude: number; // in radians
  sunAzimuth: number;  // in radians
  timeOfDayProgress: number; // 0 to 1 across 24h
}
