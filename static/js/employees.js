import {
  apiRequest,
  applyServerErrors,
  clearFormErrors,
  clearSession,
  setFieldError,
  setSession,
  showToast,
} from './api.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMP_ID_REGEX = /^[A-Za-z0-9_-]{2,32}$/;
const PHONE_REGEX = /^[+\d\s().-]{7,24}$/;

const STATUS_BADGE_MAP = {
  Active: 'text-bg-success',
  OnLeave: 'text-bg-warning',
  Inactive: 'text-bg-secondary',
};

const state = {
  user: null,
  page: 1,
  pageSize: 10,
  search: '',
  department: '',
  designation: '',
  status: '',
  salaryMin: '',
  salaryMax: '',
  joiningDateStart: '',
  joiningDateEnd: '',
  ordering: '-created_at',
  editingId: null,
  deletingId: null,
  lastTotalOnPage: 0,
};

function getEmployeeModal() {
  return window.bootstrap.Modal.getOrCreateInstance(document.getElementById('employee-modal'));
}

function getDeleteModal() {
  return window.bootstrap.Modal.getOrCreateInstance(document.getElementById('delete-modal'));
}

function debounce(fn, delay = 280) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function formatCurrency(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(num);
}

function getActiveFilterCount() {
  const values = [
    state.search,
    state.department,
    state.designation,
    state.status,
    state.salaryMin,
    state.salaryMax,
    state.joiningDateStart,
    state.joiningDateEnd,
  ];
  return values.filter((v) => String(v).trim() !== '').length;
}

function updateActiveFilterBadge() {
  const badge = document.getElementById('active-filter-badge');
  const clearBtn = document.getElementById('clear-filters-btn');
  const count = getActiveFilterCount();

  if (badge) {
    if (count > 0) {
      badge.textContent = `${count} active`;
      badge.classList.remove('d-none');
    } else {
      badge.classList.add('d-none');
    }
  }
  if (clearBtn) {
    clearBtn.disabled = count === 0;
  }
}

function buildEmployeeQueryParams() {
  const params = new URLSearchParams();
  params.set('page', String(state.page));
  params.set('page_size', String(state.pageSize));
  if (state.search) params.set('search', state.search);
  if (state.department) params.set('department', state.department);
  if (state.designation) params.set('designation', state.designation);
  if (state.status) params.set('status', state.status);
  if (state.salaryMin) params.set('salary_min', state.salaryMin);
  if (state.salaryMax) params.set('salary_max', state.salaryMax);
  if (state.joiningDateStart) params.set('joining_date_start', state.joiningDateStart);
  if (state.joiningDateEnd) params.set('joining_date_end', state.joiningDateEnd);
  if (state.ordering) params.set('ordering', state.ordering);
  return params.toString();
}

function renderUserHeader(user) {
  const nameEl = document.getElementById('header-user-name');
  const roleEl = document.getElementById('header-user-role');
  const avatarEl = document.getElementById('header-user-avatar');
  const addBtn = document.getElementById('open-add-modal-btn');

  if (nameEl) nameEl.textContent = user.full_name || user.email;
  if (roleEl) roleEl.textContent = user.role_display || user.role;
  if (avatarEl) {
    const source = (user.full_name || user.email || 'U').trim();
    avatarEl.textContent = source.charAt(0).toUpperCase();
  }
  if (addBtn) {
    addBtn.classList.toggle('d-none', !user.can_write_employees);
  }
}

function populateSelectAndDatalist(selectEl, datalistEl, items, defaultLabel, currentValue) {
  if (selectEl) {
    selectEl.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = defaultLabel;
    selectEl.appendChild(allOpt);

    items.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item;
      opt.textContent = item;
      if (item === currentValue) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  if (datalistEl) {
    datalistEl.innerHTML = '';
    items.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item;
      datalistEl.appendChild(opt);
    });
  }
}

