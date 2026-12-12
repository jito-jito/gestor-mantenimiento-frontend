# Gestor de Mantenimiento — Frontend

SPA Angular 22 de la plataforma de gestión de mantenimiento de maquinaria industrial (TSY2201, Grupo 17).

## Uso

```bash
npm install
npm start          # http://localhost:4200 · /api/v1/* va a los servicios locales (3001 a 3003)
npm test           # Vitest
npm run build      # build de producción en dist/
```

`Dockerfile` construye la SPA y la sirve con Nginx 1.30. En el contenedor, `/api/v1/*` se reenvía a los servicios según `ASSET_SERVICE_URL`, `MAINTENANCE_SERVICE_URL` y `NOTIFICATION_SERVICE_URL`.

## Estado

- Ingreso de demostración por rol (ADMIN, TECHNICIAN, AUDITOR) y menú lateral según rol.
- Activos (RF-01): listar, buscar, crear y dar de baja con motivo, contra `asset-service`.
- Resto de pantallas del mapa de navegación: con ruta y permisos, contenido pendiente.

## Requisitos

Node.js 24 o superior con **npm 11** (con npm 10 la instalación falla por las dependencias de Vite 8).

Entorno completo, documentos y decisiones del proyecto: repo `plataforma`. Reglas de código para agentes: `CLAUDE.md`.
