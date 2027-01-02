// The app's Material 3 components as Tailwind classes, in the colour roles of
// globals.css, so every page draws them the same way. Buttons are the app's
// stadium shape; cards and notices its 24 px corners.

const BUTTON_BASE =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium " +
  "transition-colors disabled:pointer-events-none disabled:opacity-40";

// FilledButton: the main action.
export const FILLED_BUTTON_CLASS = `${BUTTON_BASE} bg-primary text-on-primary hover:bg-primary/90`;

// FilledButton.tonal: a secondary action.
export const TONAL_BUTTON_CLASS =
  `${BUTTON_BASE} bg-secondary-container text-on-secondary-container hover:bg-surface-container-highest`;

// A secondary action whose icon keeps its own colours, so it sits on white.
export const LIGHT_BUTTON_CLASS =
  `${BUTTON_BASE} bg-surface-container-lowest text-on-secondary-container hover:bg-surface-container-low`;

// OutlinedButton.
export const OUTLINED_BUTTON_CLASS = `${BUTTON_BASE} border border-outline text-primary hover:bg-primary/10`;

// TextButton: a dialog's or a notice's action.
export const TEXT_BUTTON_CLASS =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium text-primary " +
  "transition-colors hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-40";

// A destructive FilledButton (the app colours it with the error role).
export const DANGER_BUTTON_CLASS = `${BUTTON_BASE} bg-error text-on-error hover:bg-error/90`;

// SettingsCard.
export const CARD_CLASS = "rounded-3xl bg-surface-container";

// The app's OutlinedInputBorder: 16 px corners, 16 px padding.
export const INPUT_CLASS =
  "w-full rounded-2xl border border-outline bg-transparent p-4 text-base text-on-surface " +
  "placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary " +
  "disabled:opacity-40";

// The page's headline (headlineSmall in the app's prompts).
export const PAGE_TITLE_CLASS = "text-2xl font-bold text-on-surface";