async function loadMeta() {
  try {
    const meta = await apiRequest('/api/employees/meta/');
    const summary = meta.summary || {};

    const totalEl = document.getElementById('stat-total');
    const activeEl = document.getElementById('stat-active');
    const onLeaveEl = document.getElementById('stat-on-leave');
    const inactiveEl = document.getElementById('stat-inactive');

    if (totalEl) totalEl.textContent = summary.total ?? 0;
    if (activeEl) activeEl.textContent = summary.active ?? 0;
    if (onLeaveEl) onLeaveEl.textContent = summary.on_leave ?? 0;
    if (inactiveEl) inactiveEl.textContent = summary.inactive ?? 0;

    populateSelectAndDatalist(
      document.getElementById('filter-department'),
      document.getElementById('department-options'),
      meta.departments || [],
      'All Departments',
      state.department
    );
    populateSelectAndDatalist(
      document.getElementById('filter-designation'),
      document.getElementById('designation-options'),
      meta.designations || [],
      'All Designations',
      state.designation
    );
  } catch (err) {
    if (err.status !== 401) {
      showToast('Failed to load directory metadata.', 'error');
    }
  }
}

function createCell(text, className = '') {
  const td = document.createElement('td');
  if (className) td.className = className;
  td.textContent = text;
  return td;
}

function renderEmployeesTable(data) {
  const tbody = document.getElementById('employees-tbody');
  const emptyState = document.getElementById('empty-state');
  const tableWrapper = document.getElementById('table-wrapper');
  const countLabel = document.getElementById('table-count-label');

  tbody.innerHTML = '';

  const results = data.results || [];
  const totalCount = data.total_count ?? 0;
  const currentPage = data.current_page ?? 1;
  const pageSize = data.page_size ?? state.pageSize;

  if (totalCount === 0) {
    if (countLabel) countLabel.textContent = 'Showing 0 of 0 employees';
    tableWrapper.classList.add('d-none');
    emptyState.classList.remove('d-none');
  } else {
    const startIdx = (currentPage - 1) * pageSize + 1;
    const endIdx = Math.min(currentPage * pageSize, totalCount);
    if (countLabel) {
      countLabel.textContent = `Showing ${startIdx}–${endIdx} of ${totalCount} employee${totalCount === 1 ? '' : 's'}`;
    }
    tableWrapper.classList.remove('d-none');
    emptyState.classList.add('d-none');

    const canWrite = Boolean(state.user && state.user.can_write_employees);

    results.forEach((emp) => {
      const tr = document.createElement('tr');

      const idTd = document.createElement('td');
      const code = document.createElement('code');
      code.textContent = emp.employee_id;
      idTd.appendChild(code);
      tr.appendChild(idTd);

      tr.appendChild(createCell(emp.full_name, 'fw-semibold'));
      tr.appendChild(createCell(emp.email));
      tr.appendChild(createCell(emp.phone, 'text-nowrap'));
      tr.appendChild(createCell(emp.department));
      tr.appendChild(createCell(emp.designation));
      tr.appendChild(createCell(formatCurrency(emp.salary), 'fw-semibold text-nowrap'));
      tr.appendChild(createCell(emp.joining_date, 'text-nowrap'));

      const statusTd = document.createElement('td');
      const badge = document.createElement('span');
      const badgeTone = STATUS_BADGE_MAP[emp.status] || 'text-bg-secondary';
      badge.className = `badge rounded-pill ${badgeTone}`;
      badge.textContent = emp.status_display || emp.status;
      statusTd.appendChild(badge);
      tr.appendChild(statusTd);

      const actionTd = document.createElement('td');
      actionTd.className = 'text-end text-nowrap';
      if (canWrite) {
        const actionsWrap = document.createElement('div');
        actionsWrap.className = 'd-inline-flex gap-1';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-outline-primary btn-sm';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => openEditModal(emp.id));

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'btn btn-outline-danger btn-sm';
        deleteBtn.textContent = 'Delete';
        deleteBtn.addEventListener('click', () => openDeleteModal(emp));

        actionsWrap.appendChild(editBtn);
        actionsWrap.appendChild(deleteBtn);
        actionTd.appendChild(actionsWrap);
      } else {
        actionTd.textContent = 'View only';
        actionTd.classList.add('text-body-secondary', 'small');
      }
      tr.appendChild(actionTd);

      tbody.appendChild(tr);
    });
  }

  renderPagination(data);
}

function getPageItems(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('...');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push('...');
  pages.push(total);
  return pages;
}

function createPageItem(label, disabled, active, onClick) {
  const li = document.createElement('li');
  li.className = `page-item${disabled ? ' disabled' : ''}${active ? ' active' : ''}`;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'page-link';
  btn.textContent = label;
  if (disabled) btn.disabled = true;
  if (onClick && !disabled && !active) {
    btn.addEventListener('click', onClick);
  }
  li.appendChild(btn);
  return li;
}

