
/**
 * VisionEPP — Gestión de Obras
 * Primera entrega: registro y expediente general.
 *
 * Reutiliza:
 * - storage.js
 * - catalog-manager.js
 *
 * Almacenamiento: localStorage.
 */

import {
  loadAdminData,
  saveAdminData,
  createId
} from './storage.js';

import {
  loadCatalog
} from './catalog-manager.js';

const main = document.querySelector('.admin-container');

const WORK_VIEW_ID = 'worksAdminView';

let adminData = null;
let workTypes = [];
let currentWork = null;
let dashboardStates = new Map();

const STATUS_LABELS = {
  planning: 'En planeación',
  active: 'En ejecución',
  suspended: 'Suspendida',
  completed: 'Terminada',
  cancelled: 'Cancelada'
};

const STATUS_CLASSES = {
  planning: 'work-status-planning',
  active: 'work-status-active',
  suspended: 'work-status-suspended',
  completed: 'work-status-completed',
  cancelled: 'work-status-cancelled'
};

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);

  if (className) node.className = className;
  if (text !== '') node.textContent = text;

  return node;
}

function money(value) {
  if (value === null || value === undefined || value === '') {
    return 'No definido';
  }

  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 2
  }).format(Number(value));
}

function formatDate(value) {
  if (!value) return 'No definida';

  const parts = value.split('-');

  if (parts.length !== 3) return value;

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getWorkTypeName(id) {
  return workTypes.find(item => item.id === id)?.name ||
    'Sin clasificar';
}

function nextFolio() {
  const numbers = (adminData?.works || [])
    .map(work => Number(
      String(work.folio || '').match(/^OBR-(\d+)$/)?.[1] || 0
    ));

  const next = Math.max(0, ...numbers) + 1;

  return `OBR-${String(next).padStart(4, '0')}`;
}

function getWorkFolio(work) {
  return work.folio || 'Sin folio';
}

function createView() {
  const view = el('section', 'works-view');
  view.id = WORK_VIEW_ID;
  view.hidden = true;

  view.innerHTML = `
    <div class="works-heading">
      <div>
        <p class="eyebrow">ADMINISTRACIÓN DE OBRAS</p>
        <h1>Gestión de Obras</h1>
        <p>Registro y administración de expedientes de proyectos.</p>
      </div>
    </div>

    <div class="works-toolbar">
      <button type="button" class="works-button secondary"
        id="worksBack">← Volver al tablero</button>

      <button type="button" class="works-button primary"
        id="worksNew">+ Nueva obra</button>
    </div>

    <div id="worksListPanel">

      <div class="works-summary" id="worksSummary"></div>

      <div class="works-filters">
        <input type="search" id="worksSearch"
          placeholder="Buscar por folio, nombre o ubicación..."
          aria-label="Buscar obras">

        <select id="worksStatusFilter"
          aria-label="Filtrar obras por estado">
          <option value="all">Todos los estados</option>
          <option value="planning">En planeación</option>
          <option value="active">En ejecución</option>
          <option value="suspended">Suspendidas</option>
          <option value="completed">Terminadas</option>
          <option value="cancelled">Canceladas</option>
        </select>
      </div>

      <div class="works-table-container">
        <table class="works-table">
          <thead>
            <tr>
              <th>Folio</th>
              <th>Obra</th>
              <th>Tipo</th>
              <th>Ubicación</th>
              <th>Estado</th>
              <th>Presupuesto</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody id="worksTableBody"></tbody>
        </table>
      </div>

      <p class="works-message" id="worksMessage"
        role="status" aria-live="polite"></p>
    </div>

    <div class="works-panel" id="worksFormPanel" hidden>
      <h2 id="worksFormTitle">Nueva obra</h2>
      <p class="works-panel-description">
        Información general del proyecto.
      </p>

      <form id="worksForm">

        <div class="works-form-grid">

          <div class="works-field">
            <label for="workFolio">Folio</label>
            <input id="workFolio" type="text" readonly>
          </div>

          <div class="works-field">
            <label for="workName">Nombre de la obra *</label>
            <input id="workName" name="name" required
              maxlength="150" placeholder="Nombre del proyecto">
          </div>

          <div class="works-field">
            <label for="workType">Tipo de obra *</label>
            <select id="workType" name="workTypeId" required>
              <option value="">Selecciona un tipo de obra</option>
            </select>
          </div>

          <div class="works-field">
            <label for="workStatus">Estado del proyecto *</label>
            <select id="workStatus" name="status" required>
              <option value="planning">En planeación</option>
              <option value="active">En ejecución</option>
              <option value="suspended">Suspendida</option>
              <option value="completed">Terminada</option>
              <option value="cancelled">Cancelada</option>
            </select>
          </div>

          <div class="works-field">
            <label for="workClient">Cliente o propietario</label>
            <input id="workClient" name="client"
              maxlength="150">
          </div>

          <div class="works-field">
            <label for="workCompany">Empresa constructora</label>
            <input id="workCompany" name="company"
              maxlength="150">
          </div>

          <div class="works-field full">
            <label for="workLocation">Ubicación de la obra *</label>
            <input id="workLocation" name="location"
              required maxlength="250"
              placeholder="Domicilio, ciudad y estado">
          </div>

          <div class="works-field full">
            <label for="workDescription">Descripción del proyecto</label>
            <textarea id="workDescription" name="description"
              rows="3" maxlength="2000"></textarea>
          </div>

          <div class="works-field full">
            <label for="workScope">Alcance de la obra</label>
            <textarea id="workScope" name="scope"
              rows="3" maxlength="2000"></textarea>
          </div>

          <div class="works-field">
            <label for="workResponsible">Responsable principal</label>
            <input id="workResponsible" name="responsible"
              maxlength="150">
          </div>

          <div class="works-field">
            <label for="workBudget">Presupuesto global (MXN)</label>
            <input id="workBudget" name="budget"
              type="number" min="0" step="0.01"
              placeholder="Importe total">
          </div>

          <div class="works-field">
            <label for="workStartDate">Fecha de inicio</label>
            <input id="workStartDate" name="startDate"
              type="date">
          </div>

          <div class="works-field">
            <label for="workEndDate">Terminación estimada</label>
            <input id="workEndDate" name="endDate"
              type="date">
          </div>

        </div>

        <p class="works-message" id="worksFormMessage"
          role="alert"></p>

        <div class="works-form-actions">
          <button type="button" class="works-button secondary"
            id="worksCancel">Cancelar</button>

          <button type="submit" class="works-button primary">
            Guardar obra
          </button>
        </div>

      </form>
    </div>

    <div class="works-panel" id="worksDetailPanel" hidden>
      <div class="works-detail-heading">
        <div>
          <p class="eyebrow" id="detailFolio"></p>
          <h2 id="detailName"></h2>
          <p id="detailLocation"></p>
        </div>
        <button type="button" class="works-button secondary"
          id="worksEditDetail">Editar obra</button>
      </div>

      <div class="works-tabs" role="tablist">
        <button type="button" class="selected"
          data-work-tab="general">General</button>
        <button type="button" data-work-tab="planning">Planeación</button>
        <button type="button" data-work-tab="personnel">Personal</button>
        <button type="button" data-work-tab="materials">Materiales</button>
        <button type="button" data-work-tab="costs">Costos</button>
        <button type="button" data-work-tab="tracking">Seguimiento</button>
        <button type="button" data-work-tab="safety">Seguridad y EPP</button>
      </div>

      <div id="worksDetailContent"></div>

      <div class="works-form-actions">
        <button type="button" class="works-button secondary"
          id="worksDetailBack">← Volver al listado</button>
      </div>
    </div>
  `;

  main.append(view);

  view.querySelector('#worksBack')
    .addEventListener('click', returnDashboard);

  view.querySelector('#worksNew')
    .addEventListener('click', () => openForm());

  view.querySelector('#worksCancel')
    .addEventListener('click', showList);

  view.querySelector('#worksForm')
    .addEventListener('submit', saveWork);

  view.querySelector('#worksSearch')
    .addEventListener('input', renderWorks);

  view.querySelector('#worksStatusFilter')
    .addEventListener('change', renderWorks);

  view.querySelector('#worksDetailBack')
    .addEventListener('click', showList);

  view.querySelector('#worksEditDetail')
    .addEventListener('click', () => {
      if (currentWork) openForm(currentWork);
    });

  view.querySelectorAll('[data-work-tab]').forEach(button => {
    button.addEventListener('click', () => {
      selectDetailTab(button.dataset.workTab);
    });
  });

  return view;
}

let worksView = null;

function hideDashboard() {
  dashboardStates.clear();

  Array.from(main.children).forEach(element => {
    if (element === worksView) return;

    dashboardStates.set(element, element.hidden);
    element.hidden = true;
  });

  worksView.hidden = false;
}

function returnDashboard() {
  if (!worksView) return;

  worksView.hidden = true;

  dashboardStates.forEach((hidden, element) => {
    if (element.isConnected) element.hidden = hidden;
  });

  dashboardStates.clear();

  history.replaceState(null, '', location.pathname);

  currentWork = null;
}

function openWorks() {
  try {
    if (!main) {
      throw new Error('No se encontró el contenedor de administración.');
    }

    if (!adminData) {
      adminData = loadAdminData();
    }

    if (!worksView) {
      worksView = createView();
    }

    hideDashboard();
    showList();

    history.replaceState(
      null,
      '',
      `${location.pathname}#registro-obras`
    );

    worksView.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });

  } catch (error) {
    console.error('Error al abrir Gestión de Obras:', error);
    alert('No fue posible abrir Gestión de Obras.\n\n' + error.message);
  }
}

