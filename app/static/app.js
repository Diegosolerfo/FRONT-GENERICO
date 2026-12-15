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

  if (viewName === "live" && getActiveLiveTable()) {
    executeLiveList();
  }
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
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
  if (currentView === "tables") {
    openTableForm();
    return;
  }
  if (currentView === "live") {
    executeLiveList();
  }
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
  const selects = [urlsProjectFilter, document.getElementById("tables-project-filter")];
  selects.forEach((sel) => {
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML =
      '<option value="">Todos los proyectos</option>' +
      projects.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
    sel.value = prev;
  });

  const formSelects = [
    urlProjectInput,
    document.getElementById("table-project-input"),
    document.getElementById("live-project-select"),
  ];
  formSelects.forEach((sel) => {
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = projects.length
      ? projects.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("")
      : '<option value="">Crea un proyecto primero</option>';
    if (prev && projects.some((p) => String(p.id) === prev)) {
      sel.value = prev;
    }
  });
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
    syncTableUrlOptions();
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

// --- Fase 4: CRUD real de Tablas / Features ---
const tablesProjectFilter = document.getElementById("tables-project-filter");
const tableFormPanel = document.getElementById("table-form-panel");
const tableFormTitle = document.getElementById("table-form-title");
const tableIdInput = document.getElementById("table-id-input");
const tableProjectInput = document.getElementById("table-project-input");
const tableUrlInput = document.getElementById("table-url-input");
const tableNameInput = document.getElementById("table-name-input");
const tableDescInput = document.getElementById("table-desc-input");
const tableIdFieldInput = document.getElementById("table-id-field-input");
const tableDataPathInput = document.getElementById("table-data-path-input");
const tableRestFields = document.getElementById("table-rest-fields");
const tableGqlFields = document.getElementById("table-gql-fields");
const tableRestPathInput = document.getElementById("table-rest-path-input");
const tableGqlListInput = document.getElementById("table-gql-list-input");
const tableGqlCreateInput = document.getElementById("table-gql-create-input");
const tableGqlUpdateInput = document.getElementById("table-gql-update-input");
const tableGqlDeleteInput = document.getElementById("table-gql-delete-input");
const tableCancelBtn = document.getElementById("table-cancel-btn");
const tablesListBody = document.getElementById("tables-list-body");

let tablesCache = [];

function createFieldRow(field = {}) {
  const tr = document.createElement("tr");
  const dt = field.data_type || "text";
  tr.innerHTML = `
    <td><input type="text" class="cell-input field-key-input" value="${escapeHtml(field.field_key || "")}" placeholder="ej. email" required /></td>
    <td><input type="text" class="cell-input field-label-input" value="${escapeHtml(field.label || "")}" placeholder="ej. Correo" required /></td>
    <td>
      <select class="cell-input field-type-input">
        <option value="text" ${dt === "text" ? "selected" : ""}>Texto</option>
        <option value="number" ${dt === "number" ? "selected" : ""}>Número</option>
        <option value="boolean" ${dt === "boolean" ? "selected" : ""}>Booleano</option>
        <option value="date" ${dt === "date" ? "selected" : ""}>Fecha</option>
        <option value="select" ${dt === "select" ? "selected" : ""}>Lista / Select</option>
        <option value="json" ${dt === "json" ? "selected" : ""}>JSON</option>
      </select>
    </td>
    <td><input type="checkbox" class="field-is-id" ${field.is_id ? "checked" : ""} /></td>
    <td><input type="checkbox" class="field-is-req" ${field.is_required ? "checked" : ""} /></td>
    <td><input type="checkbox" class="field-show-table" ${field.show_in_table !== false ? "checked" : ""} /></td>
    <td><input type="checkbox" class="field-is-edit" ${field.is_editable !== false ? "checked" : ""} /></td>
    <td><button type="button" class="btn-icon remove-field-btn" title="Quitar campo">✕</button></td>
  `;
  return tr;
}

function collectFieldRows() {
  if (!fieldsBuilderBody) return [];
  return Array.from(fieldsBuilderBody.querySelectorAll("tr")).map((tr, idx) => ({
    field_key: tr.querySelector(".field-key-input").value.trim(),
    label: tr.querySelector(".field-label-input").value.trim(),
    data_type: tr.querySelector(".field-type-input").value,
    is_id: tr.querySelector(".field-is-id").checked,
    is_required: tr.querySelector(".field-is-req").checked,
    show_in_table: tr.querySelector(".field-show-table").checked,
    is_editable: tr.querySelector(".field-is-edit").checked,
    sort_order: idx,
  }));
}

