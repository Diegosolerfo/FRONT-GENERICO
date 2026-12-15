const VIEW_CONFIG = {
  projects: {
    title: "Proyectos",
    subtitle: "Carpetas para organizar tus APIs, microservicios y tablas.",
    actionLabel: "+ Nuevo Proyecto",
  },
  urls: {
    title: "URLs Base",
    subtitle: "Configuraciones de conexión REST y GraphQL por proyecto.",
    actionLabel: "+ Nueva URL",
  },
  tables: {
    title: "Tablas / Features",
    subtitle: "Define endpoints, queries/mutations y campos de cada recurso.",
    actionLabel: "+ Nueva Tabla",
  },
  live: {
    title: "Vista en Vivo",
    subtitle: "Opera el CRUD real y revisa cada petición en el inspector.",
    actionLabel: "Recargar Datos",
  },
};

const navItems = document.querySelectorAll(".nav-item");
const views = document.querySelectorAll(".view");
const viewTitle = document.getElementById("view-title");
const viewSubtitle = document.getElementById("view-subtitle");
const primaryActionBtn = document.getElementById("primary-action-btn");
const toastEl = document.getElementById("toast");

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  setTimeout(() => toastEl.classList.remove("show"), 2500);
}

let currentView = "projects";

function switchView(viewName) {
  const cfg = VIEW_CONFIG[viewName];
  if (!cfg) return;
  currentView = viewName;

  navItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });
  views.forEach((view) => {
    view.classList.toggle("active", view.id === `view-${viewName}`);
  });

  viewTitle.textContent = cfg.title;
  viewSubtitle.textContent = cfg.subtitle;
  primaryActionBtn.textContent = cfg.actionLabel;
}

navItems.forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

// --- Fase 2: CRUD real de Proyectos ---
const projectFormPanel = document.getElementById("project-form-panel");
const projectFormTitle = document.getElementById("project-form-title");
const projectIdInput = document.getElementById("project-id-input");
const projectNameInput = document.getElementById("project-name-input");
const projectDescInput = document.getElementById("project-desc-input");
const projectCancelBtn = document.getElementById("project-cancel-btn");
const projectsGrid = document.getElementById("projects-grid");

let projectsCache = [];

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function openProjectForm(project = null) {
  if (!projectFormPanel) return;
  if (project) {
    projectFormTitle.textContent = "Editar Proyecto";
    projectIdInput.value = project.id;
    projectNameInput.value = project.name;
    projectDescInput.value = project.description || "";
  } else {
    projectFormTitle.textContent = "Nuevo Proyecto";
    projectIdInput.value = "";
    projectNameInput.value = "";
    projectDescInput.value = "";
  }
  projectFormPanel.classList.remove("hidden");
  projectNameInput.focus();
}

function closeProjectForm() {
  if (!projectFormPanel) return;
  projectFormPanel.classList.add("hidden");
  projectFormPanel.reset();
  projectIdInput.value = "";
}

function renderProjects(projects) {
  if (!projectsGrid) return;
  if (projects.length === 0) {
    projectsGrid.innerHTML = `
      <div class="panel empty-panel" style="grid-column: 1 / -1;">
        <div class="empty-icon">📁</div>
        <h3>Aún no hay proyectos</h3>
        <p>Haz clic en <strong>+ Nuevo Proyecto</strong> para crear tu primera carpeta.</p>
      </div>
    `;
    return;
  }

  projectsGrid.innerHTML = projects
    .map(
      (p) => `
      <article class="card">
        <div class="card-header">
          <span class="card-icon">📁</span>
          <span class="tag">#${p.id}</span>
        </div>
        <h3>${escapeHtml(p.name)}</h3>
        <p>${p.description ? escapeHtml(p.description) : '<span class="muted">Sin descripción</span>'}</p>
        <div class="card-meta">Creado: ${escapeHtml(p.created_at)}</div>
        <div class="card-actions">
          <button type="button" class="btn btn-secondary btn-sm edit-project-btn" data-id="${p.id}">Editar</button>
          <button type="button" class="btn btn-danger-ghost btn-sm delete-project-btn" data-id="${p.id}">Eliminar</button>
        </div>
      </article>
    `
    )
    .join("");
}

