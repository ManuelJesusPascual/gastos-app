**English** | [Español](README.es.md)

# Gastos

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

An offline Android app to track expenses and income and see how much you save each month. Everything lives on the phone: no accounts, no server, no analytics.

I built it because I wanted to log every payment in a few seconds without handing my bank data to a third party. I use it every day. Payments made with Google Wallet are picked up automatically by a native Kotlin service that reads the payment notification.

## Features

- **Log in seconds**: the + button opens a panel with the numeric keyboard already open, today's date and the most used category preselected.
- **Monthly balance** as the headline figure, total balance, and income/expense bars by week, month or year.
- **Movements** grouped by day, with filters (all / income / expenses) and search by concept, category or note.
- **Budgets**, global and per category. A change applies from the current month onwards: past months keep their limit. Warning at 80 %, over budget at 100 %.
- **Recurring movements** (weekly, monthly, yearly), generated when the app opens. A monthly payment on the 31st falls on the 30th in April and goes back to the 31st in May.
- **Google Wallet payments** (Android only): saved automatically when the merchant has a safe rule, with an Undo action. Otherwise the app opens the form pre-filled. Rules are learnt after 2 confirmations with the same category.
- **Backups** as `.json` with a checksum, validation before import and an automatic safety copy that can be shared or restored. **CSV export** for Excel (`;` separator and decimal comma).
- **Daily reminder** if nothing was logged that day, **biometric lock** and four colour themes.

## Engineering decisions

| Topic | Decision | Why |
| --- | --- | --- |
| Money | Integer cents (`6430` = 64,30 €), always positive; the sign comes from `kind` | No floating-point rounding errors |
| Dates | Local ISO text (`2026-09-27T18:42:00`) | A payment at 23:30 stays on the day it happened, whatever the time zone |
| Deletion | Soft delete (`deleted_at`) | 5-second Undo without keeping a copy |
| Balance | Computed on read, never stored | It cannot drift from the movements |
| Schema | Versioned migrations in `PRAGMA user_version`; each migration and its version bump run in one transaction | A crash mid-migration leaves the database at the previous version |
| Import | Rows are validated against the Drizzle schema, then every table is replaced in one transaction | Either the whole backup is imported or nothing changes |
| Concurrency | SQLite in WAL mode, shared by the app (expo-sqlite) and the Kotlin service (Android `SQLiteDatabase`) with `busy_timeout` | The service can write while the app is open |
| Layers | Screens → query hooks and services → repositories → SQLite; pure logic in `src/domain` | Screens never write SQL; repositories and domain are tested without a phone |
| CSV | Text cells starting with `= + - @` are prefixed with `'` | A merchant name from a notification cannot run as an Excel formula |

## Tech stack

- **App**: Expo SDK 57, React Native 0.86, TypeScript (strict), Expo Router
- **Data**: SQLite (expo-sqlite) with Drizzle ORM, TanStack Query for reads, Zustand for UI state
- **Native**: Expo module in Kotlin with a `NotificationListenerService`
- **Quality**: Jest (domain, in-memory SQLite with better-sqlite3, components), ESLint, Maestro end-to-end flows, GitHub Actions
- **Build**: EAS Build

## Getting started

Requirements: Node.js 24 (the version used by CI and EAS), and an Expo account (EAS) or Android Studio.

```bash
npm install
```

The app includes its own native module (`modules/wallet-listener`), so **it does not run in Expo Go**: it needs a development build.

Build in the cloud (no Android Studio needed) and install the APK on the phone:

```bash
npx eas-cli@latest build --profile development --platform android
```

Then, with the APK installed:

```bash
npx expo start --dev-client
```

With Android Studio installed you can also build locally:

```bash
npx expo run:android
```

For daily use without a development server, the `preview` profile builds a standalone APK:

```bash
npx eas-cli@latest build --profile preview --platform android
```

## Demo data

