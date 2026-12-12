const TOKEN_STORAGE_KEY = 'ems_auth_token';
const USER_STORAGE_KEY = 'ems_current_user';

export function getToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser() {
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setSession(token, user) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  }
}

export function clearSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export async function apiRequest(url, options = {}) {
  const {
    method = 'GET',
    body = null,
    redirectOn401 = true,
    headers: customHeaders = {},
  } = options;

  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const fetchOptions = {
    method,
    headers,
    credentials: 'same-origin',
  };

  if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }

  const response = await fetch(url, fetchOptions);

  if (response.status === 401 && redirectOn401) {
    clearSession();
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login/?expired=1&next=${next}`;
    throw { status: 401, data: { detail: 'Authentication required.' } };
  }

  let data = null;
  if (response.status !== 204) {
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = text ? { detail: text } : null;
    }
  }

  if (!response.ok) {
    throw { status: response.status, data: data || { detail: 'Request failed.' } };
  }

  return data;
}

export function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const bgClass =
    type === 'error' ? 'text-bg-danger' : type === 'info' ? 'text-bg-dark' : 'text-bg-success';

  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center ${bgClass} border-0`;
  toastEl.setAttribute('role', 'alert');

  const wrapper = document.createElement('div');
  wrapper.className = 'd-flex';

  const body = document.createElement('div');
  body.className = 'toast-body';
  body.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn-close btn-close-white me-2 m-auto';
  closeBtn.setAttribute('data-bs-dismiss', 'toast');
  closeBtn.setAttribute('aria-label', 'Close');

  wrapper.appendChild(body);
  wrapper.appendChild(closeBtn);
  toastEl.appendChild(wrapper);
  container.appendChild(toastEl);

  if (window.bootstrap?.Toast) {
    const bsToast = new window.bootstrap.Toast(toastEl, { delay: 3500 });
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    bsToast.show();
  } else {
    toastEl.classList.add('show');
    setTimeout(() => toastEl.remove(), 3500);
  }
}

export function setFieldError(form, fieldName, message) {
  const input = form.querySelector(`[name="${fieldName}"]`);
  const errorEl = form.querySelector(`[data-error-for="${fieldName}"]`);
  if (input) {
    input.classList.toggle('is-invalid', Boolean(message));
  }
  if (errorEl) {
    errorEl.textContent = message || '';
  }
}

export function clearFormErrors(form, bannerEl = null) {
  form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
  form.querySelectorAll('.invalid-feedback').forEach((el) => {
    el.textContent = '';
  });
  if (bannerEl) {
    bannerEl.classList.add('d-none');
    bannerEl.textContent = '';
  }
}

export function applyServerErrors(form, errorData, bannerEl = null) {
  if (!errorData || typeof errorData !== 'object') {
    if (bannerEl) {
      bannerEl.textContent = 'An unexpected error occurred. Please try again.';
      bannerEl.classList.remove('d-none');
    }
    return;
  }

  const nonFieldMessages = [];
  Object.entries(errorData).forEach(([key, value]) => {
    const msg = Array.isArray(value) ? value.join(' ') : String(value);
    const hasField = form.querySelector(`[data-error-for="${key}"]`);
    if (hasField) {
      setFieldError(form, key, msg);
    } else {
      nonFieldMessages.push(msg);
    }
  });

  if (nonFieldMessages.length > 0 && bannerEl) {
    bannerEl.textContent = nonFieldMessages.join(' ');
    bannerEl.classList.remove('d-none');
  }
}