async function loadProjects() {
  try {
    const res = await fetch("/api/internal/projects");
    if (!res.ok) throw new Error("No se pudieron cargar los proyectos");
    projectsCache = await res.json();
    renderProjects(projectsCache);
  } catch (err) {
    showToast(err.message || "Error al cargar proyectos");
  }
}

if (projectFormPanel) {
  projectFormPanel.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = projectIdInput.value.trim();
    const payload = {
      name: projectNameInput.value.trim(),
      description: projectDescInput.value.trim(),
    };
    const isEdit = Boolean(id);
    const url = isEdit ? `/api/internal/projects/${id}` : "/api/internal/projects";
    const method = isEdit ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "No se pudo guardar el proyecto");
      }
      closeProjectForm();
      await loadProjects();
      showToast(isEdit ? "Proyecto actualizado" : "Proyecto creado");
    } catch (err) {
      showToast(err.message);
    }
  });
}

if (projectCancelBtn) {
  projectCancelBtn.addEventListener("click", closeProjectForm);
}

if (projectsGrid) {
  projectsGrid.addEventListener("click", async (e) => {
    const editBtn = e.target.closest(".edit-project-btn");
    if (editBtn) {
      const id = Number(editBtn.dataset.id);
      const project = projectsCache.find((p) => p.id === id);
      if (project) openProjectForm(project);
      return;
    }

    const deleteBtn = e.target.closest(".delete-project-btn");
    if (deleteBtn) {
      const id = Number(deleteBtn.dataset.id);
      const project = projectsCache.find((p) => p.id === id);
      if (!project) return;
      if (!confirm(`¿Seguro que deseas eliminar el proyecto "${project.name}"?`)) return;

      try {
        const res = await fetch(`/api/internal/projects/${id}`, { method: "DELETE" });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || "No se pudo eliminar el proyecto");
        }
        await loadProjects();
        showToast("Proyecto eliminado");
      } catch (err) {
        showToast(err.message);
      }
    }
  });
}

primaryActionBtn.addEventListener("click", () => {
  if (currentView === "projects") {
    openProjectForm();
    return;
  }
  showToast("Esta acción se conectará en la siguiente fase.");
});

const addFieldBtn = document.getElementById("add-field-btn");
const detectFieldsBtn = document.getElementById("detect-fields-btn");
const fieldsBuilderBody = document.getElementById("fields-builder-body");

