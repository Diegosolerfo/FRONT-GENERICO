# Guía de Operación para el Agente (Registros y Actualizaciones Asistidas)

## 1. Objetivo

Este documento define cómo un **agente de IA** puede realizar **consultas, registros, actualizaciones y eliminaciones** en el programa **exactamente igual que si el usuario lo hiciera desde la página web**.

La idea es que tú puedas usar la interfaz visual normalmente, pero también puedas pedirle al agente cosas como:
- *"Crea un proyecto nuevo llamado X y agrégale esta URL base."*
- *"Se agregó una tabla nueva en mi API, regístrala en el programa con estos campos."*
- *"Actualiza la tabla de Productos porque ahora tiene un campo nuevo."*
- *"Prueba consultar o registrar un dato en la tabla X."*

---

## 2. Principio Principal: Misma Puerta de Entrada (UI y Agente)

Dado que el proyecto se construirá en **Python** (con **SQLite** como base de datos local):

- El programa tendrá un **backend en Python** (por ejemplo con FastAPI o Flask) que concentra toda la lógica y validaciones.
- **La página web** consume los endpoints locales de ese backend para guardar y leer todo.
- **El agente** usará **esa misma API local** (o un módulo/CLI interno que llame exactamente a los mismos servicios de Python), en lugar de modificar la base de datos SQLite a mano sin pasar por las validaciones.

**Ventaja:** Todo lo que el agente registre o actualice queda 100% compatible con la página web, con los mismos IDs, relaciones y reglas.

---

## 3. Qué Puede Hacer el Agente por Ti

### A. Gestión de la Configuración Interna (Lo que se guarda en SQLite)
1. **Proyectos (Carpetas)**
   - Crear un proyecto nuevo (`nombre`, `descripción`).
   - Renombrar o actualizar su descripción.
   - Listar proyectos existentes para saber dónde ubicar algo nuevo.
2. **Configuración de URLs**
   - Registrar una URL base asociada a un proyecto (`nombre`, `url_base`, `tipo: REST | GraphQL`, `headers`).
   - Actualizar URLs o headers si cambia el servidor o el token.
3. **Tablas / Features (La parte más común de actualizar)**
   - **Agregar una tabla nueva**: crearla bajo un proyecto y una URL existente, configurando sus rutas REST (GET, POST, PUT/PATCH, DELETE) o sus Queries/Mutations GraphQL.
   - **Definir o actualizar sus campos**: agregar, quitar o modificar columnas/campos (tipo de dato, si es obligatorio, si es ID, si se ve en tabla o formulario).

### B. Operación y Pruebas en Vivo (Opcional, si se lo pides)
- Ejecutar consultas (`GET` / `Query`) sobre una tabla configurada para verificar que responde bien.
- Hacer registros de prueba (`POST` / `Mutation`), actualizaciones o eliminaciones usando la configuración ya guardada en el programa.

---

## 4. Cómo Debe Actuar el Agente Cuando Pidas un Cambio

Cuando le pidas al agente *"agrega esta tabla nueva"* o *"actualiza esto"*, el agente debe seguir este orden:

1. **Consultar el estado actual**:
   - Revisar qué proyectos y URLs ya existen en el programa para no duplicar nada.
2. **Identificar qué falta o qué cambió**:
   - Si compartes una URL, un JSON de respuesta, un endpoint o un esquema GraphQL, el agente deduce los campos y sus tipos (`texto`, `número`, `booleano`, `fecha`, etc.).
   - Si falta un dato clave (por ejemplo, a qué proyecto pertenece o cuál es la ruta exacta), el agente te pregunta antes de asumir.
3. **Ejecutar el registro/actualización por la vía oficial**:
   - Llamar al endpoint local del backend Python (si el servidor está corriendo) o usar el comando/servicio Python del proyecto.
4. **Confirmar y verificar**:
   - Consultar el registro recién creado/actualizado y mostrarte el resumen de cómo quedó (para que al recargar la página ya lo veas listo para usar).

---

## 5. Reglas de Seguridad e Integridad

- **No borrar sin avisar**: Si una acción implica eliminar un proyecto, una URL o una tabla que ya tiene configuraciones asociadas, el agente debe pedir confirmación primero.
- **No inventar credenciales ni endpoints**: Si una API requiere un token o tiene una ruta específica que no se ha indicado, el agente debe pedirla.
- **Sincronía**: Si en el futuro cambia la estructura de las tablas internas del programa (por ejemplo, se agrega una nueva propiedad a las URLs o a los campos), este documento y [ESPECIFICACIONES.md](./ESPECIFICACIONES.md) deben mantenerse actualizados.

---

## 6. Siguiente Paso Técnico (Para cuando empecemos a programar)

Al crear el backend en Python, dejaremos definidos:
1. Los endpoints locales del propio sistema (ej. `/internal/projects`, `/internal/urls`, `/internal/tables`) que usará tanto el frontend como el agente.
2. Opcionalmente, un script corto de CLI en Python (ej. `python manage.py ...`) que use las mismas funciones, para que el agente pueda operar incluso si el servidor web está apagado.
