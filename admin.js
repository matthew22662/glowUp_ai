const loginView = document.getElementById("adminLoginView");
const adminApp = document.getElementById("adminApp");
const loginResult = document.getElementById("adminLoginResult");
const addUserResult = document.getElementById("addUserResult");
const usersBody = document.getElementById("usersBody");

function today() {
  return new Date().toISOString().slice(0, 10);
}
document.getElementById("startDate").value = today();

function showLogin() {
  loginView.classList.remove("hidden");
  adminApp.classList.add("hidden");
}

function showApp() {
  loginView.classList.add("hidden");
  adminApp.classList.remove("hidden");
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Ошибка запроса.");
    error.status = response.status;
    throw error;
  }
  return data;
}

async function checkSession() {
  try {
    await api("/api/admin/session");
    showApp();
    await Promise.all([loadUsers(), loadSystemStatus()]);
  } catch {
    showLogin();
  }
}

document.getElementById("adminLoginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  loginResult.innerHTML = '<div class="status warn">Проверяем данные…</div>';
  try {
    await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("adminEmail").value.trim(),
        password: document.getElementById("adminPassword").value
      })
    });
    document.getElementById("adminPassword").value = "";
    showApp();
    await Promise.all([loadUsers(), loadSystemStatus()]);
  } catch (error) {
    loginResult.innerHTML = `<div class="status bad">${escapeHtml(error.message)}</div>`;
  }
});

document.getElementById("adminLogout").addEventListener("click", async () => {
  await api("/api/admin/logout", { method: "POST" });
  showLogin();
});

document.getElementById("refreshUsers").addEventListener("click", async () => {
  await Promise.all([loadUsers(), loadSystemStatus()]);
});

document.getElementById("generateCode").addEventListener("click", () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const code = Array.from(crypto.getRandomValues(new Uint8Array(8)),
    (byte) => alphabet[byte % alphabet.length]).join("");
  document.getElementById("accessCode").value = code;
});

document.getElementById("addUserForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  addUserResult.innerHTML = '<div class="status warn">Сохраняем пользователя…</div>';
  const submitButton = event.currentTarget.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  try {
    const data = await api("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("email").value.trim(),
        name: document.getElementById("name").value.trim(),
        planDays: Number(document.getElementById("planDays").value),
        startDate: document.getElementById("startDate").value,
        accessCode: document.getElementById("accessCode").value.trim()
      })
    });

    const credentials =
      `GlowUp AI\nEmail: ${data.user.email}\nПароль/код: ${data.accessCode}\n` +
      `Доступ до: ${new Date(data.user.expires_at + "T00:00:00").toLocaleDateString("ru-RU")}`;

    addUserResult.innerHTML = `
      <div class="status ok">
        <b>Доступ открыт.</b><br>
        Email: ${escapeHtml(data.user.email)}<br>
        Пароль/код: <b>${escapeHtml(data.accessCode)}</b><br>
        <button class="btn2" id="copyCredentials" type="button" style="margin-top:10px">Скопировать данные</button>
      </div>`;

    document.getElementById("copyCredentials").addEventListener("click", async () => {
      await navigator.clipboard.writeText(credentials);
      document.getElementById("copyCredentials").textContent = "Скопировано ✓";
    });

    document.getElementById("email").value = "";
    document.getElementById("name").value = "";
    document.getElementById("accessCode").value = "";
    await loadUsers();
  } catch (error) {
    if (error.status === 401) showLogin();
    addUserResult.innerHTML = `<div class="status bad">${escapeHtml(error.message)}</div>`;
  } finally {
    submitButton.disabled = false;
  }
});

async function loadSystemStatus() {
  try {
    const status = await api("/api/status");
    const box = document.getElementById("systemStatus");
    const db = status.persistentDatabase
      ? '<span class="pill active">База подключена</span>'
      : '<span class="pill expired">Временная база</span>';
    const ai = status.aiEnabled
      ? '<span class="pill active">AI подключён</span>'
      : '<span class="pill expired">AI не подключён</span>';
    box.innerHTML = `${db} ${ai}`;
  } catch {}
}

async function loadUsers() {
  try {
    const data = await api("/api/admin/users");
    renderUsers(data.users);
  } catch (error) {
    if (error.status === 401) showLogin();
  }
}

function renderUsers(users) {
  document.getElementById("countLabel").textContent = `${users.length} пользователей`;
  if (!users.length) {
    usersBody.innerHTML = '<tr><td colspan="7" class="muted">Пользователей пока нет.</td></tr>';
    return;
  }

  const now = new Date();
  usersBody.innerHTML = users.map((user) => {
    const expiry = new Date(user.expires_at + "T23:59:59");
    const active = user.status === "active" && expiry >= now;
    const progress = user.has_analysis
      ? '<span class="pill active">Анализ готов</span>'
      : user.has_profile
        ? '<span class="pill active">Анкета</span>'
        : '<span class="muted">Не начат</span>';
    return `
      <tr>
        <td><b>${escapeHtml(user.email)}</b></td>
        <td>${escapeHtml(user.name || "—")}</td>
        <td>${user.plan_days} дней</td>
        <td>${expiry.toLocaleDateString("ru-RU")}</td>
        <td><span class="pill ${active ? "active" : "expired"}">${active ? "Активен" : "Истёк/закрыт"}</span></td>
        <td>${progress}</td>
        <td>
          <div class="rowactions">
            <button data-action="extend" data-id="${user.id}">+30</button>
            <button data-action="reset" data-id="${user.id}">Новый пароль</button>
            <button data-action="toggle" data-id="${user.id}">${user.status === "active" ? "Закрыть" : "Открыть"}</button>
            <button data-action="delete" data-id="${user.id}">Удалить</button>
          </div>
        </td>
      </tr>`;
  }).join("");
}

usersBody.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;

  try {
    if (action === "extend") {
      await api(`/api/admin/users/${id}/extend`, {
        method: "POST",
        body: JSON.stringify({ days: 30 })
      });
    } else if (action === "toggle") {
      await api(`/api/admin/users/${id}/toggle`, { method: "POST" });
    } else if (action === "reset") {
      const custom = prompt("Введите новый пароль/код (минимум 6 символов) или оставьте пустым для автоматического:", "") ?? null;
      if (custom === null) return;
      const data = await api(`/api/admin/users/${id}/reset-code`, {
        method: "POST",
        body: JSON.stringify({ accessCode: custom.trim() })
      });
      await navigator.clipboard.writeText(`Email: ${data.user.email}\nНовый пароль/код: ${data.accessCode}`);
      alert(`Новый пароль/код: ${data.accessCode}\nДанные скопированы.`);
    } else if (action === "delete") {
      if (!confirm("Удалить пользователя?")) return;
      await api(`/api/admin/users/${id}`, { method: "DELETE" });
    }
    await loadUsers();
  } catch (error) {
    alert(error.message);
  }
});

checkSession();
