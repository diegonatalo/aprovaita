import type { ThemeColors } from "@/lib/theme";

/** Cor da barra do navegador em cada tema: o `--background` de `app/globals.css`. */
export const THEME_COLORS: ThemeColors = { light: "#f5f2eb", dark: "#06151d" };

/**
 * Script inline, antes do `themeScript`: cria a `<meta name="theme-color">` que o `themeScript` e o
 * `useTheme` ajustam ao tema escolhido. Ela não pode vir de `viewport.themeColor`: essa é do React,
 * que a recria com a cor original ao navegar.
 */
export const THEME_COLOR_META_SCRIPT =
  `(function(){var m=document.createElement("meta");m.name="theme-color";` +
  `m.content=${JSON.stringify(THEME_COLORS.light)};document.head.append(m)})();`;