function toggleApiModeSections() {
  if (!tableUrlInput || !tableRestFields || !tableGqlFields) return;
  const selectedId = Number(tableUrlInput.value);
  const urlCfg = urlsCache.find((u) => u.id === selectedId);
  const isGql = urlCfg?.api_type === "GraphQL";
  tableRestFields.classList.toggle("hidden", isGql);
  tableGqlFields.classList.toggle("hidden", !isGql);
}

function syncTableUrlOptions(selectedUrlId = null) {
  if (!tableProjectInput || !tableUrlInput) return;
  const projectId = Number(tableProjectInput.value);
  const projectUrls = urlsCache.filter((u) => u.project_id === projectId);
  tableUrlInput.innerHTML = projectUrls.length
    ? projectUrls
        .map((u) => `<option value="${u.id}">${escapeHtml(u.name)} (${u.api_type})</option>`)
        .join("")
    : '<option value="">Este proyecto no tiene URLs todavía</option>';
  if (selectedUrlId && projectUrls.some((u) => u.id === Number(selectedUrlId))) {
    tableUrlInput.value = String(selectedUrlId);
  }
  toggleApiModeSections();
}

function openTableForm(table = null) {
  if (!tableFormPanel) return;
  if (projectsCache.length === 0) {
    showToast("Primero crea al menos un Proyecto.");
    return;
  }
  if (urlsCache.length === 0) {
    showToast("Primero registra al menos una URL Base.");
    return;
  }
  fieldsBuilderBody.innerHTML = "";
  if (table) {
    tableFormTitle.textContent = "Editar Tabla / Feature";
    tableIdInput.value = table.id;
    tableProjectInput.value = String(table.project_id);
    syncTableUrlOptions(table.api_config_id);
    tableNameInput.value = table.name;
    tableDescInput.value = table.description || "";
    tableIdFieldInput.value = table.id_field || "id";
    tableDataPathInput.value = table.data_path || "";
    tableRestPathInput.value = table.rest_path || "";
    tableGqlListInput.value = table.graphql_list_query || "";
    tableGqlCreateInput.value = table.graphql_create_mutation || "";
    tableGqlUpdateInput.value = table.graphql_update_mutation || "";
    tableGqlDeleteInput.value = table.graphql_delete_mutation || "";
    (table.fields || []).forEach((f) => fieldsBuilderBody.appendChild(createFieldRow(f)));
  } else {
    tableFormTitle.textContent = "Nueva Tabla / Feature";
    tableIdInput.value = "";
    tableProjectInput.value = tablesProjectFilter?.value || String(projectsCache[0].id);
    syncTableUrlOptions();
    tableNameInput.value = "";
    tableDescInput.value = "";
    tableIdFieldInput.value = "id";
    tableDataPathInput.value = "";
    tableRestPathInput.value = "";
    tableGqlListInput.value = "";
    tableGqlCreateInput.value = "";
    tableGqlUpdateInput.value = "";
    tableGqlDeleteInput.value = "";
    fieldsBuilderBody.appendChild(
      createFieldRow({ field_key: "id", label: "ID", data_type: "number", is_id: true, is_editable: false })
    );
  }
  tableFormPanel.classList.remove("hidden");
  tableNameInput.focus();
}

function closeTableForm() {
  if (!tableFormPanel) return;
  tableFormPanel.classList.add("hidden");
  tableFormPanel.reset();
  tableIdInput.value = "";
  if (fieldsBuilderBody) fieldsBuilderBody.innerHTML = "";
}

