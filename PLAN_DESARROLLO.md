# Plan de Desarrollo por Fases (Paso a Paso)

Este plan divide la construcción del **Front Genérico** en **6 fases incrementales**.  
La regla de trabajo es: **terminamos una fase, la corres y la revisas en tu navegador, y cuando des el visto bueno pasamos a la siguiente.**

---

## Fase 1: Base del Proyecto e Interfaz Inicial (Maqueta Funcional) ✅ Completada
**Objetivo:** Tener el proyecto en Python corriendo y poder abrir la interfaz visual en el navegador, aunque todavía use datos de prueba o esté vacía.

- **Tareas:**
  - Crear la estructura de carpetas del proyecto en Python (backend con FastAPI + SQLite, y frontend HTML/CSS/JS servido directamente desde Python).
  - Configurar `requirements.txt` y el punto de entrada para arrancar el servidor con un solo comando.
  - Diseñar la interfaz base:
    - Menú lateral / navegación entre: **Proyectos**, **URLs Base**, **Tablas / Features** y **Vista en Vivo**.
    - Layout limpio, ordenado y listo para conectar cada módulo.
- **Cómo se valida:** Ejecutas el proyecto, abres `http://localhost:8000` (o el puerto elegido) y revisas que el diseño y la navegación te gusten.

---

## Fase 2: Catálogo de Proyectos (Carpetas) ✅ Completada
**Objetivo:** Que la primera sección (Proyectos) funcione al 100% guardando en SQLite.

- **Tareas:**
  - Crear la base de datos SQLite e inicializar la tabla `projects` (`id`, `name`, `description`, `created_at`, `updated_at`).
  - Crear los endpoints internos en Python (`GET`, `POST`, `PUT`, `DELETE` para proyectos).
  - Conectar la pantalla de **Proyectos** para listar, crear, editar y eliminar carpetas reales.
- **Cómo se valida:** Creas, editas y borras proyectos desde la web y compruebas que al recargar la página siguen guardados.

---

## Fase 3: Configuración de URLs Base (REST y GraphQL) ✅ Completada
**Objetivo:** Poder registrar las URLs generales de cada proyecto/microservicio y probar si responden.

- **Tareas:**
  - Crear la tabla `api_configs` en SQLite relacionada con `projects` (`project_id`, `name`, `base_url`, `api_type`, `headers_json`).
  - Crear los endpoints internos para gestionar URLs + un endpoint de **"Probar conexión"**.
  - Conectar la pantalla de **Configuración de URLs** (selector de proyecto, formulario de URL base, tipo REST o GraphQL, headers opcionales).
- **Cómo se valida:** Registras una URL dentro de un proyecto, la editas y pruebas el botón de verificar conexión.

---

## Fase 4: Constructor de Tablas / Features y Campos ✅ Completada
**Objetivo:** Definir cada tabla específica de un proyecto usando una URL configurada, sus endpoints/queries y sus columnas.

- **Tareas:**
  - Crear las tablas `tables` y `table_fields` en SQLite.
  - Soportar configuración para:
    - **REST:** ruta específica (ej. `/users`), métodos por acción, campo ID y ruta de los datos en el JSON.
    - **GraphQL:** query de listado y mutations de crear, editar y eliminar.
  - Permitir agregar dinámicamente (`+ Agregar campo`), editar, ordenar y eliminar **campos** de cada tabla (nombre en JSON, etiqueta visible, tipo de dato, si es ID, si es obligatorio, si se muestra en la tabla/formulario), además de poder detectarlos desde la API.
- **Cómo se valida:** Creas una tabla completa desde la interfaz (o con ayuda del agente) y verificas que toda su estructura quede guardada.

---

## Fase 5: Front Genérico en Vivo (CRUD Real + Inspector) ✅ Completada
**Objetivo:** Usar las tablas configuradas para consultar, crear, editar y eliminar datos reales contra las APIs externas.

- **Tareas:**
  - Crear el ejecutor/proxy en el backend Python para enviar peticiones REST y GraphQL usando la URL base y headers configurados (evitando problemas de CORS en el navegador).
  - Construir la vista dinámica:
    - **Selector múltiple de campos con orden** (elegir qué columnas consultar/ver y en qué orden; en GraphQL genera la query solo con esos campos).
    - Tabla de resultados autogenerada según los campos seleccionados, con búsqueda por campo y botón de recargar.
    - Formulario dinámico para **Crear** y **Editar** registros según el tipo de cada campo.
    - Acción de **Eliminar** con confirmación.
    - **Inspector de peticiones**: panel para ver qué se envió y qué respondió exactamente la API (útil para probar y depurar).
- **Cómo se valida:** Pruebas un CRUD completo en vivo contra una API real o un servicio local de prueba.

---

## Fase 6: Validaciones Extras, Pulido y Modo Agente
**Objetivo:** Blindar el sistema contra errores comunes y dejar listo el flujo asistido por el agente.

- **Tareas:**
  - Validaciones de formularios dinámicos (campos requeridos, tipos numéricos, formato JSON/fecha, etc.).
  - Mensajes claros cuando una API externa falla, tarda demasiado (timeout) o devuelve errores.
  - Avisos de integridad antes de borrar proyectos o URLs que tengan tablas asociadas.
  - Verificar que todos los endpoints internos (y/o un comando CLI en Python) cumplan lo definido en [GUIA_AGENTE.md](./GUIA_AGENTE.md) para que el agente pueda registrar o actualizar tablas igual que tú.
- **Cómo se valida:** Pruebas casos de error (URL caída, campos vacíos) y le pides al agente que registre o actualice una tabla para comprobar que aparece lista en la página.

---

## Fase 7 (Pendiente para mañana): Catálogos Relacionados para Insert / Update
**Objetivo:** Que los campos que dependen de otro catálogo (ej. `Dependencia`, `Empleo`, `GIT`) consulten automáticamente su catálogo real para llenar selectores en los formularios de creación y edición.

- **Tareas:**
  - Permitir asociar un campo de una tabla con otra **Tabla / Catálogo** configurada (indicando qué campo usar como valor/ID y qué campo mostrar como etiqueta legible).
  - Al abrir **+ Nuevo Registro** o **Editar**, consultar automáticamente el catálogo correspondiente y renderizar un selector (`<select>` / buscador) con las opciones reales.
  - Enviar el formato correcto (ID o objeto esperado por REST/GraphQL) al ejecutar el `insert` o `update`.
- **Cómo se valida:** Al crear o editar un registro (por ejemplo en `idp`), seleccionas la dependencia o empleo desde una lista cargada en vivo y el registro se guarda correctamente.
