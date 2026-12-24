import { registerHooks } from 'node:module';

// material-color-utilities 0.4.0 ships ESM with extensionless imports, which
// Node refuses to resolve on its own.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !specifier.endsWith('.js')) return next(`${specifier}.js`, context);
      throw error;
    }
  },
});

const { DynamicScheme, Hct, Variant, argbFromHex, hexFromArgb } = await import('@material/material-color-utilities');

const ROLES = [
  'surfaceContainer', 'surfaceContainerHigh', 'surfaceContainerHighest', 'onSurface', 'onSurfaceVariant', 'outlineVariant',
  'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer',
  'secondaryContainer', 'onSecondaryContainer',
  'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
];

/** Material 3 colour roles for a seed. Fidelity keeps the container close to the seed itself. */
export function createTheme(seed, isDark) {
  const scheme = new DynamicScheme({
    sourceColorHct: Hct.fromInt(argbFromHex(seed)),
    variant: Variant.FIDELITY,
    contrastLevel: 0,
    isDark,
  });
  return Object.fromEntries(ROLES.map((role) => [role, hexFromArgb(scheme[role])]));
}