function renderTablesList(tables) {
  if (!tablesListBody) return;
  if (tables.length === 0) {
    tablesListBody.innerHTML = `
      <tr>
        <td colspan="5" class="muted" style="text-align:center; padding: 28px;">
          No hay tablas configuradas todavía. Haz clic en <strong>+ Nueva Tabla</strong> para crear una.
        </td>
      </tr>
    `;
    return;
  }

  tablesListBody.innerHTML = tables
    .map((t) => {
      const typePill = t.api_type === "GraphQL" ? "pill-gql" : "pill-rest";
      return `
        <tr>
          <td><strong>${escapeHtml(t.name)}</strong></td>
          <td>${escapeHtml(t.project_name)}</td>
          <td>${escapeHtml(t.api_config_name)} <span class="pill ${typePill}">${escapeHtml(t.api_type)}</span></td>
          <td><span class="tag">${t.fields.length} campos</span></td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-secondary btn-sm edit-table-btn" data-id="${t.id}">Editar</button>
              <button type="button" class="btn btn-danger-ghost btn-sm delete-table-btn" data-id="${t.id}">Eliminar</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function loadTables() {
  const projectId = tablesProjectFilter?.value || "";
  const query = projectId ? `?project_id=${encodeURIComponent(projectId)}` : "";
  try {
    const res = await fetch(`/api/internal/tables${query}`);
    if (!res.ok) throw new Error("No se pudieron cargar las tablas");
    tablesCache = await res.json();
    renderTablesList(tablesCache);
    syncLiveTableOptions();
  } catch (err) {
    showToast(err.message || "Error al cargar tablas");
  }
}

if (tableProjectInput) {
  tableProjectInput.addEventListener("change", () => syncTableUrlOptions());
}

if (tableUrlInput) {
  tableUrlInput.addEventListener("change", toggleApiModeSections);
}

if (tablesProjectFilter) {
  tablesProjectFilter.addEventListener("change", loadTables);
}

if (tableCancelBtn) {
  tableCancelBtn.addEventListener("click", closeTableForm);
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
  detectFieldsBtn.addEventListener("click", async () => {
    const apiConfigId = Number(tableUrlInput?.value);
    if (!apiConfigId) {
      showToast("Selecciona primero una Configuración de URL.");
      return;
    }
    detectFieldsBtn.disabled = true;
    detectFieldsBtn.textContent = "Detectando...";
    try {
      const res = await fetch("/api/internal/tables/detect-fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_config_id: apiConfigId,
          rest_path: tableRestPathInput?.value || "",
          graphql_query: tableGqlListInput?.value || "",
          data_path: tableDataPathInput?.value || "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || "No se pudieron detectar los campos");
      fieldsBuilderBody.innerHTML = "";
      data.forEach((f) => fieldsBuilderBody.appendChild(createFieldRow(f)));
      showToast(`${data.length} campos detectados desde la API`);
    } catch (err) {
      showToast(err.message);
    } finally {
      detectFieldsBtn.disabled = false;
      detectFieldsBtn.textContent = "Detectar desde API";
    }
  });
}

if (tableFormPanel) {
  tableFormPanel.addEventListener("submit", async (e) => {
    e.preventDefault();
    const apiConfigId = Number(tableUrlInput.value);
    if (!apiConfigId) {
      showToast("Selecciona una Configuración de URL válida.");
      return;
    }
    const id = tableIdInput.value.trim();
    const payload = {
      project_id: Number(tableProjectInput.value),
      api_config_id: apiConfigId,
      name: tableNameInput.value.trim(),
      description: tableDescInput.value.trim(),
      id_field: tableIdFieldInput.value.trim() || "id",
      data_path: tableDataPathInput.value.trim(),
      rest_path: tableRestPathInput.value.trim(),
      graphql_list_query: tableGqlListInput.value.trim(),
      graphql_create_mutation: tableGqlCreateInput.value.trim(),
      graphql_update_mutation: tableGqlUpdateInput.value.trim(),
      graphql_delete_mutation: tableGqlDeleteInput.value.trim(),
      fields: collectFieldRows(),
    };
    const isEdit = Boolean(id);
    const endpoint = isEdit ? `/api/internal/tables/${id}` : "/api/internal/tables";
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
        throw new Error(msg || "No se pudo guardar la tabla");
      }
      closeTableForm();
      await loadTables();
      showToast(isEdit ? "Tabla actualizada" : "Tabla creada");
    } catch (err) {
      showToast(err.message);
    }
  });
}

if (tablesListBody) {
  tablesListBody.addEventListener("click", async (e) => {
    const editBtn = e.target.closest(".edit-table-btn");
    if (editBtn) {
      const id = Number(editBtn.dataset.id);
      const table = tablesCache.find((t) => t.id === id);
      if (table) openTableForm(table);
      return;
    }

    const deleteBtn = e.target.closest(".delete-table-btn");
    if (deleteBtn) {
      const id = Number(deleteBtn.dataset.id);
      const table = tablesCache.find((t) => t.id === id);
      if (!table) return;
      if (!confirm(`¿Seguro que deseas eliminar la tabla "${table.name}"?`)) return;
      try {
        const res = await fetch(`/api/internal/tables/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("No se pudo eliminar la tabla");
        await loadTables();
        showToast("Tabla eliminada");
      } catch (err) {
        showToast(err.message);
      }
    }
  });
}

