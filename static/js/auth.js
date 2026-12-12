import {
  apiRequest,
  applyServerErrors,
  clearFormErrors,
  setFieldError,
  setSession,
} from './api.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function setupPasswordToggles() {
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-password');
      const input = document.getElementById(targetId);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? 'Hide' : 'Show';
    });
  });
}

function getSafeNextUrl() {
  const params = new URLSearchParams(window.location.search);
  const next = params.get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  return '/employees/';
}

function initLoginPage() {
  const form = document.getElementById('login-form');
  if (!form) return;

  const banner = document.getElementById('login-banner');
  const infoBanner = document.getElementById('login-info-banner');
  const submitBtn = document.getElementById('login-submit');

  const params = new URLSearchParams(window.location.search);
  if (params.get('registered') === '1' && infoBanner) {
    infoBanner.textContent = 'Account created successfully. Please sign in with your credentials.';
    infoBanner.className = 'alert alert-success';
  } else if (params.get('expired') === '1' && infoBanner) {
    infoBanner.textContent = 'Your session expired or was revoked. Please sign in again.';
    infoBanner.className = 'alert alert-info';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form, banner);

    const email = form.email.value.trim();
    const password = form.password.value;
    let hasErrors = false;

    if (!email || !EMAIL_REGEX.test(email)) {
      setFieldError(form, 'email', 'Enter a valid email address.');
      hasErrors = true;
    }
    if (!password) {
      setFieldError(form, 'password', 'Password is required.');
      hasErrors = true;
    }

    if (hasErrors) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        redirectOn401: false,
      });
      setSession(data.token, data.user);
      window.location.href = getSafeNextUrl();
    } catch (err) {
      applyServerErrors(form, err.data, banner);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });
}

function initRegisterPage() {
  const form = document.getElementById('register-form');
  if (!form) return;

  const banner = document.getElementById('register-banner');
  const submitBtn = document.getElementById('register-submit');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form, banner);

    const fullName = form.full_name.value.trim();
    const email = form.email.value.trim();
    const role = form.role.value;
    const password = form.password.value;
    const confirmPassword = form.confirm_password.value;

    let hasErrors = false;

    if (fullName.length < 2) {
      setFieldError(form, 'full_name', 'Full name must be at least 2 characters.');
      hasErrors = true;
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      setFieldError(form, 'email', 'Enter a valid email address.');
      hasErrors = true;
    }
    if (password.length < 8) {
      setFieldError(form, 'password', 'Password must be at least 8 characters long.');
      hasErrors = true;
    }
    if (confirmPassword !== password) {
      setFieldError(form, 'confirm_password', 'Passwords do not match.');
      hasErrors = true;
    }

    if (hasErrors) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';

    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          full_name: fullName,
          email,
          role,
          password,
          confirm_password: confirmPassword,
        },
        redirectOn401: false,
      });
      window.location.href = '/login/?registered=1';
    } catch (err) {
      applyServerErrors(form, err.data, banner);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupPasswordToggles();
  initLoginPage();
  initRegisterPage();
});