function renderPagination(data) {
  const controls = document.getElementById('pagination-controls');
  const pageSummary = document.getElementById('pagination-page-summary');
  const totalPages = Math.max(1, data.total_pages || 1);
  const currentPage = data.current_page || 1;

  if (pageSummary) {
    pageSummary.textContent = `Page ${currentPage} of ${totalPages}`;
  }

  controls.innerHTML = '';

  controls.appendChild(
    createPageItem('Previous', !data.has_previous, false, () => {
      if (state.page > 1) {
        state.page -= 1;
        loadEmployees();
      }
    })
  );

  getPageItems(currentPage, totalPages).forEach((item) => {
    if (item === '...') {
      controls.appendChild(createPageItem('…', true, false, null));
      return;
    }

    controls.appendChild(
      createPageItem(String(item), false, item === currentPage, () => {
        state.page = item;
        loadEmployees();
      })
    );
  });

  controls.appendChild(
    createPageItem('Next', !data.has_next, false, () => {
      if (data.has_next) {
        state.page += 1;
        loadEmployees();
      }
    })
  );
}

async function loadEmployees() {
  updateActiveFilterBadge();

  if (
    state.salaryMin &&
    state.salaryMax &&
    Number(state.salaryMin) > Number(state.salaryMax)
  ) {
    showToast('Minimum salary cannot exceed maximum salary.', 'error');
    return;
  }

  if (
    state.joiningDateStart &&
    state.joiningDateEnd &&
    state.joiningDateStart > state.joiningDateEnd
  ) {
    showToast('Joining start date cannot be after end date.', 'error');
    return;
  }

  const query = buildEmployeeQueryParams();
  try {
    const data = await apiRequest(`/api/employees?${query}`);
    state.lastTotalOnPage = (data.results || []).length;
    renderEmployeesTable(data);
  } catch (err) {
    if (err.status === 404 && state.page > 1) {
      state.page = 1;
      loadEmployees();
      return;
    }
    if (err.status !== 401) {
      const msg = err.data?.detail || 'Failed to load employees.';
      showToast(msg, 'error');
    }
  }
}

function updateSortIndicators() {
  document.querySelectorAll('th[data-sort]').forEach((th) => {
    const field = th.getAttribute('data-sort');
    const indicator = th.querySelector('.sort-indicator');
    if (!indicator) return;
    if (state.ordering === field) {
      indicator.textContent = '▲';
    } else if (state.ordering === `-${field}`) {
      indicator.textContent = '▼';
    } else {
      indicator.textContent = '⇅';
    }
  });
}

function clearAllFilters() {
  state.search = '';
  state.department = '';
  state.designation = '';
  state.status = '';
  state.salaryMin = '';
  state.salaryMax = '';
  state.joiningDateStart = '';
  state.joiningDateEnd = '';
  state.page = 1;

  document.getElementById('search-input').value = '';
  document.getElementById('filter-department').value = '';
  document.getElementById('filter-designation').value = '';
  document.getElementById('filter-status').value = '';
  document.getElementById('filter-salary-min').value = '';
  document.getElementById('filter-salary-max').value = '';
  document.getElementById('filter-date-start').value = '';
  document.getElementById('filter-date-end').value = '';

  loadEmployees();
}

function openAddModal() {
  state.editingId = null;
  const form = document.getElementById('employee-form');
  const title = document.getElementById('employee-modal-title');
  const submitBtn = document.getElementById('employee-submit-btn');
  const banner = document.getElementById('employee-form-banner');

  form.reset();
  form.status.value = 'Active';
  clearFormErrors(form, banner);
  title.textContent = 'Add Employee';
  submitBtn.textContent = 'Save Employee';
  getEmployeeModal().show();
  setTimeout(() => form.employee_id.focus(), 150);
}

