import { describe, expect, it } from "vitest";
import { normalizeSettings } from "../src/config/model";
import { getTheme, themes, themeValues } from "../src/themes";
import { parseHex, readableOn, toHex, toHsl, fromHsl } from "../src/themes/color";

describe("theme options", () => {
  it("falls back to defaults for missing or invalid values and clamps ranges", () => {
    const v = themeValues(getTheme("hacker"), { color: "nope", rainSpeed: 9999, scanlines: "yes", glyphs: "binary" });
    expect(v.color).toBe("#48ff80");
    expect(v.rainSpeed).toBe(300);
    expect(v.scanlines).toBe(true);
    expect(v.glyphs).toBe("binary");
  });

  it("gives every theme variables for both variants without throwing", () => {
    for (const th of Object.values(themes)) {
      const v = themeValues(th, {});
      for (const dark of [false, true]) for (const val of Object.values(th.vars?.(v, dark) ?? {})) expect(val).not.toMatch(/NaN|undefined/);
    }
  });

  it("keeps per-theme settings and drops broken variants", () => {
    const s = normalizeSettings({ themes: { hacker: { rainSpeed: 150 }, bad: 3 }, variants: { glass: "dark", hacker: "purple" } });
    expect(s.themes.hacker).toEqual({ rainSpeed: 150 });
    expect(s.themes.bad).toEqual({});
    expect(s.variants).toEqual({ glass: "dark" });
  });
});

describe("colour helpers", () => {
  it("round-trips through HSL and picks readable text", () => {
    const c = parseHex("#3ef0ff")!;
    const [h, s, l] = toHsl(c);
    expect(toHex(fromHsl(h, s, l))).toBe("#3ef0ff");
    expect(readableOn(parseHex("#ffe600")!)).toBe("#111317");
    expect(readableOn(parseHex("#1a1030")!)).toBe("#ffffff");
  });
});