function showList() {
  currentWork = null;

  worksView.querySelector('#worksListPanel').hidden = false;
  worksView.querySelector('#worksFormPanel').hidden = true;
  worksView.querySelector('#worksDetailPanel').hidden = true;

  renderWorks();
}

function showMessage(message, type = 'success') {
  const element = worksView.querySelector('#worksMessage');

  element.textContent = message;
  element.dataset.type = type;
}

function updateSummary() {
  const summary = worksView.querySelector('#worksSummary');
  const works = adminData.works;

  const metrics = [
    ['Obras registradas', works.length],
    ['En planeación', works.filter(w => w.status === 'planning').length],
    ['En ejecución', works.filter(w => w.status === 'active').length],
    ['Terminadas', works.filter(w => w.status === 'completed').length]
  ];

  summary.replaceChildren();

  metrics.forEach(([label, value]) => {
    const card = el('div', 'works-metric');
    card.append(
      el('span', '', label),
      el('strong', '', String(value))
    );
    summary.append(card);
  });
}

function renderWorks() {
  if (!worksView || !adminData) return;

  updateSummary();

  const tbody = worksView.querySelector('#worksTableBody');
  const search = worksView.querySelector('#worksSearch')
    .value.trim().toLowerCase();

  const status = worksView.querySelector('#worksStatusFilter').value;

  tbody.replaceChildren();

  const filtered = adminData.works.filter(work => {
    const text = [
      work.folio,
      work.name,
      work.location,
      work.client,
      work.company
    ].join(' ').toLowerCase();

    return text.includes(search) &&
      (status === 'all' || work.status === status);
  });

  filtered.forEach(work => {
    const row = el('tr');

    row.append(
      el('td', 'work-folio', getWorkFolio(work)),
      el('td', '', work.name),
      el('td', '', getWorkTypeName(work.workTypeId)),
      el('td', '', work.location || 'No definida')
    );

    const statusCell = el('td');
    statusCell.append(
      el(
        'span',
        `work-status ${STATUS_CLASSES[work.status] || ''}`,
        STATUS_LABELS[work.status] || work.status || 'Sin estado'
      )
    );

    row.append(statusCell);
    row.append(el('td', 'work-budget', money(work.budget)));

    const actions = el('td', 'work-actions');

    const viewButton = el('button', 'works-button small secondary', 'Consultar');
    viewButton.type = 'button';
    viewButton.addEventListener('click', () => showDetail(work));

    const editButton = el('button', 'works-button small secondary', 'Editar');
    editButton.type = 'button';
    editButton.addEventListener('click', () => openForm(work));

    actions.append(viewButton, editButton);
    row.append(actions);

    tbody.append(row);
  });

  if (!filtered.length) {
    const row = el('tr');
    const cell = el(
      'td',
      'works-empty',
      adminData.works.length
        ? 'No se encontraron obras con esos criterios.'
        : 'Todavía no hay obras registradas. Utiliza «Nueva obra» para comenzar.'
    );

    cell.colSpan = 7;
    row.append(cell);
    tbody.append(row);
  }
}