function createFieldRow() {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input type="text" class="cell-input" placeholder="ej. email" /></td>
    <td><input type="text" class="cell-input" placeholder="ej. Correo" /></td>
    <td>
      <select class="cell-input">
        <option>Texto</option>
        <option>Número</option>
        <option>Booleano</option>
        <option>Fecha</option>
        <option>Lista / Select</option>
        <option>JSON</option>
      </select>
    </td>
    <td><input type="checkbox" /></td>
    <td><input type="checkbox" /></td>
    <td><input type="checkbox" checked /></td>
    <td><input type="checkbox" checked /></td>
    <td><button type="button" class="btn-icon remove-field-btn" title="Quitar campo">✕</button></td>
  `;
  return tr;
}

if (addFieldBtn && fieldsBuilderBody) {
  addFieldBtn.addEventListener("click", () => {
    fieldsBuilderBody.appendChild(createFieldRow());
  });

  fieldsBuilderBody.addEventListener("click", (e) => {
    const removeBtn = e.target.closest(".remove-field-btn");
    if (!removeBtn) return;
    removeBtn.closest("tr")?.remove();
  });
}

if (detectFieldsBtn) {
  detectFieldsBtn.addEventListener("click", () => {
    showToast("Al conectar la URL real podrás detectar y seleccionar campos desde la respuesta.");
  });
}

// Vista en Vivo: seleccionador múltiple de campos con orden (ej. 1, 3, 4, 2)
const DEMO_FIELDS = [
  { key: "id", label: "1. ID" },
  { key: "nombre", label: "2. Nombre" },
  { key: "precio", label: "3. Precio" },
  { key: "categoria", label: "4. Categoría" },
  { key: "stock", label: "5. Stock" },
  { key: "sku", label: "6. SKU" },
  { key: "marca", label: "7. Marca" },
  { key: "activo", label: "8. Activo" },
  { key: "creado", label: "9. Creado" },
  { key: "descripcion", label: "10. Descripción" },
];

const DEMO_ROWS = [
  {
    id: 101,
    nombre: "Teclado Mecánico",
    precio: "$85",
    categoria: "Periféricos",
    stock: 14,
    sku: "TEC-101",
    marca: "KeyPro",
    activo: "Sí",
    creado: "2026-12-01",
    descripcion: "Switch rojo compacto",
  },
  {
    id: 102,
    nombre: "Monitor 27\"",
    precio: "$290",
    categoria: "Pantallas",
    stock: 6,
    sku: "MON-270",
    marca: "VisionX",
    activo: "Sí",
    creado: "2026-12-05",
    descripcion: "Panel IPS 144Hz",
  },
];

let selectedLiveFields = ["id", "precio", "categoria", "nombre"]; // ejemplo 1, 3, 4, 2

function renderLiveFieldPreview() {
  const chipsEl = document.getElementById("live-field-chips");
  const summaryEl = document.getElementById("live-selected-summary");
  const theadEl = document.getElementById("live-preview-thead");
  const tbodyEl = document.getElementById("live-preview-tbody");
  const queryEl = document.getElementById("live-query-preview");
  if (!chipsEl || !theadEl || !tbodyEl || !queryEl) return;

  chipsEl.innerHTML = DEMO_FIELDS.map((f) => {
    const orderIdx = selectedLiveFields.indexOf(f.key);
    const isSelected = orderIdx !== -1;
    return `
      <button type="button" class="field-chip ${isSelected ? "selected" : ""}" data-field="${f.key}">
        ${isSelected ? `<span class="chip-order">${orderIdx + 1}</span>` : ""}
        <span>${f.label}</span>
      </button>
    `;
  }).join("");

  if (selectedLiveFields.length === 0) {
    summaryEl.textContent = "Ningún campo seleccionado. Haz clic en los campos que quieras ver.";
    theadEl.innerHTML = "";
    tbodyEl.innerHTML = `<tr><td class="muted">Selecciona al menos un campo para mostrar la tabla.</td></tr>`;
    queryEl.textContent = "# Selecciona al menos un campo";
    return;
  }

  summaryEl.textContent = `Orden activo (${selectedLiveFields.length}/${DEMO_FIELDS.length}): ${selectedLiveFields.join(" → ")}`;

  theadEl.innerHTML = `<tr>${selectedLiveFields
    .map((key) => {
      const f = DEMO_FIELDS.find((item) => item.key === key);
      return `<th>${f ? f.label : key}</th>`;
    })
    .join("")}</tr>`;

  tbodyEl.innerHTML = DEMO_ROWS.map(
    (row) =>
      `<tr>${selectedLiveFields.map((key) => `<td>${row[key] ?? ""}</td>`).join("")}</tr>`
  ).join("");

  queryEl.textContent = `query {\n  products {\n    ${selectedLiveFields.join("\n    ")}\n  }\n}`;
}

const liveChipsContainer = document.getElementById("live-field-chips");
if (liveChipsContainer) {
  liveChipsContainer.addEventListener("click", (e) => {
    const chip = e.target.closest(".field-chip");
    if (!chip) return;
    const key = chip.dataset.field;
    const idx = selectedLiveFields.indexOf(key);
    if (idx === -1) {
      selectedLiveFields.push(key);
    } else {
      selectedLiveFields.splice(idx, 1);
    }
    renderLiveFieldPreview();
  });
}

const resetLiveFieldsBtn = document.getElementById("reset-live-fields-btn");
if (resetLiveFieldsBtn) {
  resetLiveFieldsBtn.addEventListener("click", () => {
    selectedLiveFields = ["id", "precio", "categoria", "nombre"];
    renderLiveFieldPreview();
  });
}

renderLiveFieldPreview();

async function checkServerHealth() {
  const pill = document.getElementById("server-status");
  const text = document.getElementById("server-status-text");
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    pill.classList.add("online");
    text.textContent = `Servidor activo (Fase ${data.phase})`;
  } catch {
    text.textContent = "Sin conexión al servidor";
  }
}

checkServerHealth();
loadProjects();
