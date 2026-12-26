import {
  CampusWeatherState,
  DEFAULT_CAMPUS_WEATHER_STATE,
  WeatherConditionKey,
  WeatherOverrideMode,
  WeatherVisualState,
} from './WeatherTypes';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function classifyWeatherCode(code: number): WeatherConditionKey {
  if (code === 0) return 'clear';
  if (code === 1) return 'mainly_clear';
  if (code === 2) return 'partly_cloudy';
  if (code === 3) return 'overcast';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 55) return 'drizzle';
  if (code >= 61 && code <= 65) return 'rain';
  if (code >= 80 && code <= 82) return 'showers';
  if (code >= 95 && code <= 99) return 'thunderstorm';
  return 'partly_cloudy';
}

/**
 * Maps real meteorological values (plus WMO weather code) into normalized 0..1
 * visual parameters consumed by CampusMap3D lighting, fog, rain, and wind.
 */
export function mapWeatherToVisualState(weather: CampusWeatherState): WeatherVisualState {
  const condition = classifyWeatherCode(weather.weatherCode);
  const cloudiness = clamp01(weather.cloudCoverTotalPct / 100);
  const precipTotal = Math.max(weather.precipitationMm, weather.rainMm + weather.showersMm);

  let rainIntensity = clamp01(precipTotal / 8.0);
  if (condition === 'drizzle') rainIntensity = Math.max(rainIntensity, 0.22);
  else if (condition === 'rain') rainIntensity = Math.max(rainIntensity, 0.55);
  else if (condition === 'showers') rainIntensity = Math.max(rainIntensity, 0.65);
  else if (condition === 'thunderstorm') rainIntensity = Math.max(rainIntensity, 0.92);

  // Radiation-aware direct sun attenuation (never plunges daylight to pitch black)
  const radFactor = clamp01(weather.directRadiationWm2 / 700);
  const directSunIntensity = clamp01(1.0 - cloudiness * 0.62 - rainIntensity * 0.28) * (0.65 + radFactor * 0.35);

  // Diffuse fill stays higher under clouds so architectural detail remains legible
  const diffuseLightIntensity = clamp01(0.55 + cloudiness * 0.35 - (weather.isDay ? 0 : 0.25));

  // FogExp2 density driven primarily by visibility in metres
  const vis = Math.max(200, weather.visibilityMeters);
  let fogDensity = clamp01((12000 - vis) / 12000) * 0.0022 + 0.00015;
  if (condition === 'fog') fogDensity = Math.max(fogDensity, 0.0038);
  else if (rainIntensity > 0.2) fogDensity = Math.max(fogDensity, 0.0012 * rainIntensity);

  const wetness = clamp01(rainIntensity * 1.15);
  const windStrength = clamp01(weather.windSpeedKmh / 40);
  const windDirectionRad = (weather.windDirectionDeg * Math.PI) / 180;
  const nightLightMultiplier = weather.isDay ? clamp01(cloudiness * 0.25 + rainIntensity * 0.35) : 1.0;

  return {
    condition,
    cloudiness,
    directSunIntensity,
    diffuseLightIntensity,
    fogDensity,
    rainIntensity,
    wetness,
    windStrength,
    windDirectionRad,
    nightLightMultiplier,
  };
}

/** Manual developer override presets (does not alter live API state) */
export function getOverrideWeatherState(mode: WeatherOverrideMode): CampusWeatherState | null {
  if (mode === 'live') return null;
  const base: CampusWeatherState = { ...DEFAULT_CAMPUS_WEATHER_STATE, source: 'override' };
  switch (mode) {
    case 'clear':
      return { ...base, weatherCode: 0, cloudCoverTotalPct: 5, visibilityMeters: 15000, directRadiationWm2: 760, isDay: true };
    case 'partly_cloudy':
      return { ...base, weatherCode: 2, cloudCoverTotalPct: 45, visibilityMeters: 12000, directRadiationWm2: 450, isDay: true };
    case 'overcast':
      return { ...base, weatherCode: 3, cloudCoverTotalPct: 92, visibilityMeters: 8000, directRadiationWm2: 120, isDay: true };
    case 'rain':
      return { ...base, weatherCode: 63, cloudCoverTotalPct: 95, precipitationMm: 5.5, rainMm: 5.5, visibilityMeters: 4200, windSpeedKmh: 22, directRadiationWm2: 80, isDay: true };
    case 'fog':
      return { ...base, weatherCode: 45, cloudCoverTotalPct: 80, visibilityMeters: 650, directRadiationWm2: 180, isDay: true };
    case 'night':
      return { ...base, weatherCode: 0, cloudCoverTotalPct: 12, visibilityMeters: 12000, directRadiationWm2: 0, shortwaveRadiationWm2: 0, isDay: false };
    default:
      return null;
  }
}
