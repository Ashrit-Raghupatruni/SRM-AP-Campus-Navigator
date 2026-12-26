import {
  CampusWeatherState,
  DEFAULT_CAMPUS_WEATHER_STATE,
  OpenMeteoResponse,
} from './WeatherTypes';

const OPEN_METEO_ENDPOINT =
  'https://api.open-meteo.com/v1/forecast?latitude=16.46408&longitude=80.50688&daily=weather_code,sunrise,sunset,sunshine_duration,daylight_duration&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,visibility,cloud_cover_high,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day,sunshine_duration,shortwave_radiation,direct_radiation,diffuse_radiation&models=best_match&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,showers,precipitation,rain,cloud_cover,weather_code&timezone=Asia%2FKolkata';

const DEFAULT_REFRESH_MS = 12 * 60 * 1000; // 12 minutes
const DEFAULT_TIMEOUT_MS = 8000;

function pickHourlyAtCurrentTime(times: string[] | undefined, currentTime: string | undefined): number {
  if (!times || times.length === 0) return -1;
  if (!currentTime) return 0;
  const hourPrefix = currentTime.slice(0, 13);
  const idx = times.findIndex((t) => t.startsWith(hourPrefix));
  return idx >= 0 ? idx : 0;
}

function isValidNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/**
 * Fetches, validates, caches, and periodically refreshes Open-Meteo weather
 * data for SRM University-AP. Never throws into the 3D renderer.
 */
export class CampusWeatherService {
  private lastState: CampusWeatherState = { ...DEFAULT_CAMPUS_WEATHER_STATE };
  private timerId: ReturnType<typeof setInterval> | null = null;
  private activeController: AbortController | null = null;
  private inFlight = false;
  private listeners = new Set<(state: CampusWeatherState) => void>();

  getState(): CampusWeatherState {
    return this.lastState;
  }

  subscribe(listener: (state: CampusWeatherState) => void): () => void {
    this.listeners.add(listener);
    listener(this.lastState);
    return () => {
      this.listeners.delete(listener);
    };
  }

  start(refreshMs = DEFAULT_REFRESH_MS): void {
    if (this.timerId !== null) return;
    void this.fetchOnce();
    this.timerId = setInterval(() => {
      void this.fetchOnce();
    }, refreshMs);
  }

  stop(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.activeController) {
      this.activeController.abort();
      this.activeController = null;
    }
    this.inFlight = false;
  }

  async fetchOnce(): Promise<CampusWeatherState> {
    if (this.inFlight) return this.lastState;
    this.inFlight = true;

    const controller = new AbortController();
    this.activeController = controller;
    const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const res = await fetch(OPEN_METEO_ENDPOINT, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`Open-Meteo HTTP ${res.status}`);
      }
      const data = (await res.json()) as OpenMeteoResponse;
      const normalized = this.normalize(data);
      if (normalized) {
        this.lastState = normalized;
        this.emit();
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.warn('[CampusWeatherService] Using last/fallback weather state:', err);
      }
    } finally {
      clearTimeout(timeoutId);
      this.activeController = null;
      this.inFlight = false;
    }
    return this.lastState;
  }

  private normalize(data: OpenMeteoResponse): CampusWeatherState | null {
    if (!data || typeof data !== 'object' || !data.current) return null;
    const c = data.current;
    const h = data.hourly;
    const hIdx = pickHourlyAtCurrentTime(h?.time, c.time);
    const getH = (arr: number[] | undefined, fallback: number) =>
      hIdx >= 0 && arr && isValidNumber(arr[hIdx]) ? arr[hIdx] : fallback;

    return {
      source: 'live',
      timestamp: c.time || new Date().toISOString(),
      temperatureC: isValidNumber(c.temperature_2m) ? c.temperature_2m : 30,
      apparentTemperatureC: isValidNumber(c.apparent_temperature) ? c.apparent_temperature : 31,
      relativeHumidityPct: isValidNumber(c.relative_humidity_2m) ? c.relative_humidity_2m : 55,
      cloudCoverTotalPct: isValidNumber(c.cloud_cover) ? c.cloud_cover : getH(h?.cloud_cover, 20),
      cloudCoverLowPct: getH(h?.cloud_cover_low, 0),
      cloudCoverMidPct: getH(h?.cloud_cover_mid, 0),
      cloudCoverHighPct: getH(h?.cloud_cover_high, 0),
      visibilityMeters: getH(h?.visibility, 10000),
      precipitationMm: isValidNumber(c.precipitation) ? c.precipitation : getH(h?.precipitation, 0),
      rainMm: isValidNumber(c.rain) ? c.rain : getH(h?.rain, 0),
      showersMm: isValidNumber(c.showers) ? c.showers : getH(h?.showers, 0),
      windSpeedKmh: isValidNumber(c.wind_speed_10m) ? c.wind_speed_10m : getH(h?.wind_speed_10m, 8),
      windDirectionDeg: isValidNumber(c.wind_direction_10m) ? c.wind_direction_10m : getH(h?.wind_direction_10m, 180),
      windGustsKmh: isValidNumber(c.wind_gusts_10m) ? c.wind_gusts_10m : getH(h?.wind_gusts_10m, 12),
      shortwaveRadiationWm2: getH(h?.shortwave_radiation, 600),
      directRadiationWm2: getH(h?.direct_radiation, 420),
      diffuseRadiationWm2: getH(h?.diffuse_radiation, 180),
      weatherCode: isValidNumber(c.weather_code) ? c.weather_code : getH(h?.weather_code, 1),
      isDay: (c.is_day ?? 1) === 1,
      sunrise: data.daily?.sunrise?.[0],
      sunset: data.daily?.sunset?.[0],
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.lastState);
    }
  }
}