// --- Fase 5: Vista en Vivo (CRUD Real + Selector múltiple + Inspector) ---
const liveProjectSelect = document.getElementById("live-project-select");
const liveTableSelect = document.getElementById("live-table-select");
const liveFilterField = document.getElementById("live-filter-field");
const liveSearchInput = document.getElementById("live-search-input");
const liveChipsContainer = document.getElementById("live-field-chips");
const resetLiveFieldsBtn = document.getElementById("reset-live-fields-btn");
const liveNewRecordBtn = document.getElementById("live-new-record-btn");
const liveRecordFormPanel = document.getElementById("live-record-form-panel");
const liveRecordFormTitle = document.getElementById("live-record-form-title");
const liveRecordIdInput = document.getElementById("live-record-id-input");
const liveRecordFormFields = document.getElementById("live-record-form-fields");
const liveRecordCancelBtn = document.getElementById("live-record-cancel-btn");
const livePreviewTbody = document.getElementById("live-preview-tbody");

let selectedLiveFields = [];
let liveRowsCache = [];

function getActiveLiveTable() {
  const tableId = Number(liveTableSelect?.value);
  return tablesCache.find((t) => t.id === tableId) || null;
}

function formatCellValue(val) {
  if (val === null || val === undefined) return '<span class="muted">—</span>';
  if (typeof val === "boolean") return val ? "Sí" : "No";
  if (typeof val === "object") {
    const label = val.name || val.acronym || val.code || val.title || val.id;
    return label !== undefined
      ? `<span title="${escapeHtml(JSON.stringify(val))}">${escapeHtml(String(label))}</span>`
      : `<code>${escapeHtml(JSON.stringify(val))}</code>`;
  }
  return escapeHtml(String(val));
}

function syncLiveTableOptions() {
  if (!liveProjectSelect || !liveTableSelect) return;
  const projectId = Number(liveProjectSelect.value);
  const projectTables = tablesCache.filter((t) => t.project_id === projectId);
  const prev = liveTableSelect.value;
  liveTableSelect.innerHTML = projectTables.length
    ? projectTables.map((t) => `<option value="${t.id}">${escapeHtml(t.name)} (${t.api_type})</option>`).join("")
    : '<option value="">Sin tablas en este proyecto</option>';
  if (prev && projectTables.some((t) => String(t.id) === prev)) {
    liveTableSelect.value = prev;
  }
  onLiveTableChanged();
}

function onLiveTableChanged() {
  const table = getActiveLiveTable();
  liveRowsCache = [];
  if (!table) {
    selectedLiveFields = [];
    if (liveFilterField) liveFilterField.innerHTML = '<option value="all">Todos los campos</option>';
    renderLiveFieldPreview();
    return;
  }
  selectedLiveFields = table.fields
    .filter((f) => f.show_in_table)
    .map((f) => f.field_key);
  if (selectedLiveFields.length === 0) {
    selectedLiveFields = table.fields.map((f) => f.field_key);
  }
  if (liveFilterField) {
    liveFilterField.innerHTML =
      '<option value="all">Todos los campos</option>' +
      table.fields.map((f) => `<option value="${escapeHtml(f.field_key)}">${escapeHtml(f.label)} (${escapeHtml(f.field_key)})</option>`).join("");
  }
  renderLiveFieldPreview();
  if (currentView === "live") {
    executeLiveList();
  }
}

function getFilteredLiveRows() {
  const term = (liveSearchInput?.value || "").trim().toLowerCase();
  if (!term) return liveRowsCache;
  const fieldKey = liveFilterField?.value || "all";
  return liveRowsCache.filter((row) => {
    if (fieldKey !== "all") {
      const val = row[fieldKey];
      const text = typeof val === "object" && val !== null ? JSON.stringify(val) : String(val ?? "");
      return text.toLowerCase().includes(term);
    }
    return Object.values(row).some((val) => {
      const text = typeof val === "object" && val !== null ? JSON.stringify(val) : String(val ?? "");
      return text.toLowerCase().includes(term);
    });
  });
}

