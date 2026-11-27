[English](README.md) | **Español**

# Gastos

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

App de Android sin conexión para anotar gastos e ingresos y ver cuánto ahorras cada mes. Todo vive en el móvil: sin cuentas, sin servidor, sin analítica.

La hice porque quería anotar cada pago en unos segundos sin dar mis datos bancarios a terceros. La uso a diario. Los pagos con Google Wallet se recogen solos gracias a un servicio nativo en Kotlin que lee el aviso de pago.

## Funciones

- **Anotar en segundos**: el botón + abre un panel con el teclado numérico ya abierto, la fecha de hoy y la categoría más usada preseleccionada.
- **Balance del mes** como dato principal, saldo total y barras de ingresos y gastos por semana, mes o año.
- **Movimientos** agrupados por día, con filtro (todos / ingresos / gastos) y búsqueda por concepto, categoría o nota.
- **Presupuestos** global y por categoría. Un cambio se aplica desde el mes actual: los meses pasados conservan su límite. Aviso al 80 % y superado al 100 %.
- **Movimientos recurrentes** (semanal, mensual, anual), generados al abrir la app. Un pago mensual del día 31 cae el 30 en abril y vuelve al 31 en mayo.
- **Pagos con Google Wallet** (solo Android): se guardan solos si el comercio tiene una regla segura, con la opción de deshacer. Si no, la app abre el formulario ya relleno. Las reglas se aprenden tras 2 confirmaciones con la misma categoría.
- **Copias de seguridad** en `.json` con suma de comprobación, validación antes de importar y una copia automática previa que se puede compartir o restaurar. **Exportar a CSV** para Excel (separador `;` y coma decimal).
- **Recordatorio diario** si ese día no has anotado nada, **bloqueo biométrico** y cuatro temas de color.

## Decisiones técnicas

| Tema | Decisión | Por qué |
| --- | --- | --- |
| Dinero | Céntimos enteros (`6430` = 64,30 €), siempre positivos; el signo lo da `kind` | Sin errores de redondeo de coma flotante |
| Fechas | Texto ISO local (`2026-09-27T18:42:00`) | Un pago a las 23:30 se queda en su día, sea cual sea la zona horaria |
| Borrado | Borrado suave (`deleted_at`) | Deshacer durante 5 segundos sin guardar una copia |
| Saldo | Se calcula al leer, nunca se guarda | No puede desincronizarse de los movimientos |
| Esquema | Migraciones versionadas en `PRAGMA user_version`; cada migración y su número de versión van en una transacción | Un cierre a mitad de migración deja la base en la versión anterior |
| Importar | Las filas se validan contra el esquema de Drizzle y luego se sustituyen todas las tablas en una transacción | O se importa la copia entera o no cambia nada |
| Concurrencia | SQLite en modo WAL, compartida por la app (expo-sqlite) y el servicio en Kotlin (`SQLiteDatabase` de Android) con `busy_timeout` | El servicio puede escribir con la app abierta |
| Capas | Pantallas → hooks de consulta y servicios → repositorios → SQLite; lógica pura en `src/domain` | Las pantallas nunca escriben SQL; repositorios y dominio se prueban sin móvil |
| CSV | Las celdas de texto que empiezan por `= + - @` llevan `'` delante | El nombre de un comercio que llega en un aviso no puede ejecutarse como fórmula de Excel |

## Stack

- **App**: Expo SDK 57, React Native 0.86, TypeScript (estricto), Expo Router
- **Datos**: SQLite (expo-sqlite) con Drizzle ORM, TanStack Query para las lecturas, Zustand para el estado de la interfaz
- **Nativo**: módulo de Expo en Kotlin con un `NotificationListenerService`
- **Calidad**: Jest (dominio, SQLite en memoria con better-sqlite3, componentes), ESLint, flujos de extremo a extremo con Maestro, GitHub Actions
- **Build**: EAS Build

## Puesta en marcha

Requisitos: Node.js 24 (la versión que usan la CI y EAS) y una cuenta de Expo (EAS) o Android Studio.

```bash
npm install
```

La app incluye un módulo nativo propio (`modules/wallet-listener`), así que **no funciona en Expo Go**: necesita un *development build*.

Compilar en la nube (sin Android Studio) e instalar el APK en el móvil:

```bash
npx eas-cli@latest build --profile development --platform android
```

Después, con el APK instalado:

```bash
npx expo start --dev-client
```

Con Android Studio instalado también se puede compilar en local:

```bash
npx expo run:android
```

Para el uso diario sin servidor de desarrollo, el perfil `preview` genera un APK independiente:

```bash
npx eas-cli@latest build --profile preview --platform android
```

## Datos de demostración

