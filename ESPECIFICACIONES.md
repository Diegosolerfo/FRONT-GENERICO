# Especificaciones: Front Genérico (Gestor y Probador CRUD para REST y GraphQL)

## 1. Idea General

Un **frontend genérico todo-en-uno** que permite **configurar, probar y operar** cualquier API (REST o GraphQL), microservicio o proyecto desde un mismo lugar, sin tener que programar pantallas nuevas cada vez.

El programa cumple dos funciones dentro de la misma aplicación:
1. **Administrar la configuración** (guardada localmente, por ejemplo en **SQLite**): proyectos, URLs base, tablas/features, campos y operaciones.
2. **Usar y probar en vivo**: seleccionar cualquier tabla/feature configurada y ejecutar directamente **Consultas (Listar/Buscar), Registros (Crear), Actualizaciones (Editar) y Eliminaciones (Borrar)** contra la API real.

---

## 2. Estructura y Jerarquía (Cómo se organiza)

Todo se organiza en 3 niveles principales, de lo más general a lo más específico:

```text
📁 Proyecto (Carpeta)
 └── 🌐 Configuración de URL (API Base: REST o GraphQL)
      └── 📋 Tabla / Feature (Recurso específico: ej. Usuarios, Productos)
           ├── ⚙️ Operaciones (Endpoints REST o Queries/Mutations GraphQL)
           └── 🧩 Campos (Columnas de la tabla y campos del formulario)
```

### Nivel 1: Proyectos (Carpetas)
Es el catálogo más básico para mantener el orden. Funciona como una carpeta contenedora.
- **Campos**:
  - `Nombre` (ej. "E-commerce", "Microservicio Pagos")
  - `Descripción` (para qué sirve el proyecto)
- **CRUD propio**: Crear, ver, editar y eliminar proyectos.

### Nivel 2: Configuración de URLs (Conexiones)
Pertenece a un Proyecto. Aquí se define la dirección general del servidor o microservicio.
- **Campos**:
  - `Proyecto` al que pertenece
  - `Nombre` de la conexión (ej. "Backend Local", "API Producción")
  - `URL Base` (ej. `http://localhost:3000/api` o `https://miapi.com/graphql`)
  - `Tipo de API`: **REST** o **GraphQL**
  - `Headers / Autenticación` (opcional): ej. `Authorization: Bearer ...`, `x-api-key`, etc.
- **CRUD propio**: Crear, editar, duplicar, probar conexión y eliminar URLs.

### Nivel 3: Tablas / Features (Módulos específicos)
Pertenece a un Proyecto y se conecta a una **Configuración de URL** existente (hereda la URL base y los headers). Aquí se define cada entidad o pantalla que se quiere gestionar.
- **Datos generales**:
  - `Nombre` (ej. "Productos", "Clientes", "Órdenes")
  - `Descripción` (opcional)
  - `Configuración de URL` asociada
- **Definición de Operaciones** (según sea REST o GraphQL):
  - **Si es REST**:
    - Ruta específica (ej. `/products`) que se suma a la URL base.
    - Qué método HTTP usar para cada acción:
      - Listar (`GET /products`)
      - Obtener detalle (`GET /products/:id`) *(opcional)*
      - Crear (`POST /products`)
      - Actualizar (`PUT` o `PATCH /products/:id`)
      - Eliminar (`DELETE /products/:id`)
    - Ruta del campo ID en la respuesta (ej. `id` o `_id`) y dónde viene la lista si viene envuelta (ej. `data` o raíz).
  - **Si es GraphQL**:
    - Se usa el endpoint de la URL base.
    - Se configura la **Query** para listar/buscar.
    - Se configuran las **Mutations** para crear, actualizar y eliminar.
    - Nombre de las variables y ruta de los datos en la respuesta (`data.products`, etc.).
- **Definición de Campos (Esquema de la Tabla y Formulario)**:
  Cada tabla define qué campos maneja (agregando tantos campos como necesite con **+ Agregar campo** o detectándolos desde la API) para que el programa dibuje automáticamente la tabla y el formulario:
  - `Nombre del campo` (clave en el JSON, ej. `price`, `email`)
  - `Etiqueta visible` (ej. "Precio", "Correo electrónico")
  - `Tipo de dato`: texto, número, booleano (switch/checkbox), fecha, lista/select, **catálogo (relación con otra tabla)**, JSON.
  - **Catálogos para Insert/Update**: si un campo depende de otro catálogo (ej. `Dependencia`, `Empleo`, `GIT`), se puede vincular a otra tabla/consulta configurada para que el formulario consulte automáticamente las opciones reales y muestre un selector legible al crear o editar.
  - `Opciones de visualización y formulario`:
    - ¿Es el identificador único (ID)?
    - ¿Se muestra como columna en la tabla?
    - ¿Se pide al crear? / ¿Se puede editar?
    - ¿Es obligatorio?

