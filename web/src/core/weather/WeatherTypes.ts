export type WeatherOverrideMode =
  | 'live'
  | 'clear'
  | 'partly_cloudy'
  | 'overcast'
  | 'rain'
  | 'fog'
  | 'night';

export type WeatherConditionKey =
  | 'clear'
  | 'mainly_clear'
  | 'partly_cloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'showers'
  | 'thunderstorm';

/** Raw Open-Meteo forecast API response shape */
export interface OpenMeteoResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  current?: {
    time: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    wind_gusts_10m?: number;
    showers?: number;
    precipitation?: number;
    rain?: number;
    cloud_cover?: number;
    weather_code?: number;
  };
  hourly?: {
    time: string[];
    temperature_2m?: number[];
    relative_humidity_2m?: number[];
    apparent_temperature?: number[];
    precipitation?: number[];
    rain?: number[];
    showers?: number[];
    weather_code?: number[];
    cloud_cover?: number[];
    cloud_cover_low?: number[];
    cloud_cover_mid?: number[];
    cloud_cover_high?: number[];
    visibility?: number[];
    wind_speed_10m?: number[];
    wind_direction_10m?: number[];
    wind_gusts_10m?: number[];
    is_day?: number[];
    sunshine_duration?: number[];
    shortwave_radiation?: number[];
    direct_radiation?: number[];
    diffuse_radiation?: number[];
  };
  daily?: {
    time: string[];
    weather_code?: number[];
    sunrise?: string[];
    sunset?: string[];
    sunshine_duration?: number[];
    daylight_duration?: number[];
  };
}

/** Normalized weather state decoupled from the raw API schema */
export interface CampusWeatherState {
  source: 'live' | 'fallback' | 'override';
  timestamp: string;
  temperatureC: number;
  apparentTemperatureC: number;
  relativeHumidityPct: number;
  cloudCoverTotalPct: number;
  cloudCoverLowPct: number;
  cloudCoverMidPct: number;
  cloudCoverHighPct: number;
  visibilityMeters: number;
  precipitationMm: number;
  rainMm: number;
  showersMm: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  windGustsKmh: number;
  shortwaveRadiationWm2: number;
  directRadiationWm2: number;
  diffuseRadiationWm2: number;
  weatherCode: number;
  isDay: boolean;
  sunrise?: string;
  sunset?: string;
}

/** Normalized 0..1 visual parameters consumed by the Three.js renderer */
export interface WeatherVisualState {
  condition: WeatherConditionKey;
  cloudiness: number;           // 0..1
  directSunIntensity: number;   // 0..1 multiplier
  diffuseLightIntensity: number;// 0..1 multiplier
  fogDensity: number;           // FogExp2 density (e.g. 0.00015 .. 0.006)
  rainIntensity: number;        // 0..1
  wetness: number;              // 0..1
  windStrength: number;         // 0..1
  windDirectionRad: number;     // radians
  nightLightMultiplier: number; // 0..1
}

export const DEFAULT_CAMPUS_WEATHER_STATE: CampusWeatherState = {
  source: 'fallback',
  timestamp: new Date().toISOString(),
  temperatureC: 30,
  apparentTemperatureC: 31,
  relativeHumidityPct: 55,
  cloudCoverTotalPct: 20,
  cloudCoverLowPct: 10,
  cloudCoverMidPct: 5,
  cloudCoverHighPct: 5,
  visibilityMeters: 10000,
  precipitationMm: 0,
  rainMm: 0,
  showersMm: 0,
  windSpeedKmh: 8,
  windDirectionDeg: 180,
  windGustsKmh: 12,
  shortwaveRadiationWm2: 650,
  directRadiationWm2: 480,
  diffuseRadiationWm2: 170,
  weatherCode: 1,
  isDay: true,
};