function renderLiveFieldPreview() {
  const table = getActiveLiveTable();
  const chipsEl = document.getElementById("live-field-chips");
  const summaryEl = document.getElementById("live-selected-summary");
  const theadEl = document.getElementById("live-preview-thead");
  const tbodyEl = document.getElementById("live-preview-tbody");
  if (!chipsEl || !theadEl || !tbodyEl) return;

  if (!table) {
    chipsEl.innerHTML = "";
    summaryEl.textContent = "Selecciona un proyecto y una tabla configurada.";
    theadEl.innerHTML = "";
    tbodyEl.innerHTML = '<tr><td class="muted">No hay tabla seleccionada.</td></tr>';
    return;
  }

  chipsEl.innerHTML = table.fields
    .map((f, idx) => {
      const orderIdx = selectedLiveFields.indexOf(f.field_key);
      const isSelected = orderIdx !== -1;
      return `
        <button type="button" class="field-chip ${isSelected ? "selected" : ""}" data-field="${escapeHtml(f.field_key)}">
          ${isSelected ? `<span class="chip-order">${orderIdx + 1}</span>` : ""}
          <span>${idx + 1}. ${escapeHtml(f.label)}</span>
        </button>
      `;
    })
    .join("");

  if (selectedLiveFields.length === 0) {
    summaryEl.textContent = "Ningún campo seleccionado. Haz clic en los campos que quieras ver.";
    theadEl.innerHTML = "";
    tbodyEl.innerHTML = '<tr><td class="muted">Selecciona al menos un campo para mostrar la tabla.</td></tr>';
    return;
  }

  summaryEl.textContent = `Orden activo (${selectedLiveFields.length}/${table.fields.length}): ${selectedLiveFields.join(" → ")}`;

  theadEl.innerHTML =
    `<tr>${selectedLiveFields
      .map((key) => {
        const f = table.fields.find((item) => item.field_key === key);
        return `<th>${escapeHtml(f ? f.label : key)}</th>`;
      })
      .join("")}<th>Acciones</th></tr>`;

  const rows = getFilteredLiveRows();
  if (rows.length === 0) {
    tbodyEl.innerHTML = `<tr><td colspan="${selectedLiveFields.length + 1}" class="muted">Sin registros cargados. Haz clic en <strong>Recargar Datos</strong>.</td></tr>`;
    return;
  }

  const idField = table.id_field || "id";
  tbodyEl.innerHTML = rows
    .map((row, rowIdx) => {
      const recId = row[idField];
      const cells = selectedLiveFields.map((key) => `<td>${formatCellValue(row[key])}</td>`).join("");
      return `
        <tr>
          ${cells}
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-secondary btn-sm live-edit-row-btn" data-idx="${rowIdx}">Editar</button>
              <button type="button" class="btn btn-danger-ghost btn-sm live-delete-row-btn" data-id="${escapeHtml(recId ?? "")}">Eliminar</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function updateInspector(result) {
  const metaEl = document.getElementById("live-inspector-meta");
  const codeEl = document.getElementById("live-query-preview");
  if (!metaEl || !codeEl) return;
  metaEl.textContent = result.status_code
    ? `HTTP ${result.status_code} · ${result.latency_ms}ms`
    : `Error · ${result.latency_ms}ms`;
  codeEl.textContent = JSON.stringify(
    {
      request: result.request_info,
      error: result.error,
      response: result.raw_response,
    },
    null,
    2
  );
}

async function executeLiveList() {
  const table = getActiveLiveTable();
  if (!table) {
    showToast("Selecciona primero una tabla configurada.");
    return;
  }
  try {
    const res = await fetch(`/api/internal/live/${table.id}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list", selected_fields: selectedLiveFields }),
    });
    const result = await res.json();
    updateInspector(result);
    if (!result.ok) {
      showToast(result.error || "Error al consultar la API");
      return;
    }
    liveRowsCache = Array.isArray(result.rows) ? result.rows : [];
    renderLiveFieldPreview();
    showToast(`${liveRowsCache.length} registros cargados`);
  } catch {
    showToast("Error al ejecutar la consulta en vivo");
  }
}

