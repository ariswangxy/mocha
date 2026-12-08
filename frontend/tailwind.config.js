const { hairlineWidth } = require('nativewind/theme');
const plugin = require('tailwindcss/plugin');
// Tailwind loads its config through jiti, so the TypeScript theme can be required directly. Every
// value below comes from src/theme.ts: change a token there, never here.
const { colors, fonts, mochaColors, radius, semanticColors, type, typeClassNames } = require('./src/theme.ts');

const px = (n) => `${n}px`;

// Mocha's type scale by role (`text-body`, `text-body-sm`, `text-heading`): [size, { line height, tracking }].
const fontSize = Object.fromEntries(
  Object.values(type).map((t, i) => [
    typeClassNames[i],
    [px(t.fontSize), { lineHeight: px(t.lineHeight), ...('letterSpacing' in t && { letterSpacing: px(t.letterSpacing) }) }],
  ]),
);

/**
 * Tailwind for NativeWind v4 (Tailwind CSS v3), with the names React Native Reusables expects.
 * Mocha is light only, so colours are plain values rather than CSS variables.
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  // Mocha loads each weight as its own font family (src/app/_layout.tsx), so a weight is chosen by
  // family, not by font-weight: that keeps native and web from faking one. See the plugin below.
  corePlugins: { fontWeight: false },
  theme: {
    extend: {
      fontFamily: {
        sans: [fonts.sans, 'system-ui', 'sans-serif'],
        voice: [fonts.voice, 'Georgia', 'serif'],
        'voice-semibold': [fonts.voiceBold, 'Georgia', 'serif'],
      },
      fontSize,
      colors: { ...semanticColors, ...mochaColors },
      // sm 4, md 6 (fields), lg 8 (controls, buttons, cards), xl 12 (the composer, panels); note, field, pill by name.
      borderRadius: {
        sm: px(radius.field - 2),
        md: px(radius.field),
        lg: px(radius.sm),
        xl: px(radius.md),
        note: px(radius.note),
        field: px(radius.field),
        pill: px(radius.pill),
      },
      borderWidth: {
        hairline: hairlineWidth(),
      },
      // Native has no :focus-visible; the 2px cocoa outline only shows on web.
      outlineColor: { focus: colors.focus },
    },
  },
  future: {
    hoverOnlyWhenSupported: true,
  },
  plugins: [
    require('tailwindcss-animate'),
    // font-normal / font-medium / font-semibold (and the heavier names, which Mocha doesn't load,
    // mapped to its heaviest) pick the Hanken family for that weight.
    plugin(({ addUtilities }) =>
      addUtilities({
        '.font-thin, .font-extralight, .font-light, .font-normal': { fontFamily: fonts.sans },
        '.font-medium': { fontFamily: fonts.sansMedium },
        '.font-semibold, .font-bold, .font-extrabold, .font-black': { fontFamily: fonts.sansBold },
      }),
    ),
  ],
};
