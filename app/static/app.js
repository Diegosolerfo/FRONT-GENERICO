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

function switchView(viewName) {
  const cfg = VIEW_CONFIG[viewName];
  if (!cfg) return;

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

primaryActionBtn.addEventListener("click", () => {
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