async function loadWorkTypes() {
  const select = worksView.querySelector('#workType');

  try {
    const catalog = await loadCatalog('tipos-obra');

    workTypes = catalog.items.filter(
      item => item.status === 'active'
    );

    select.replaceChildren(
      new Option('Selecciona un tipo de obra', '')
    );

    workTypes.forEach(item => {
      select.add(new Option(item.name, item.id));
    });

  } catch (error) {
    console.error('Error al cargar tipos de obra:', error);
    select.replaceChildren(
      new Option('No fue posible cargar el catálogo', '')
    );
  }
}

function openForm(work = null) {
  currentWork = work;

  const form = worksView.querySelector('#worksForm');

  form.reset();

  worksView.querySelector('#worksListPanel').hidden = true;
  worksView.querySelector('#worksDetailPanel').hidden = true;
  worksView.querySelector('#worksFormPanel').hidden = false;

  worksView.querySelector('#worksFormTitle').textContent =
    work ? 'Editar obra' : 'Registrar nueva obra';

  worksView.querySelector('#workFolio').value =
    work ? getWorkFolio(work) : nextFolio();

  worksView.querySelector('#workName').value = work?.name || '';
  worksView.querySelector('#workType').value = work?.workTypeId || '';
  worksView.querySelector('#workStatus').value = work?.status || 'planning';
  worksView.querySelector('#workClient').value = work?.client || '';
  worksView.querySelector('#workCompany').value = work?.company || '';
  worksView.querySelector('#workLocation').value = work?.location || '';
  worksView.querySelector('#workDescription').value = work?.description || '';
  worksView.querySelector('#workScope').value = work?.scope || '';
  worksView.querySelector('#workResponsible').value = work?.responsible || '';
  worksView.querySelector('#workBudget').value =
    work?.budget ?? '';
  worksView.querySelector('#workStartDate').value = work?.startDate || '';
  worksView.querySelector('#workEndDate').value = work?.endDate || '';

  worksView.querySelector('#worksFormMessage').textContent = '';

  worksView.querySelector('#workName').focus();
}

