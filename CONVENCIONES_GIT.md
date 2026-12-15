# Convenciones de Git y Commits Atómicos

## Regla Principal

Cada commit debe representar **un único cambio lógico, pequeño y fácil de entender**.  
Evita mezclar muchas cosas o demasiados archivos en un mismo commit.

---

## Principios de un Commit Atómico

1. **Un propósito por commit**:
   - Si creas la configuración inicial del proyecto, ese es un commit.
   - Si creas la estructura del backend, ese es otro commit.
   - Si creas los estilos o la vista HTML, ese es otro commit.
2. **Pocos archivos por commit**:
   - Procura mantener cada commit entre **1 y 4 archivos** relacionados entre sí.
   - Si un cambio toca muchas capas (ej. base de datos + backend + frontend), sepáralo en commits pequeños en ese orden.
3. **Estado funcional**:
   - No dejes código roto a propósito en un commit; cada commit debe dejar el repositorio limpio y coherente.
4. **Sin push automático**:
   - Los commits se hacen en local; solo se hace `git push` cuando el usuario lo pida explícitamente.

---

## Formato de Mensajes

Usa prefijos cortos y claros en español:

- `docs:` cambios en documentación (`.md`)
- `chore:` configuración, dependencias, `.gitignore`, estructura base
- `feat:` nueva funcionalidad o vista
- `fix:` corrección de un error
- `refactor:` mejora interna sin cambiar comportamiento
- `style:` ajustes visuales / CSS sin cambiar lógica

### Ejemplos buenos
- `chore: agregar .gitignore y dependencias iniciales`
- `feat: crear servidor base con FastAPI`
- `feat: agregar maqueta HTML de navegacion principal`
- `style: definir estilos base del sidebar y tarjetas`