async function openEditModal(employeeId) {
  state.editingId = employeeId;
  const form = document.getElementById('employee-form');
  const title = document.getElementById('employee-modal-title');
  const submitBtn = document.getElementById('employee-submit-btn');
  const banner = document.getElementById('employee-form-banner');

  form.reset();
  clearFormErrors(form, banner);
  title.textContent = 'Edit Employee';
  submitBtn.textContent = 'Update Employee';
  submitBtn.disabled = true;
  getEmployeeModal().show();

  try {
    const emp = await apiRequest(`/api/employees/${employeeId}`);
    form.employee_id.value = emp.employee_id || '';
    form.full_name.value = emp.full_name || '';
    form.email.value = emp.email || '';
    form.phone.value = emp.phone || '';
    form.department.value = emp.department || '';
    form.designation.value = emp.designation || '';
    form.salary.value = emp.salary ?? '';
    form.joining_date.value = emp.joining_date || '';
    form.status.value = emp.status || 'Active';
  } catch (err) {
    getEmployeeModal().hide();
    if (err.status !== 401) {
      showToast('Could not load employee details for editing.', 'error');
    }
  } finally {
    submitBtn.disabled = false;
  }
}

function validateEmployeeFormClient(form) {
  let valid = true;

  const employeeId = form.employee_id.value.trim();
  const fullName = form.full_name.value.trim();
  const email = form.email.value.trim();
  const phone = form.phone.value.trim();
  const department = form.department.value.trim();
  const designation = form.designation.value.trim();
  const salaryRaw = form.salary.value.trim();
  const joiningDate = form.joining_date.value.trim();
  const statusVal = form.status.value;

  if (!EMP_ID_REGEX.test(employeeId)) {
    setFieldError(
      form,
      'employee_id',
      'Use 2-32 characters: letters, numbers, hyphens, or underscores.'
    );
    valid = false;
  }

  if (fullName.length < 2) {
    setFieldError(form, 'full_name', 'Full name must be at least 2 characters.');
    valid = false;
  }

  if (!EMAIL_REGEX.test(email)) {
    setFieldError(form, 'email', 'Enter a valid email address.');
    valid = false;
  }

  const digitsCount = phone.replace(/\D/g, '').length;
  if (!PHONE_REGEX.test(phone) || digitsCount < 7 || digitsCount > 15) {
    setFieldError(form, 'phone', 'Enter a valid phone number (7-15 digits).');
    valid = false;
  }

  if (department.length < 2) {
    setFieldError(form, 'department', 'Department is required (min 2 characters).');
    valid = false;
  }

  if (designation.length < 2) {
    setFieldError(form, 'designation', 'Designation is required (min 2 characters).');
    valid = false;
  }

  const salaryNum = Number(salaryRaw);
  if (salaryRaw === '' || Number.isNaN(salaryNum) || salaryNum < 0) {
    setFieldError(form, 'salary', 'Enter a valid non-negative salary.');
    valid = false;
  }

  if (!joiningDate || joiningDate < '1950-01-01') {
    setFieldError(form, 'joining_date', 'Enter a valid joining date (1950-01-01 or later).');
    valid = false;
  }

  if (!['Active', 'OnLeave', 'Inactive'].includes(statusVal)) {
    setFieldError(form, 'status', 'Select a valid status.');
    valid = false;
  }

  return valid;
}

async function handleEmployeeSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const banner = document.getElementById('employee-form-banner');
  const submitBtn = document.getElementById('employee-submit-btn');

  clearFormErrors(form, banner);
  if (!validateEmployeeFormClient(form)) return;

  const payload = {
    employee_id: form.employee_id.value.trim(),
    full_name: form.full_name.value.trim(),
    email: form.email.value.trim(),
    phone: form.phone.value.trim(),
    department: form.department.value.trim(),
    designation: form.designation.value.trim(),
    salary: Number(form.salary.value).toFixed(2),
    joining_date: form.joining_date.value,
    status: form.status.value,
  };

  const isEditing = Boolean(state.editingId);
  const url = isEditing ? `/api/employees/${state.editingId}` : '/api/employees';
  const method = isEditing ? 'PUT' : 'POST';

  submitBtn.disabled = true;
  submitBtn.textContent = isEditing ? 'Updating...' : 'Saving...';

  try {
    await apiRequest(url, { method, body: payload });
    getEmployeeModal().hide();
    state.editingId = null;
    showToast(
      isEditing ? 'Employee updated successfully.' : 'Employee added successfully.',
      'success'
    );
    await Promise.all([loadMeta(), loadEmployees()]);
  } catch (err) {
    if (err.status !== 401) {
      applyServerErrors(form, err.data, banner);
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = isEditing ? 'Update Employee' : 'Save Employee';
  }
}