---

## 3. Pantallas / Módulos del Programa

### A. Panel de Administración (Configuración)
1. **Catálogo de Proyectos**: Lista de carpetas para crear, editar o borrar proyectos.
2. **Gestor de URLs**: Lista de URLs base por proyecto, con botón para probar si responde.
3. **Constructor de Tablas / Features**:
   - Elegir Proyecto y URL base.
   - Definir las rutas REST o Queries/Mutations de GraphQL.
   - Agregar/ordenar los campos de la tabla.

### B. Área de Trabajo y Pruebas en Vivo (El Front Genérico)
Al entrar a un **Proyecto** y elegir una **Tabla / Feature**, el programa genera automáticamente la interfaz funcional:
- **Consulta (Tabla)**:
  - **Selector múltiple de campos con orden**: permite elegir exactamente qué campos ver y en qué orden (por ejemplo, de 10 campos mostrar solo `1, 3, 4, 2` e ignorar el resto). En **GraphQL**, la query generada solicita únicamente esos campos seleccionados.
  - Muestra los registros obtenidos en tiempo real desde la API configurada.
  - Búsqueda / filtros por campo y botón de **Recargar**.
- **Registro (Crear)**:
  - Botón "Nuevo" que abre un formulario generado dinámicamente con los campos configurados.
  - Envía la petición de creación (POST o Mutation) a la API real.
- **Actualización (Editar)**:
  - Botón "Editar" en cada fila que precarga el formulario con los datos actuales.
  - Envía la petición de actualización (PUT/PATCH o Mutation).
- **Eliminación (Borrar)**:
  - Botón "Eliminar" con confirmación previa.
  - Envía la petición de borrado (DELETE o Mutation).
- **Inspector de Pruebas (Consola / Debug)**:
  - Un panel opcional (tipo Postman integrado) donde se pueda ver exactamente qué petición se envió (URL, headers, body/query) y qué respondió el servidor (código HTTP, tiempo de respuesta, JSON de respuesta) para facilitar las pruebas.

---

## 4. Almacenamiento Interno

- Toda la configuración (Proyectos, URLs, Tablas, Campos y Operaciones) se guarda en una base de datos local dentro del mismo programa (por ejemplo **SQLite**).
- Esto permite que:
  - No dependas de un servidor externo para guardar tus configuraciones.
  - Al abrir el programa, todo siga guardado y listo para usarse o probarse.
  - Se pueda exportar/importar la configuración en el futuro si se necesita.

---

## 5. Ejemplo de Flujo de Uso

1. **Creas un Proyecto**: `"Mi Tienda"` — *"Microservicios de ventas"*.
2. **Creas una URL**: `"API Productos Local"` → `http://localhost:4000/api` (Tipo: **REST**).
3. **Creas una Tabla / Feature**: `"Productos"`, conectada a `"API Productos Local"`, ruta `/products`, con campos `id`, `nombre` (texto), `precio` (número), `activo` (booleano).
4. **Entras a usar `"Productos"`**:
   - Ves la tabla cargada con lo que devuelve `GET http://localhost:4000/api/products`.
   - Creas un producto nuevo desde el formulario → hace `POST` real.
   - Editas el precio → hace `PATCH/PUT` real.
   - Lo borras → hace `DELETE` real.
   - Ves en el inspector si algo falló o qué devolvió la API.

---

## 6. Decisiones Técnicas por Definir (Siguiente Paso)

Para pasar a construirlo, solo falta definir:
1. **Stack tecnológico**: ¿Prefieres una app web local todo-en-uno (ej. Next.js / React + Node/Express o Python + SQLite) o alguna tecnología específica?
2. **Autenticación de las APIs a probar**: ¿Por ahora basta con Headers personalizados (Bearer Token / API Key), o necesitas algún flujo especial (como login previo para obtener token)?
3. **Importación rápida**: ¿Te gustaría poder importar/pegar un JSON de ejemplo o un Swagger/OpenAPI en el futuro para no llenar los campos uno por uno?
