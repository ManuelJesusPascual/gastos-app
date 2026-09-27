# Gastos

App personal para Android (Expo + React Native) para anotar gastos e ingresos y ver cuánto ahorras cada mes. Todo vive en el móvil: sin cuentas, sin servidor, sin analítica.

Implementa el diseño técnico «App de gastos e ingresos» y la propuesta D del lienzo: Inicio, Nuevo movimiento, Movimientos, Detalle, Estadísticas, Ajustes e Importar copia.

## Qué hace

- **Anotar en segundos**: el botón + abre un panel con el teclado numérico ya activo, la categoría más usada preseleccionada y la fecha de hoy. Al guardar vibra y se cierra.
- **Balance del mes** como dato principal, saldo total y barras de ingresos/gastos por semana, mes o año.
- **Movimientos** agrupados por día, con filtro (Todos / Ingresos / Gastos) y búsqueda por concepto o categoría.
- **Detalle** con origen (a mano o Google Wallet), repetición (semanal, mensual, anual), nota y gasto de la categoría frente a su presupuesto. Borrar muestra «Deshacer» durante 5 s.
- **Estadísticas**: anillo por categoría, comparación con el mes anterior y barras de presupuesto (aviso al 80 %, naranja al 100 %).
- **Presupuestos** global y por categoría; un cambio se aplica desde el mes actual y los anteriores conservan su límite.
- **Movimientos recurrentes**: al abrir la app se generan los pendientes (p. ej. la nómina del día 25).
- **Pagos con Google Wallet** (solo Android): un servicio nativo lee el aviso de Wallet tras cada pago, lo guarda como gasto si hay una regla segura para ese comercio (con aviso y «Deshacer») o abre el panel ya relleno. Las reglas se aprenden solas tras 2 confirmaciones. Incluye modo de prueba para ajustar el lector a tu tarjeta.
- **Copias de seguridad** en .json (compartir a Drive, Descargas…), importación con validación, suma de comprobación y copia automática previa; **exportar a CSV** (separador `;` y coma decimal para Excel en español).
- **Recordatorio diario** si ese día no has anotado nada, **bloqueo** con huella o Face ID y cuatro **temas** (Salvia, Arena, Pizarra, Lavanda).

## Puesta en marcha

Requisitos: Node 20+, y para Android una cuenta de Expo (EAS) o Android Studio.

```bash
npm install
```

La app usa un módulo nativo propio (`modules/wallet-listener`), así que **no funciona en Expo Go**: hace falta un *development build*.

Compilar en la nube (recomendado, sin Android Studio) e instalar el APK en el móvil:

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

Para uso diario sin servidor de desarrollo, el perfil `preview` genera un APK independiente:

```bash
npx eas-cli@latest build --profile preview --platform android
```

### Activar los pagos con Google Wallet

1. Ajustes › Pagos automáticos › «Leer pagos de Google Wallet».
2. Android abre «Acceso a notificaciones»: activa **Gastos**.
3. Opcional: activa el **modo de prueba** en «Reglas de comercios» y paga algo; verás el texto exacto del aviso y lo que ha leído la app. Si tu tarjeta usa otro formato, ajusta `src/domain/walletParser.ts` **y** `WalletParser.kt` (tienen la misma lógica).

La app se instala directamente (APK), sin pasar por la revisión pública de Google Play, que es estricta con este permiso.

## Calidad

```bash
npm test            # Jest: dominio, base SQLite en memoria y componentes
npm run typecheck
npm run lint
```

Los flujos completos están en `.maestro/` (requieren [Maestro](https://maestro.dev) y la app instalada):

```bash
maestro test .maestro
```

### Vista previa en el navegador

`npm run web` abre la app en el navegador para revisar pantallas (el módulo de Wallet, el bloqueo y las notificaciones no existen en web). expo-sqlite 57 en web tiene un fallo que corta las respuestas síncronas de más de 255 bytes (`web/WorkerChannel.ts` escribe la longitud en un solo byte); para usar la vista previa hay que cambiar en `node_modules/expo-sqlite/web/WorkerChannel.ts` la línea `resultArray.set(new Uint32Array([length]), 0);` por `new Uint32Array(resultBuffer, 0, 1)[0] = length;`. No afecta a Android.

## Estructura

```
src/app/                 rutas (Expo Router)
  (tabs)/_layout.tsx     barra flotante con el botón +
  (tabs)/index.tsx       Inicio
  (tabs)/movimientos.tsx
  (tabs)/estadisticas.tsx
  (tabs)/ajustes.tsx
  movimiento/[id].tsx    Detalle
  nuevo.tsx              Nuevo / editar movimiento (panel)
  importar.tsx           Confirmar importación de copia
  ajustes/categorias.tsx Categorías y presupuestos
  ajustes/pagos.tsx      Pagos automáticos y reglas de comercios
src/db/                  esquema Drizzle, migraciones (PRAGMA user_version), cliente SQLite
src/repos/               acceso a datos (movimientos, categorías, presupuestos, recurrentes, capturas…)
src/domain/              lógica pura y probada: dinero, fechas, periodos, presupuestos, CSV, copias, lector de Wallet
src/queries/             hooks de TanStack Query
src/services/            acciones, archivos, recordatorio, bloqueo
src/store/               Zustand (tema, mes elegido, avisos)
src/ui/                  tokens de tema y componentes base
modules/wallet-listener/ servicio nativo de Android (Kotlin) que lee los avisos de Google Wallet
```

Decisiones clave: importes en céntimos enteros; fechas como texto ISO local; ids UUID; borrado suave; el saldo total se calcula al leer; las pantallas nunca leen SQLite directamente.
