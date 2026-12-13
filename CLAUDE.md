# Gestor de Mantenimiento — Frontend

SPA Angular de la plataforma de gestión de mantenimiento de maquinaria industrial (TSY2201, Grupo 17).

**Este repo es solo el frontend.** Los servicios viven en sus propios repos; si la UI necesita un cambio de contrato, se hace primero en el servicio dueño del dato. Fuentes de verdad, entorno local completo y decisiones abiertas: repo `plataforma`.

| Repositorio | Qué es |
| --- | --- |
| [gestor-mantenimiento-frontend](https://github.com/jito-jito/gestor-mantenimiento-frontend) | SPA Angular 22, contenedor Nginx |
| [gestor-mantenimiento-asset-service](https://github.com/jito-jito/gestor-mantenimiento-asset-service) | RF-01, RF-08, RF-09, RF-10 · esquema `assets` · puerto 3001 |
| [gestor-mantenimiento-maintenance-service](https://github.com/jito-jito/gestor-mantenimiento-maintenance-service) | RF-02, RF-03, RF-04, RF-06, RF-07 · esquema `maintenance` · puerto 3002 |
| [gestor-mantenimiento-notification-service](https://github.com/jito-jito/gestor-mantenimiento-notification-service) | RF-05 · esquema `notifications` · puerto 3003 |
| [gestor-mantenimiento-plataforma](https://github.com/jito-jito/gestor-mantenimiento-plataforma) | docker-compose, PostgreSQL local, documentos del curso y decisiones de arquitectura |

Los repos están en GitHub con el prefijo `gestor-mantenimiento-`; en el resto de este documento se nombran sin el prefijo. Los 5 se clonan como carpetas hermanas (`gestor_mantenimiento/gestor-mantenimiento-<repo>`). Un cambio de contrato de la API se hace en el servicio dueño y en `frontend` en commits enlazados (mismo mensaje y referencia al issue de Jira).

## Dominio en breve

- **Roles** (App Roles de Entra ID, llegan en el claim `roles` del token): `ADMIN` (administrador de planta), `TECHNICIAN` (técnico) y `AUDITOR` (solo lectura de auditoría y reportes).
- **Requisitos funcionales**: RF-01 activos, RF-02 incidencias (tickets), RF-03 bitácoras, RF-04 reportes y métricas, RF-05 avisos por correo, RF-06 usuarios, RF-07 mantenimiento preventivo, RF-08 repuestos, RF-09 documentación técnica y RF-10 sitios.
- **Incidencia = ticket.** Prioridad `NORMAL | URGENT | EMERGENCY`. Estados: Abierta → Asignada → En curso → Por aprobar → Cerrada, más Cancelada. El rechazo del cierre vuelve a En curso. Cerrada y Cancelada son terminales.
- **Ejecución preventiva**: `PLANNED | IN_PROGRESS | DONE | OVERDUE | CANCELLED`.
- **Entrega de avisos**: `pending | sent | failed | uncertain`, con reenvío manual.
- **Bajas lógicas** en todo: ningún «Eliminar» de la UI borra datos. Se muestra «Dar de baja», «Cancelar» o «Anular», con motivo.
- **Métricas RF-04**: tiempo de respuesta = desde la creación hasta el primer paso a En curso; tiempo de reparación = desde En curso hasta el cierre aprobado.

## Stack

| Área | Elección |
| --- | --- |
| Framework | Angular 22 (standalone components, signals, control flow `@if`/`@for`, zoneless) |
| Lenguaje | TypeScript en modo `strict` |
| Identidad | `@azure/msal-browser` 5 (Authorization Code + PKCE, single-tenant), usado directamente desde `core/auth`, sin `msal-angular` |
| Estilos | Tailwind CSS 4 con los tokens del mockup como variables CSS. Angular CDK para primitivas accesibles (overlay, dialog, a11y, table) |
| Estado | Servicios con signals por feature. `@ngrx/signals` (SignalStore) solo si un feature lo necesita |
| HTTP | `HttpClient` con interceptores funcionales. Cliente tipado generado desde el OpenAPI del backend (`ng-openapi-gen`) cuando esté publicado |
| Mocks | MSW 3 en desarrollo, para avanzar sin depender del backend |
| Gráficos | Apache ECharts vía `ngx-echarts` (solo en Reportes, con carga diferida) |
| Pruebas | Vitest (runner por defecto del CLI) para unitarias y componentes. Playwright para e2e |
| Calidad | ESLint (`angular-eslint`) y Prettier |
| Hosting | Contenedor propio con Nginx 1.30 (`Dockerfile`), desplegado en Azure Container Apps. CI con GitHub Actions |

Antes de agregar una dependencia nueva, justifícala aquí. Fija versiones exactas en `package.json`.

**Estado actual:** está instalado lo de Angular base, Vitest, Prettier y MSAL, más `angular-calendar` 0.32 con `date-fns` 4 para la vista mensual de mantenimiento preventivo (RF-07): calendario accesible y mantenido, compatible con Angular 22 y sin depender de animaciones. Su CSS se carga solo con ese feature (`execution-calendar.css`) y la telemetría de instalación (`@scarf/scarf`) está desactivada en `package.json`. Tailwind, Angular CDK, MSW, ECharts, ESLint y Playwright son el stack objetivo y se agregan cuando el feature que los usa entra. Los tokens del mockup viven por ahora como variables CSS en `src/styles.css`.

## Arquitectura del frontend

```
src/app/
  core/            # singleton: auth (sesión, guards de rol), http (interceptores), layout (shell + menú lateral), config
  shared/
    ui/            # componentes de presentación sin lógica de dominio: button, chip, card, table, field, empty-state, stepper
    models/        # tipos compartidos (Problem, Page<T>, Priority, TicketStatus…)
    utils/
  features/
    panel/         # inicio ADMIN
    mis-tareas/    # inicio TECHNICIAN
    incidencias/   # listado, detalle (bitácora, asignación, aprobación), nueva
    activos/       # listado, ficha (sitios, documentos, incidencias, bitácoras)
    sitios/
    repuestos/
    preventivos/   # calendario, planes, ejecución
    reportes/      # inicio AUDITOR
    avisos/
    usuarios/
    auditoria/
  app.routes.ts
  app.config.ts
mocks/    # handlers MSW y fixtures (cuando se agregue MSW)
```

Reglas:

- Cada feature expone sus rutas en `<feature>.routes.ts` y se carga con `loadChildren`/`loadComponent`. Un feature no importa nada de otro feature: lo común sube a `shared/` o `core/`.
- Dentro de un feature: `pages/` (componentes enrutados), `components/`, `data-access/` (servicio HTTP + estado con signals) y `models/`.
- Los componentes de `pages/` orquestan; los de `components/` y `shared/ui` reciben `input()` y emiten `output()`.
- `ChangeDetectionStrategy.OnPush` en todo componente. Formularios con Reactive Forms tipados.

## Rutas

Las rutas siguen el mapa de navegación del mockup. El menú lateral muestra solo lo que permite el rol.

| Ruta | Pantalla | Roles |
| --- | --- | --- |
| `/login` | Inicio de sesión | público |
| `/panel` | Panel de control | ADMIN |
| `/mis-tareas` | Mis tareas | TECHNICIAN |
| `/incidencias`, `/incidencias/nueva`, `/incidencias/:id` | Incidencias | ADMIN, TECHNICIAN (asignadas y reportadas por él), AUDITOR (lectura) |
| `/preventivos` | Calendario, planes y ejecuciones | ADMIN, TECHNICIAN (asignados), AUDITOR (lectura) |
| `/activos`, `/activos/:id` | Activos y ficha | todos (gestión solo ADMIN) |
| `/sitios` | Sitios | ADMIN, TECHNICIAN (consulta) |
| `/repuestos` | Repuestos e insumos | ADMIN, TECHNICIAN (consulta) |
| `/reportes` | Reportes e indicadores | ADMIN, AUDITOR |
| `/avisos` | Avisos por correo | ADMIN |
| `/usuarios` | Usuarios | ADMIN |
| `/auditoria` | Auditoría | ADMIN, AUDITOR |

Después del login se redirige al inicio de cada rol: ADMIN → `/panel`, TECHNICIAN → `/mis-tareas`, AUDITOR → `/reportes`.

## Autenticación y autorización

- Entra ID: tenant «Gestor Mantenimiento G17» (`752c90c6-213c-4c0e-9f42-527bc610cef5`), app «Gestor Mantenimiento SPA» (client id `5874f4fd-63de-4cc6-9c3f-22e645852815`), scope `api://5874f4fd-63de-4cc6-9c3f-22e645852815/access_as_user`. Redirect URIs: la URL del API Gateway y `http://localhost:4200`. «Asignación requerida» está activa: solo entran usuarios con un App Role asignado.
- `main.ts` lee `/config.json` (Nginx lo arma desde `AUTH_MODE` y `ENTRA_*` del contenedor; con `ng serve` se usa `environment`) y, en modo `entra`, inicia MSAL y completa el redirect antes de arrancar Angular (`core/auth/entra-session.ts`). `bearerTokenInterceptor` agrega `Authorization: Bearer` a las llamadas a `/api`. Los tokens los guarda MSAL en sessionStorage; no se guardan tokens a mano.
- El rol sale del claim `roles` del ID/access token. Un `roleGuard` y una directiva estructural (`*appHasRole`) ocultan rutas y acciones.
- **La UI no es la autorización.** Ocultar un botón es solo experiencia de uso: el backend decide (deny by default). Siempre maneja 403 y 404 con elegancia, aunque la UI «no debería» permitir llegar ahí.
- Modo `demo` (desarrollo y Docker local): `auth.service.ts` ofrece el ingreso «Ver como» por rol y `demoRoleInterceptor` envía `X-Demo-Role` y `X-Demo-User`. Los servicios solo aceptan esos headers con `AUTH_MODE=demo`. **No es seguro**: no se usa con datos reales. Ambos modos exponen la misma API pública (`user`, `role`, `hasRole`, `signOut`).

## Contrato con el backend

- API REST pública vía APIM, con prefijo `/v1`: `/assets`, `/sites`, `/assets/{id}/documents`, `/spare-parts`, `/tickets`, `/tickets/{id}/assign`, `/tickets/{id}/approve`, `/work-logs`, `/preventive-plans`, `/preventive-executions`, `/reports`, `/reports/{id}/results`, `/users`, `/notifications`, `/notifications/{id}/resend`, `/audit/assets` y `/audit/tickets`. Los endpoints `/internal/*` nunca se llaman desde el frontend.
- Errores en `application/problem+json` (RFC 9457). Un interceptor los normaliza a un `Problem` tipado:
  - 400 y 422: errores de validación o de regla, mostrados en el formulario.
  - 401: renovar sesión.
  - 403: «sin permiso».
  - 404: «no existe o no visible».
  - 409: conflicto de versión. Se ofrece recargar y reaplicar.
  - 429: reintentar más tarde.
  - 503: «servicio no disponible». Por ejemplo, Asset caído al crear una incidencia: no se crea y se ofrece reintentar.
- Concurrencia optimista: los `PUT` envían la `version` del recurso.
- Los comandos que se pueden reintentar envían el header `Idempotency-Key` (UUID por intento lógico, no por reintento).
- Cada petición envía `X-Request-Id` para correlación, y se muestra en los mensajes de error para soporte.
- Paginación por cursor u offset acotado: usa siempre el tipo `Page<T>` compartido. Un listado no se queda en los primeros 100: muestra `Pager` (`shared/ui/pager`, «Anterior / Siguiente», oculto si todo cabe en una página) o, en un selector, un campo de búsqueda que filtra en la API.
- Las fechas viajan en UTC (ISO 8601) y se muestran en `America/Santiago` con locale `es-CL`.
- Mientras el backend no publique su OpenAPI, los tipos se escriben a mano en `models/` siguiendo el ERD y la sección 7 de la arquitectura. Cuando exista, se generan con `ng-openapi-gen` en `src/app/api/` (no se edita a mano) y se borran los tipos manuales equivalentes.
- No se inventan campos en el frontend: si la UI necesita algo que la API no entrega, se agrega primero al servicio dueño del dato.

## UI y diseño

- Los tokens del mockup son la base del tema (variables CSS en `src/styles.css`):
  - Fondo `#F4F4F1`, superficie `#FFFFFF`, borde `#DEDED8`, texto `#1A1C1E`, texto secundario `#5C6066`.
  - Menú lateral `#17191C`, acento de acción `#C2410C` (hover `#9A3412`), enlaces `#1D4ED8`.
  - Tipografía: Inter (texto), Space Grotesk (títulos) e IBM Plex Mono (códigos como `INC-1042` o `ACT-0012`).
- Colores semánticos fijos, siempre con texto y nunca solo color:
  - Prioridad: Emergencia `#FDE8E7/#A11A12`, Urgente `#FFF1DF/#8A3B00`, Normal `#ECEEF1/#3E4550`.
  - Estado de incidencia: Abierta `#E7EEFD/#1E40AF`, Asignada `#EEE9FB/#5B21B6`, En curso `#E0F2FE/#075985`, Por aprobar `#FEF3C7/#854D0E`, Cerrada `#E3F4EA/#166534`, Cancelada `#ECEEF1/#4B5563`.
- Accesibilidad WCAG 2.1 AA:
  - Contraste de 4,5:1 o más y objetivos táctiles de 44 px o más.
  - Elementos nativos (`button`, `a`, `label`) y foco visible.
  - Tablas con `th` y `overflow-x` en pantallas angostas.
- Responsivo: escritorio primero; los ajustes de teléfono van en `@media (max-width: 720px)` y no cambian el escritorio. En teléfono el menú lateral se pliega tras el botón «Menú», cada tabla pasa a una tarjeta por fila (`ResponsiveTable` en `shared/ui` pone el nombre de la columna en `data-label`; impórtalo en todo componente con una tabla de datos), los filtros y botones principales ocupan el ancho y el calendario muestra puntos por ejecución. No hay app móvil nativa ni modo offline (fuera de alcance).
- Textos de la UI en español de Chile. Código, nombres de archivos, identificadores y commits en inglés. Las etiquetas visibles se mapean desde los enums de la API (`URGENT` → «Urgente»).

## Pruebas

- Unitarias (Vitest): servicios de `data-access`, guards, interceptores (mapeo de errores, idempotencia, request id) y pipes de etiquetas y fechas.
- Componentes: estados vacío, cargando, error y con datos. Visibilidad de acciones por rol.
- E2E (Playwright, contra MSW): login por rol, crear incidencia, asignar, registrar bitácora, aprobar o rechazar cierre, ver reportes como auditor y reenviar un aviso fallido.
- Casos de permisos del plan de pruebas: un técnico ve las incidencias que reportó aunque no estén asignadas a él, y no ve las de otros (observación del docente sobre CP-07).

## Comandos

Requieren npm 11 (con npm 10 falla la instalación por las dependencias de Vite 8).

- `npm start`: servidor de desarrollo en el puerto 4200. `proxy.conf.json` envía `/api/v1/*` a los servicios locales (puertos 3001 a 3003)
- `npm test`: Vitest
- `npm run format`: Prettier
- `npm run build`: build de producción