[`docs/demo/copia-demo.json`](docs/demo/copia-demo.json) es una copia con tres meses de movimientos inventados, presupuestos, recurrentes y reglas de comercios. Impórtala en Ajustes › Importar copia de seguridad. Importar **sustituye todos tus datos**: antes la app guarda una copia automática, que puedes restaurar en Ajustes › Copias automáticas.

## Ejemplos de uso

**Anotar un gasto**: pulsa +, escribe `64,30`, añade el concepto «Supermercado» y pulsa *Guardar gasto*. Inicio muestra `−64,30` al momento.

**Pago automático con Google Wallet**: tras pagar, Wallet publica un aviso como este:

```
Burger Plaza
14,90 con Visa ****
```

El servicio lee `14,90 €` en *Burger Plaza*. Si ese comercio ya tiene una regla segura (2 confirmaciones con la misma categoría), el gasto se guarda con un aviso para deshacerlo. Si no, el aviso abre el formulario ya relleno.

**Exportar a CSV** (Ajustes › Exportar a CSV):

```
Fecha;Tipo;Categoría;Concepto;Importe;Origen;Nota
27/09/2026 18:42;Gasto;Comida;Supermercado;-64,30;Google Wallet;
25/09/2026 09:00;Ingreso;Salario;Nómina;2150,00;A mano;
```

### Activar los pagos con Google Wallet

1. Ajustes › Pagos automáticos › «Leer pagos de Google Wallet».
2. Android abre «Acceso a notificaciones»: activa **Gastos**. Permite también las notificaciones para ver la opción de deshacer.
3. Ajustes muestra si el lector está conectado. Si se desconecta a menudo (habitual en Samsung), quita Gastos de las apps en suspensión en los ajustes de batería del móvil.
4. Opcional: activa el **modo de prueba** en «Reglas de comercios» y paga algo. Verás el texto exacto del aviso y lo que ha leído la app. Si tu tarjeta usa otro formato, cambia `src/domain/walletParser.ts` **y** `WalletParser.kt`: comparten la misma lógica y la versión en TypeScript está cubierta por tests.

La app se instala directamente como APK, fuera de Google Play, cuya revisión es estricta con este permiso.

## Tests

```bash
npm test            # Jest: lógica de dominio, repositorios con SQLite en memoria y componentes
npm run typecheck
npm run lint
```

Los tests cubren la lectura y el formato de importes, fechas y periodos, presupuestos, recurrentes, el lector de avisos de Wallet (con textos de avisos reales), migraciones, repositorios, la ida y vuelta de las copias y su validación al importar, y la exportación a CSV. Las pantallas no tienen tests unitarios; los flujos principales están en `.maestro/` (necesitan [Maestro](https://maestro.dev) y la app instalada):

```bash
maestro test .maestro
```

GitHub Actions comprueba tipos, lint y tests, y compila la app de Android para compilar el módulo en Kotlin.

## Privacidad y seguridad

- La app no hace peticiones de red: ningún dato sale del móvil salvo que compartas una copia o un CSV.
- La base de datos y las copias **no están cifradas**. Las copias incluyen el texto de los avisos de Wallet leídos. Guárdalas en un sitio privado.
- La copia de seguridad del sistema Android está desactivada (`allowBackup: false`).
- El bloqueo biométrico opcional oculta el contenido en la pantalla de apps recientes.

## Limitaciones

- Solo Android. No funciona en Expo Go ni en la web.
- La lectura de los avisos de Wallet depende de su redacción, que cambia según la tarjeta y el idioma (se admiten español e inglés).
- Android puede detener el servicio de notificaciones. La app pide reconectarlo cada vez que se abre, pero un pago hecho mientras estaba desconectado no se registra.
- Una sola cuenta («Cuenta principal») y solo euros.

## Estructura

```
src/app/                 rutas (Expo Router)
  (tabs)/                Inicio, Movimientos, Estadísticas, Ajustes y la barra flotante
  movimiento/[id].tsx    detalle de un movimiento
  nuevo.tsx              nuevo / editar movimiento (panel)
  importar.tsx           confirmación al importar una copia
  ajustes/               categorías y presupuestos, pagos automáticos y reglas de comercios
src/db/                  esquema Drizzle, migraciones (PRAGMA user_version), cliente SQLite
src/repos/               acceso a datos (movimientos, categorías, presupuestos, recurrentes, capturas…)
src/domain/              lógica pura y probada: dinero, fechas, periodos, presupuestos, CSV, copias, lector de Wallet
src/queries/             hooks de TanStack Query
src/services/            acciones, archivos, recordatorio, bloqueo
src/store/               Zustand (tema, mes elegido, avisos)
src/ui/                  tokens de tema y componentes base
modules/wallet-listener/ servicio de Android (Kotlin) que lee los avisos de Google Wallet
```

## Licencia

[MIT](LICENSE) © 2026 Manuel Jesús Pascual