function saveWork(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const formData = new FormData(form);

  const name = String(formData.get('name') || '').trim();
  const location = String(formData.get('location') || '').trim();
  const startDate = String(formData.get('startDate') || '');
  const endDate = String(formData.get('endDate') || '');
  const budgetValue = String(formData.get('budget') || '').trim();

  const message = worksView.querySelector('#worksFormMessage');

  if (!name || !location || !formData.get('workTypeId')) {
    message.textContent =
      'Completa el nombre, tipo de obra y ubicación.';
    return;
  }

  if (startDate && endDate && endDate < startDate) {
    message.textContent =
      'La fecha estimada de terminación no puede ser anterior al inicio.';
    return;
  }

  if (budgetValue && (!Number.isFinite(Number(budgetValue)) ||
      Number(budgetValue) < 0)) {
    message.textContent = 'El presupuesto debe ser un importe válido.';
    return;
  }

  const now = new Date().toISOString();

  const work = {
    ...(currentWork || {}),
    id: currentWork?.id || createId('work'),
    folio: currentWork?.folio || nextFolio(),
    name,
    workTypeId: String(formData.get('workTypeId')),
    status: String(formData.get('status')),
    client: String(formData.get('client') || '').trim(),
    company: String(formData.get('company') || '').trim(),
    location,
    description: String(formData.get('description') || '').trim(),
    scope: String(formData.get('scope') || '').trim(),
    responsible: String(formData.get('responsible') || '').trim(),
    budget: budgetValue === '' ? null : Number(budgetValue),
    startDate,
    endDate,

    // Se conservan las listas exigidas por storage.js.
    stages: Array.isArray(currentWork?.stages)
      ? currentWork.stages : [],

    zones: Array.isArray(currentWork?.zones)
      ? currentWork.zones : [],

    createdAt: currentWork?.createdAt || now,
    updatedAt: currentWork ? now : null
  };

  try {
    if (currentWork) {
      const index = adminData.works.findIndex(
        item => item.id === currentWork.id
      );

      if (index < 0) {
        throw new Error('No se encontró la obra que deseas editar.');
      }

      adminData.works[index] = work;

    } else {
      adminData.works.push(work);
    }

    adminData = saveAdminData(adminData);

    showList();

    showMessage(
      currentWork
        ? 'Obra actualizada correctamente.'
        : 'Obra registrada correctamente.'
    );

    currentWork = null;

  } catch (error) {
    message.textContent = error.message;
  }
}

