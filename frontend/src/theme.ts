import {
  Badge,
  Checkbox,
  createTheme,
  type CSSVariablesResolver,
  defaultVariantColorsResolver,
  type MantineColorsTuple,
  Pagination,
  Radio,
  Switch,
  type VariantColorsResolver,
} from "@mantine/core";

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    "--mantine-color-body": "#f5f5f7",
    "--mantine-color-text": "#1d1d1f",
    "--mantine-color-dimmed": "#6e6e73",
    "--mantine-color-placeholder": "#6e6e73",
    "--mantine-color-default": "#ffffff",
    "--mantine-color-default-hover": "#f5f5f7",
    "--mantine-color-default-border": "#d2d2d7",
  },
  dark: {
    "--mantine-color-body": "#141416",
    "--mantine-color-text": "#f5f5f7",
    "--mantine-color-dimmed": "#98989d",
    "--mantine-color-placeholder": "#98989d",
    "--mantine-color-default": "#1c1c1e",
    "--mantine-color-default-hover": "#2c2c2e",
    "--mantine-color-default-border": "#38383a",
    "--mantine-color-error": "#ff453a",
    "--mantine-color-red-filled": "#c41e15",
    "--mantine-color-red-filled-hover": "#a3160f",
  },
});

const appleGray: MantineColorsTuple = [
  "#f5f5f7",
  "#e8e8ed",
  "#d2d2d7",
  "#aeaeb2",
  "#8e8e93",
  "#6e6e73",
  "#48484a",
  "#3a3a3c",
  "#2c2c2e",
  "#1d1d1f",
];

const statusGreen: MantineColorsTuple = [
  "#eafaf0",
  "#d1f4dd",
  "#a3e9bc",
  "#70dc96",
  "#43cf75",
  "#34c759",
  "#28a745",
  "#218838",
  "#196c2e",
  "#125122",
];

const statusRed: MantineColorsTuple = [
  "#fff0ef",
  "#ffdad7",
  "#ffb3ad",
  "#ff8980",
  "#ff6257",
  "#ff3b30",
  "#e02a20",
  "#c41e15",
  "#a3160f",
  "#7d0f0a",
];

const PRIMARY_CONTRAST = "var(--mantine-primary-color-contrast)";

/**
 * `autoContrast` picks black or white from the light-scheme shade only, which puts white text on
 * the pale gray that dark mode fills buttons with. The primary contrast variable follows the scheme.
 */
const variantColorResolver: VariantColorsResolver = (input) => {
  const colors = defaultVariantColorsResolver(input);
  const isPrimary = input.variant === "filled" && input.color === input.theme.primaryColor;
  return isPrimary ? { ...colors, color: PRIMARY_CONTRAST } : colors;
};

export const theme = createTheme({
  primaryColor: "appleGray",
  primaryShade: { light: 8, dark: 2 },
  autoContrast: true,
  variantColorResolver,
  colors: {
    appleGray,
    green: statusGreen,
    red: statusRed,
  },
  shadows: {
    xs: "none",
    sm: "none",
    md: "none",
    lg: "none",
    xl: "none",
  },
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Segoe UI", Roboto, sans-serif',
  fontFamilyMonospace:
    'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  defaultRadius: "md",
  components: {
    Checkbox: Checkbox.extend({ defaultProps: { iconColor: PRIMARY_CONTRAST } }),
    Radio: Radio.extend({ defaultProps: { iconColor: PRIMARY_CONTRAST } }),
    Switch: Switch.extend({ defaultProps: { color: "var(--switch-on)" } }),
    Pagination: Pagination.extend({
      vars: () => ({ root: { "--pagination-active-color": PRIMARY_CONTRAST } }),
    }),
    Badge: Badge.extend({
      styles: {
        label: {
          fontSize: 11,
        },
      },
    }),
  },
});
