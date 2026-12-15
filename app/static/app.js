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
  syncProjectSelects(projects);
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
  if (currentView === "urls") {
    openUrlForm();
    return;
  }
  showToast("Esta acción se conectará en la siguiente fase.");
});

// --- Fase 3: CRUD real de URLs Base ---
const urlsProjectFilter = document.getElementById("urls-project-filter");
const urlFormPanel = document.getElementById("url-form-panel");
const urlFormTitle = document.getElementById("url-form-title");
const urlIdInput = document.getElementById("url-id-input");
const urlProjectInput = document.getElementById("url-project-input");
const urlNameInput = document.getElementById("url-name-input");
const urlTypeInput = document.getElementById("url-type-input");
const urlBaseInput = document.getElementById("url-base-input");
const urlHeadersInput = document.getElementById("url-headers-input");
const urlCancelBtn = document.getElementById("url-cancel-btn");
const urlsTableBody = document.getElementById("urls-table-body");

let urlsCache = [];
const urlTestStatus = {};

function syncProjectSelects(projects) {
  if (urlsProjectFilter) {
    const prev = urlsProjectFilter.value;
    urlsProjectFilter.innerHTML =
      '<option value="">Todos los proyectos</option>' +
      projects.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
    urlsProjectFilter.value = prev;
  }
  if (urlProjectInput) {
    const prev = urlProjectInput.value;
    urlProjectInput.innerHTML = projects.length
      ? projects.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("")
      : '<option value="">Crea un proyecto primero</option>';
    if (prev && projects.some((p) => String(p.id) === prev)) {
      urlProjectInput.value = prev;
    }
  }
}

function openUrlForm(urlConfig = null) {
  if (!urlFormPanel) return;
  if (projectsCache.length === 0) {
    showToast("Primero crea al menos un Proyecto en la pestaña Proyectos.");
    return;
  }
  if (urlConfig) {
    urlFormTitle.textContent = "Editar Configuración de URL";
    urlIdInput.value = urlConfig.id;
    urlProjectInput.value = String(urlConfig.project_id);
    urlNameInput.value = urlConfig.name;
    urlTypeInput.value = urlConfig.api_type;
    urlBaseInput.value = urlConfig.base_url;
    urlHeadersInput.value = urlConfig.headers_json || "{}";
  } else {
    urlFormTitle.textContent = "Nueva Configuración de URL";
    urlIdInput.value = "";
    urlProjectInput.value = urlsProjectFilter?.value || String(projectsCache[0].id);
    urlNameInput.value = "";
    urlTypeInput.value = "REST";
    urlBaseInput.value = "";
    urlHeadersInput.value = "{}";
  }
  urlFormPanel.classList.remove("hidden");
  urlNameInput.focus();
}

function closeUrlForm() {
  if (!urlFormPanel) return;
  urlFormPanel.classList.add("hidden");
  urlFormPanel.reset();
  urlIdInput.value = "";
}

function renderUrls(urls) {
  if (!urlsTableBody) return;
  if (urls.length === 0) {
    urlsTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="muted" style="text-align:center; padding: 28px;">
          No hay URLs configuradas todavía. Haz clic en <strong>+ Nueva URL</strong> para agregar una.
        </td>
      </tr>
    `;
    return;
  }

  urlsTableBody.innerHTML = urls
    .map((u) => {
      const typePill = u.api_type === "GraphQL" ? "pill-gql" : "pill-rest";
      const testInfo = urlTestStatus[u.id];
      let statusHtml = '<span class="muted">Sin probar</span>';
      if (testInfo) {
        statusHtml = testInfo.ok
          ? `<span class="pill pill-ok">HTTP ${testInfo.status_code} · ${testInfo.latency_ms}ms</span>`
          : `<span class="pill pill-err" title="${escapeHtml(testInfo.message)}">Error</span>`;
      }
      return `
        <tr>
          <td><strong>${escapeHtml(u.name)}</strong></td>
          <td>${escapeHtml(u.project_name)}</td>
          <td><span class="pill ${typePill}">${escapeHtml(u.api_type)}</span></td>
          <td><code>${escapeHtml(u.base_url)}</code></td>
          <td>${statusHtml}</td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-secondary btn-sm test-url-btn" data-id="${u.id}">Probar</button>
              <button type="button" class="btn btn-secondary btn-sm edit-url-btn" data-id="${u.id}">Editar</button>
              <button type="button" class="btn btn-danger-ghost btn-sm delete-url-btn" data-id="${u.id}">Eliminar</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function loadUrls() {
  const projectId = urlsProjectFilter?.value || "";
  const query = projectId ? `?project_id=${encodeURIComponent(projectId)}` : "";
  try {
    const res = await fetch(`/api/internal/urls${query}`);
    if (!res.ok) throw new Error("No se pudieron cargar las URLs");
    urlsCache = await res.json();
    renderUrls(urlsCache);
  } catch (err) {
    showToast(err.message || "Error al cargar URLs");
  }
}

if (urlsProjectFilter) {
  urlsProjectFilter.addEventListener("change", loadUrls);
}

if (urlCancelBtn) {
  urlCancelBtn.addEventListener("click", closeUrlForm);
}

if (urlFormPanel) {
  urlFormPanel.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = urlIdInput.value.trim();
    const payload = {
      project_id: Number(urlProjectInput.value),
      name: urlNameInput.value.trim(),
      api_type: urlTypeInput.value,
      base_url: urlBaseInput.value.trim(),
      headers_json: urlHeadersInput.value.trim() || "{}",
    };
    const isEdit = Boolean(id);
    const endpoint = isEdit ? `/api/internal/urls/${id}` : "/api/internal/urls";
    const method = isEdit ? "PUT" : "POST";

    try {
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail;
        throw new Error(msg || "No se pudo guardar la URL");
      }
      closeUrlForm();
      await loadUrls();
      showToast(isEdit ? "URL actualizada" : "URL creada");
    } catch (err) {
      showToast(err.message);
    }
  });
}

if (urlsTableBody) {
  urlsTableBody.addEventListener("click", async (e) => {
    const testBtn = e.target.closest(".test-url-btn");
    if (testBtn) {
      const id = Number(testBtn.dataset.id);
      testBtn.disabled = true;
      testBtn.textContent = "Probando...";
      try {
        const res = await fetch(`/api/internal/urls/${id}/test`, { method: "POST" });
        const result = await res.json();
        urlTestStatus[id] = result;
        renderUrls(urlsCache);
        showToast(result.message);
      } catch {
        showToast("Error al probar la conexión");
      }
      return;
    }

    const editBtn = e.target.closest(".edit-url-btn");
    if (editBtn) {
      const id = Number(editBtn.dataset.id);
      const urlConfig = urlsCache.find((u) => u.id === id);
      if (urlConfig) openUrlForm(urlConfig);
      return;
    }

    const deleteBtn = e.target.closest(".delete-url-btn");
    if (deleteBtn) {
      const id = Number(deleteBtn.dataset.id);
      const urlConfig = urlsCache.find((u) => u.id === id);
      if (!urlConfig) return;
      if (!confirm(`¿Seguro que deseas eliminar la URL "${urlConfig.name}"?`)) return;
      try {
        const res = await fetch(`/api/internal/urls/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("No se pudo eliminar la URL");
        await loadUrls();
        showToast("URL eliminada");
      } catch (err) {
        showToast(err.message);
      }
    }
  });
}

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
loadProjects().then(loadUrls);
