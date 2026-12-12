# Employee Management System

A full-stack web application for managing employee records with secure user authentication, role-based access control, full CRUD operations, multi-field search, compound filtering, and server-side pagination.

## Tech Stack

- **Backend:** Python, Django, Django REST Framework
- **Database:** SQLite3
- **Frontend:** HTML, Bootstrap 5, JavaScript
- **Security:** Argon2 & bcrypt password hashing, revocable expiring token authentication

## Features

1. **User Registration & Password Security**
   - Users can sign up with their full name, unique email address, role (`HR Manager` or `Viewer`), and password.
   - Passwords are validated and hashed using Argon2 (with bcrypt configured as a fallback). Plain-text passwords are never stored.
   - Duplicate email addresses are rejected case-insensitively.

2. **Login, Logout & Route Protection**
   - Login issues a cryptographic authentication token (returned in the JSON response and stored in an `HttpOnly` cookie).
   - Unauthenticated requests to protected API endpoints return `401 Unauthorized`.
   - Unauthenticated requests to protected frontend pages (`/` and `/employees/`) redirect to `/login/`.
   - Logging out revokes the token in the database and clears the session cookie.
   - `HR Manager` and `Admin` roles can create, edit, and delete employee records, while `Viewer` accounts have read-only access.

3. **Employee CRUD & Validation**
   - Supports adding, viewing, editing (with a pre-filled form), and deleting employees across nine required fields:
     - `employee_id`
     - `full_name`
     - `email`
     - `phone`
     - `department`
     - `designation`
     - `salary`
     - `joining_date`
     - `status` (`Active`, `OnLeave`, `Inactive`)
   - Enforces both client-side and server-side validation, including case-insensitive rejection of duplicate `employee_id` and `email` values.

4. **Search, Compound Filtering & Pagination**
   - **Search:** Partial, case-insensitive search simultaneously across `full_name`, `email`, `employee_id`, and `phone`.
   - **Filters:** Filter by `department`, `designation`, `status`, salary range (`salary_min` to `salary_max`), and joining date range (`joining_date_start` to `joining_date_end`). All filters work together with search and pagination.
   - **Clear Filters:** Resets the search box and all active filter criteria back to page 1.
   - **Pagination:** Synchronized server-side pagination displaying the current page, configurable page size (`5`, `10`, `25`, `50`), and total record count.

## Project Structure

- `EmployeeManagementSystem/` — Django settings and root URL configuration
- `accounts/` — Custom `User` model, `AuthToken` model, Argon2/bcrypt config, role permissions, and auth API/page views
- `employees/` — `Employee` model, field validation serializers, search/filter query logic, pagination, CRUD views, and `seed_employees` management command
- `templates/` — HTML templates (`base.html`, `login.html`, `register.html`, `dashboard.html`)
- `static/` — Minimal CSS (`styles.css`) and JavaScript modules (`api.js`, `auth.js`, `employees.js`)

## Setup & Running Locally

Open a terminal inside the project directory (`EmployeeManagementSystem/` where `manage.py` is located):

1. **Activate the virtual environment (or create one and install dependencies):**

   ```powershell
   .\venv\Scripts\Activate
   pip install -r requirements.txt
   ```

2. **Apply database migrations:**

   ```powershell
   python manage.py migrate
   ```

3. **Start the development server:**

   ```powershell
   python manage.py runserver
   ```

   Open `http://127.0.0.1:8000/` in your browser.

## API Endpoints

### Authentication

- `POST /api/auth/register` — Register a new user account
- `POST /api/auth/login` — Authenticate and receive a token
- `POST /api/auth/logout/` — Revoke the current token and clear session cookie
- `GET /api/auth/me` — Retrieve the currently authenticated user's profile and role

### Employees

- `GET /api/employees` — List employees with search, filters, sorting, and pagination
- `POST /api/employees` — Create a new employee record
- `GET /api/employees/{id}` — Retrieve a single employee record
- `PUT /api/employees/{id}` — Update all fields of an employee record
- `PATCH /api/employees/{id}` — Partially update an employee record
- `DELETE /api/employees/{id}` — Delete an employee record
- `GET /api/employees/meta/` — Retrieve distinct departments, designations, statuses, and workforce counts
