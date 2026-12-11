import "server-only";

// Previsão do tempo pela Open-Meteo (gratuita, sem chave). Cidade padrão: Arapongas/PR, sede da produtora.
const CITY = process.env.PREVISAO_CIDADE ?? "Arapongas/PR";
const LAT = process.env.PREVISAO_LAT ?? "-23.4153";
const LON = process.env.PREVISAO_LON ?? "-51.4259";
const API = process.env.PREVISAO_API_URL ?? "https://api.open-meteo.com/v1/forecast";

export type Weather = {
  city: string;
  now: { temp: number; feels: number; humidity: number; wind: number; code: number };
  days: { date: string; code: number; max: number; min: number; rain: number | null }[];
};

// Guarda a previsão por 30 min na memória do servidor (no Cloudflare, o cache da rede também ajuda).
let memo: { at: number; value: Weather } | null = null;
const TTL = 30 * 60 * 1000;

export async function getWeather(): Promise<Weather | null> {
  if (memo && Date.now() - memo.at < TTL) return memo.value;
  const value = await fetchWeather();
  if (value) memo = { at: Date.now(), value };
  return value ?? memo?.value ?? null;
}

async function fetchWeather(): Promise<Weather | null> {
  const u = new URL(API);
  u.searchParams.set("latitude", LAT);
  u.searchParams.set("longitude", LON);
  u.searchParams.set("current", "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code");
  u.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max");
  u.searchParams.set("timezone", "America/Sao_Paulo");
  u.searchParams.set("forecast_days", "5");
  try {
    const res = await fetch(u, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(2500), cf: { cacheTtl: 1800, cacheEverything: true } } as RequestInit);
    if (!res.ok) return null;
    const d = await res.json();
    const c = d.current;
    return {
      city: CITY,
      now: { temp: Math.round(c.temperature_2m), feels: Math.round(c.apparent_temperature), humidity: Math.round(c.relative_humidity_2m), wind: Math.round(c.wind_speed_10m), code: c.weather_code },
      days: (d.daily.time as string[]).map((date, i) => ({
        date, code: d.daily.weather_code[i], max: Math.round(d.daily.temperature_2m_max[i]), min: Math.round(d.daily.temperature_2m_min[i]), rain: d.daily.precipitation_probability_max?.[i] ?? null,
      })),
    };
  } catch {
    return null;
  }
}