function openLiveRecordForm(row = null) {
  const table = getActiveLiveTable();
  if (!table || !liveRecordFormPanel) return;
  const editableFields = table.fields.filter((f) => f.is_editable);
  if (editableFields.length === 0) {
    showToast("Esta tabla no tiene campos marcados como editables.");
    return;
  }
  const idField = table.id_field || "id";
  liveRecordFormTitle.textContent = row ? `Editar registro (#${row[idField]})` : `Nuevo registro en ${table.name}`;
  liveRecordIdInput.value = row ? String(row[idField] ?? "") : "";

  liveRecordFormFields.innerHTML = editableFields
    .map((f) => {
      const val = row ? row[f.field_key] : "";
      const req = f.is_required ? "required" : "";
      const star = f.is_required ? ' <span class="req">*</span>' : "";
      if (f.data_type === "boolean") {
        return `
          <div class="field">
            <label><input type="checkbox" class="live-input" data-key="${escapeHtml(f.field_key)}" data-type="boolean" ${val ? "checked" : ""} /> ${escapeHtml(f.label)}${star}</label>
          </div>
        `;
      }
      if (f.data_type === "json" || (typeof val === "object" && val !== null)) {
        const jsonText = typeof val === "object" && val !== null ? JSON.stringify(val) : (val ?? "");
        return `
          <div class="field">
            <label>${escapeHtml(f.label)}${star}</label>
            <textarea rows="2" class="live-input" data-key="${escapeHtml(f.field_key)}" data-type="json" ${req}>${escapeHtml(jsonText)}</textarea>
          </div>
        `;
      }
      const inputType = f.data_type === "number" ? "number" : f.data_type === "date" ? "date" : "text";
      return `
        <div class="field">
          <label>${escapeHtml(f.label)}${star}</label>
          <input type="${inputType}" class="live-input" data-key="${escapeHtml(f.field_key)}" data-type="${f.data_type}" value="${escapeHtml(val ?? "")}" ${req} />
        </div>
      `;
    })
    .join("");

  liveRecordFormPanel.classList.remove("hidden");
}

function closeLiveRecordForm() {
  if (!liveRecordFormPanel) return;
  liveRecordFormPanel.classList.add("hidden");
  liveRecordIdInput.value = "";
}

if (liveProjectSelect) liveProjectSelect.addEventListener("change", syncLiveTableOptions);
if (liveTableSelect) liveTableSelect.addEventListener("change", onLiveTableChanged);
if (liveSearchInput) liveSearchInput.addEventListener("input", renderLiveFieldPreview);
if (liveFilterField) liveFilterField.addEventListener("change", renderLiveFieldPreview);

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

if (resetLiveFieldsBtn) {
  resetLiveFieldsBtn.addEventListener("click", onLiveTableChanged);
}

if (liveNewRecordBtn) {
  liveNewRecordBtn.addEventListener("click", () => openLiveRecordForm());
}

if (liveRecordCancelBtn) {
  liveRecordCancelBtn.addEventListener("click", closeLiveRecordForm);
}

if (liveRecordFormPanel) {
  liveRecordFormPanel.addEventListener("submit", async (e) => {
    e.preventDefault();
    const table = getActiveLiveTable();
    if (!table) return;
    const recordId = liveRecordIdInput.value.trim();
    const payload = {};
    liveRecordFormFields.querySelectorAll(".live-input").forEach((el) => {
      const key = el.dataset.key;
      const dt = el.dataset.type;
      if (dt === "boolean") {
        payload[key] = el.checked;
      } else if (dt === "number") {
        payload[key] = el.value === "" ? null : Number(el.value);
      } else if (dt === "json") {
        try {
          payload[key] = el.value.trim() ? JSON.parse(el.value) : null;
        } catch {
          payload[key] = el.value;
        }
      } else {
        payload[key] = el.value;
      }
    });

    const isEdit = Boolean(recordId);
    const res = await fetch(`/api/internal/live/${table.id}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: isEdit ? "update" : "create",
        record_id: isEdit ? recordId : null,
        payload,
      }),
    });
    const result = await res.json();
    updateInspector(result);
    if (!result.ok) {
      showToast(result.error || "Error al guardar el registro");
      return;
    }
    closeLiveRecordForm();
    showToast(isEdit ? "Registro actualizado" : "Registro creado");
    await executeLiveList();
  });
}

if (livePreviewTbody) {
  livePreviewTbody.addEventListener("click", async (e) => {
    const table = getActiveLiveTable();
    if (!table) return;

    const editBtn = e.target.closest(".live-edit-row-btn");
    if (editBtn) {
      const row = getFilteredLiveRows()[Number(editBtn.dataset.idx)];
      if (row) openLiveRecordForm(row);
      return;
    }

    const delBtn = e.target.closest(".live-delete-row-btn");
    if (delBtn) {
      const recId = delBtn.dataset.id;
      if (!recId) {
        showToast("Este registro no tiene ID para eliminar.");
        return;
      }
      if (!confirm(`¿Eliminar el registro #${recId}?`)) return;
      const res = await fetch(`/api/internal/live/${table.id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", record_id: recId }),
      });
      const result = await res.json();
      updateInspector(result);
      if (!result.ok) {
        showToast(result.error || "Error al eliminar el registro");
        return;
      }
      showToast("Registro eliminado");
      await executeLiveList();
    }
  });
}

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
loadProjects().then(loadUrls).then(loadTables);
