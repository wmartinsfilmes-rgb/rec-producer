// Códigos de tempo da OMM usados pela Open-Meteo → texto e ícone.
export type WeatherIcon = "sol" | "parcial" | "nublado" | "neblina" | "garoa" | "chuva" | "temporal";

export function describeWeather(code: number): { label: string; icon: WeatherIcon } {
  if (code === 0) return { label: "Céu limpo", icon: "sol" };
  if (code === 1 || code === 2) return { label: "Parcialmente nublado", icon: "parcial" };
  if (code === 3) return { label: "Nublado", icon: "nublado" };
  if (code === 45 || code === 48) return { label: "Neblina", icon: "neblina" };
  if (code >= 51 && code <= 57) return { label: "Garoa", icon: "garoa" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: code >= 80 ? "Pancadas de chuva" : "Chuva", icon: "chuva" };
  if (code >= 95) return { label: "Tempestade", icon: "temporal" };
  if (code >= 71 && code <= 86) return { label: "Neve", icon: "nublado" };
  return { label: "Tempo instável", icon: "nublado" };
}

/** Dica para gravação externa. */
export function shootingHint(code: number, rain: number | null) {
  if (code >= 95) return "Tempestade prevista: evite gravação externa e drone.";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82) || (rain ?? 0) >= 60) return "Chance alta de chuva: tenha plano B para gravações externas.";
  if (code === 45 || code === 48) return "Neblina: atenção a voos de drone pela manhã.";
  return "Bom para gravações externas.";
}
