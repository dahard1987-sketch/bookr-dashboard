import type { Config } from "tailwindcss";

// Supabase studio 토큰 체계(background / surface / foreground / border / brand)를 그대로 옮김.
// 값은 app/globals.css. brand 만 진보라 #613F80.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["SUIT Variable", "SUIT", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        background: {
          DEFAULT: v("background"),
          alternative: v("background-alternative"),
          sidebar: v("background-sidebar"),
          button: v("background-button"),
          field: v("background-field"),
        },
        surface: { 75: v("surface-75"), 100: v("surface-100"), 200: v("surface-200"), 300: v("surface-300") },
        foreground: { DEFAULT: v("foreground"), light: v("foreground-light"), lighter: v("foreground-lighter"), muted: v("foreground-muted") },
        border: { DEFAULT: v("border"), muted: v("border-muted"), strong: v("border-strong"), stronger: v("border-stronger"), control: v("border-control") },
        brand: { DEFAULT: v("brand"), hover: v("brand-hover"), 200: v("brand-200"), 300: v("brand-300"), 400: v("brand-400"), 500: v("brand-500"), 600: v("brand-600") },
        destructive: { DEFAULT: v("destructive"), 200: v("destructive-200"), 500: v("destructive-500"), 600: v("destructive-600") },
        warning: { DEFAULT: v("warning"), 200: v("warning-200"), 500: v("warning-500"), 600: v("warning-600") },
        success: { DEFAULT: v("success"), 200: v("success-200"), 500: v("success-500"), 600: v("success-600") },
        subject: { eng: v("subject-eng"), math: v("subject-math"), kor: v("subject-kor"), sci: v("subject-sci") },
      },
      borderColor: { DEFAULT: v("border") },
      boxShadow: {
        xs: "0 1px 2px 0 rgb(0 0 0 / 0.04)",
        raised: "0 1px 3px 0 rgb(0 0 0 / 0.04), inset 0 1px 0 0 rgb(255 255 255 / 0.08), inset 0 0 0 1px rgb(0 0 0 / 0.06)",
        overlay: "0 12px 32px -8px rgb(0 0 0 / 0.25), 0 0 0 1px rgb(var(--border-strong))",
      },
      spacing: { 13: "3.25rem", 52: "13rem" },
    },
  },
  plugins: [],
};
export default config;
