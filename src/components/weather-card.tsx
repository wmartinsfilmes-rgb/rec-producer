import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSun, Droplets, Sun, Wind } from "lucide-react";
import type { Weather } from "@/lib/weather";
import { describeWeather, shootingHint, type WeatherIcon } from "@/lib/weather-codes";

const ICONS: Record<WeatherIcon, typeof Sun> = { sol: Sun, parcial: CloudSun, nublado: Cloud, neblina: CloudFog, garoa: CloudDrizzle, chuva: CloudRain, temporal: CloudLightning };
const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });

export function WeatherCard({ weather }: { weather: Weather | null }) {
  if (!weather) {
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900" data-testid="previsao">
        <p className="eyebrow">previsão do tempo</p>
        <p className="mt-3 text-sm text-zinc-500">Previsão indisponível agora. Confira a internet; ela volta sozinha.</p>
      </div>
    );
  }
  const now = describeWeather(weather.now.code);
  const Icon = ICONS[now.icon];
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900" data-testid="previsao">
      <div className="flex items-start justify-between">
        <div>
          <p className="eyebrow">previsão do tempo · {weather.city}</p>
          <p className="mt-3 text-4xl font-medium tabular-nums tracking-tight">{weather.now.temp}°</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{now.label} · sensação {weather.now.feels}°</p>
        </div>
        <Icon className="size-10 text-accent-500" aria-hidden />
      </div>
      <p className="mt-2 flex gap-4 text-xs text-zinc-500">
        <span className="flex items-center gap-1"><Droplets className="size-3.5" />Umidade {weather.now.humidity}%</span>
        <span className="flex items-center gap-1"><Wind className="size-3.5" />Vento {weather.now.wind} km/h</span>
      </p>
      <p className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300">{shootingHint(weather.days[0]?.code ?? weather.now.code, weather.days[0]?.rain ?? null)}</p>
      <ul className="mt-4 grid grid-cols-5 gap-1 text-center text-xs">
        {weather.days.map((d, i) => {
          const D = ICONS[describeWeather(d.code).icon];
          return (
            <li key={d.date} title={describeWeather(d.code).label}>
              <p className="capitalize text-zinc-500">{i === 0 ? "hoje" : weekday.format(new Date(`${d.date}T12:00:00Z`)).replace(".", "")}</p>
              <D className="mx-auto my-1 size-5 text-zinc-600 dark:text-zinc-300" aria-hidden />
              <p className="tabular-nums"><span className="font-medium">{d.max}°</span> <span className="text-zinc-400">{d.min}°</span></p>
              {d.rain != null && <p className="text-[10px] text-brand-600">{d.rain}%</p>}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[10px] text-zinc-400">Fonte: Open-Meteo</p>
    </div>
  );
}