function showDetail(work) {
  currentWork = work;

  worksView.querySelector('#worksListPanel').hidden = true;
  worksView.querySelector('#worksFormPanel').hidden = true;
  worksView.querySelector('#worksDetailPanel').hidden = false;

  worksView.querySelector('#detailFolio').textContent =
    getWorkFolio(work);

  worksView.querySelector('#detailName').textContent =
    work.name;

  worksView.querySelector('#detailLocation').textContent =
    work.location || 'Sin ubicación';

  selectDetailTab('general');
}

function addDetailField(container, label, value) {
  const field = el('div', 'works-detail-field');

  field.append(
    el('span', '', label),
    el('strong', '', value || 'No definido')
  );

  container.append(field);
}

function selectDetailTab(tab) {
  worksView.querySelectorAll('[data-work-tab]').forEach(button => {
    button.classList.toggle(
      'selected',
      button.dataset.workTab === tab
    );
  });

  const content = worksView.querySelector('#worksDetailContent');
  content.replaceChildren();

  if (tab !== 'general') {
    const placeholder = el('div', 'works-placeholder');

    const titles = {
      planning: 'Planeación',
      personnel: 'Personal',
      materials: 'Materiales',
      costs: 'Costos',
      tracking: 'Seguimiento',
      safety: 'Seguridad y EPP'
    };

    placeholder.append(
      el('h3', '', titles[tab] || 'Módulo'),
      el(
        'p',
        '',
        'Esta sección se habilitará en una siguiente entrega de VisionEPP.'
      )
    );

    content.append(placeholder);
    return;
  }

  const grid = el('div', 'works-detail-grid');

  addDetailField(grid, 'Tipo de obra',
    getWorkTypeName(currentWork.workTypeId));

  addDetailField(grid, 'Estado',
    STATUS_LABELS[currentWork.status] || 'No definido');

  addDetailField(grid, 'Cliente o propietario', currentWork.client);
  addDetailField(grid, 'Empresa constructora', currentWork.company);
  addDetailField(grid, 'Responsable principal', currentWork.responsible);
  addDetailField(grid, 'Fecha de inicio',
    formatDate(currentWork.startDate));

  addDetailField(grid, 'Terminación estimada',
    formatDate(currentWork.endDate));

  addDetailField(grid, 'Presupuesto global', money(currentWork.budget));

  addDetailField(grid, 'Descripción',
    currentWork.description);

  addDetailField(grid, 'Alcance',
    currentWork.scope);

  content.append(grid);
}

// -----------------------------------------------------
// NAVEGACIÓN DEL MÓDULO
// -----------------------------------------------------

document.addEventListener('click', event => {
  const link = event.target.closest('a[href="#registro-obras"]');

  if (!link) return;

  event.preventDefault();
  openWorks();
});

// -----------------------------------------------------
// INICIALIZACIÓN
// -----------------------------------------------------

async function initializeWorksAdmin() {
  if (!main) return;

  try {
    adminData = loadAdminData();

    worksView = createView();

    await loadWorkTypes();

    // Permite abrir el módulo mediante un enlace directo.
    if (location.hash === '#registro-obras') {
      openWorks();
    }

  } catch (error) {
    console.error('Error al inicializar Gestión de Obras:', error);
  }
}

initializeWorksAdmin();
