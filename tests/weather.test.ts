import { describe, expect, it } from "vitest";
import { describeWeather, shootingHint } from "../src/lib/weather-codes";

describe("weather-codes", () => {
  it("traduz os códigos", () => {
    expect(describeWeather(0).label).toBe("Céu limpo");
    expect(describeWeather(2).icon).toBe("parcial");
    expect(describeWeather(81).label).toBe("Pancadas de chuva");
    expect(describeWeather(95).icon).toBe("temporal");
  });
  it("dá a dica de gravação", () => {
    expect(shootingHint(0, 10)).toBe("Bom para gravações externas.");
    expect(shootingHint(1, 70)).toContain("plano B");
    expect(shootingHint(95, 90)).toContain("drone");
  });
});