function openDeleteModal(employee) {
  state.deletingId = employee.id;
  const targetLabel = document.getElementById('delete-target-label');
  targetLabel.textContent = `${employee.full_name} (${employee.employee_id})`;
  getDeleteModal().show();
}

async function confirmDeleteEmployee() {
  if (!state.deletingId) return;
  const btn = document.getElementById('confirm-delete-btn');
  btn.disabled = true;
  btn.textContent = 'Deleting...';

  try {
    await apiRequest(`/api/employees/${state.deletingId}`, { method: 'DELETE' });
    getDeleteModal().hide();
    state.deletingId = null;
    showToast('Employee deleted.', 'success');
    if (state.lastTotalOnPage <= 1 && state.page > 1) {
      state.page -= 1;
    }
    await Promise.all([loadMeta(), loadEmployees()]);
  } catch (err) {
    if (err.status !== 401) {
      showToast(err.data?.detail || 'Failed to delete employee.', 'error');
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Delete Employee';
  }
}

async function handleLogout() {
  try {
    await apiRequest('/api/auth/logout/', { method: 'POST', redirectOn401: false });
  } catch {
    // Proceed to clear local session even if token was already expired.
  } finally {
    clearSession();
    window.location.href = '/login/';
  }
}

function bindDashboardEvents() {
  const searchInput = document.getElementById('search-input');
  const deptSelect = document.getElementById('filter-department');
  const desigSelect = document.getElementById('filter-designation');
  const statusSelect = document.getElementById('filter-status');
  const salaryMinInput = document.getElementById('filter-salary-min');
  const salaryMaxInput = document.getElementById('filter-salary-max');
  const dateStartInput = document.getElementById('filter-date-start');
  const dateEndInput = document.getElementById('filter-date-end');
  const pageSizeSelect = document.getElementById('page-size-select');

  const triggerFilterReload = () => {
    state.page = 1;
    loadEmployees();
  };

  const debouncedReload = debounce(triggerFilterReload, 280);

  searchInput.addEventListener('input', (e) => {
    state.search = e.target.value.trim();
    debouncedReload();
  });

  deptSelect.addEventListener('change', (e) => {
    state.department = e.target.value;
    triggerFilterReload();
  });

  desigSelect.addEventListener('change', (e) => {
    state.designation = e.target.value;
    triggerFilterReload();
  });

  statusSelect.addEventListener('change', (e) => {
    state.status = e.target.value;
    triggerFilterReload();
  });

  salaryMinInput.addEventListener('input', (e) => {
    state.salaryMin = e.target.value.trim();
    debouncedReload();
  });

  salaryMaxInput.addEventListener('input', (e) => {
    state.salaryMax = e.target.value.trim();
    debouncedReload();
  });

  dateStartInput.addEventListener('change', (e) => {
    state.joiningDateStart = e.target.value;
    triggerFilterReload();
  });

  dateEndInput.addEventListener('change', (e) => {
    state.joiningDateEnd = e.target.value;
    triggerFilterReload();
  });

  pageSizeSelect.addEventListener('change', (e) => {
    state.pageSize = Number(e.target.value) || 10;
    state.page = 1;
    loadEmployees();
  });

  document.getElementById('clear-filters-btn').addEventListener('click', clearAllFilters);
  document.getElementById('empty-reset-btn').addEventListener('click', clearAllFilters);

  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const field = th.getAttribute('data-sort');
      state.ordering = state.ordering === field ? `-${field}` : field;
      state.page = 1;
      updateSortIndicators();
      loadEmployees();
    });
  });

  document.getElementById('open-add-modal-btn').addEventListener('click', openAddModal);
  document.getElementById('employee-form').addEventListener('submit', handleEmployeeSubmit);
  document.getElementById('confirm-delete-btn').addEventListener('click', confirmDeleteEmployee);
  document.getElementById('logout-btn').addEventListener('click', handleLogout);
}

async function initDashboard() {
  if (!document.getElementById('employees-tbody')) return;

  try {
    const me = await apiRequest('/api/auth/me');
    state.user = me;
    setSession(null, me);
    renderUserHeader(me);
  } catch {
    return;
  }

  bindDashboardEvents();
  updateSortIndicators();
  await Promise.all([loadMeta(), loadEmployees()]);
}

document.addEventListener('DOMContentLoaded', initDashboard);