[`docs/demo/copia-demo.json`](docs/demo/copia-demo.json) is a backup with three months of invented movements, budgets, recurring payments and merchant rules. Import it from Settings › Import backup. Importing **replaces all your data**: the app first saves an automatic copy, which you can restore from Settings › Automatic copies.

## Usage examples

**Log an expense**: tap +, type `64,30`, add the concept "Supermarket" and tap *Save expense*. Home shows `−64,30` straight away.

**Automatic Google Wallet payment**: after paying, Wallet posts a notification like this one:

```
Burger Plaza
14,90 con Visa ****
```

The service reads `14,90 €` at *Burger Plaza*. If that merchant already has a safe rule (2 confirmations with the same category), the expense is saved with an Undo notification. If not, the notification opens the form pre-filled.

**CSV export** (Settings › Export to CSV):

```
Fecha;Tipo;Categoría;Concepto;Importe;Origen;Nota
27/09/2026 18:42;Gasto;Comida;Supermercado;-64,30;Google Wallet;
25/09/2026 09:00;Ingreso;Salario;Nómina;2150,00;A mano;
```

### Enabling Google Wallet payments

1. Settings › Automatic payments › "Read Google Wallet payments".
2. Android opens "Notification access": enable **Gastos**. Also allow notifications so you can see the Undo action.
3. Settings shows whether the reader is connected. If it disconnects often (common on Samsung), remove Gastos from the sleeping apps list in the phone's battery settings.
4. Optional: turn on **test mode** in "Merchant rules" and pay something. You will see the exact notification text and what the app read. If your card uses another format, change `src/domain/walletParser.ts` **and** `WalletParser.kt`: they share the same logic and the TypeScript version is covered by tests.

The app is installed directly as an APK, outside Google Play, whose review is strict about this permission.

## Testing

```bash
npm test            # Jest: domain logic, in-memory SQLite repositories and components
npm run typecheck
npm run lint
```

The tests cover money parsing and formatting, dates and periods, budgets, recurrences, the Wallet notification parser (with real notification texts), migrations, repositories, backup round trip and import validation, and CSV export. Screens are not unit tested; the main flows are in `.maestro/` (they need [Maestro](https://maestro.dev) and the app installed):

```bash
maestro test .maestro
```

GitHub Actions runs the type check, lint and tests, and builds the Android app to compile the Kotlin module.

## Privacy and security

- The app makes no network requests: no data leaves the phone unless you share a backup or a CSV.
- The database and backups are **not encrypted**. Backups include the text of the Wallet notifications that were read. Store them somewhere private.
- Android system backup is disabled (`allowBackup: false`).
- The optional biometric lock hides the content in the recent apps screen.

## Limitations

- Android only. Expo Go and the web are not supported.
- Reading Wallet notifications depends on their wording, which changes with the card and the language (Spanish and English are supported).
- Android may stop the notification service. The app asks to reconnect it every time it opens, but a payment made while it was disconnected is not recorded.
- One account ("Main account") and euros only.

## Project structure

```
src/app/                 routes (Expo Router)
  (tabs)/                Home, Movements, Statistics, Settings and the floating tab bar
  movimiento/[id].tsx    movement detail
  nuevo.tsx              new / edit movement (panel)
  importar.tsx           backup import confirmation
  ajustes/               categories and budgets, automatic payments and merchant rules
src/db/                  Drizzle schema, migrations (PRAGMA user_version), SQLite client
src/repos/               data access (movements, categories, budgets, recurrences, captures…)
src/domain/              pure, tested logic: money, dates, periods, budgets, CSV, backups, Wallet parser
src/queries/             TanStack Query hooks
src/services/            actions, files, reminder, lock
src/store/               Zustand (theme, selected month, toasts)
src/ui/                  theme tokens and base components
modules/wallet-listener/ Android service (Kotlin) that reads Google Wallet notifications
```

## License

[MIT](LICENSE) © 2026 Manuel Jesús Pascual
