const result = document.getElementById("loginResult");
const loginForm = document.getElementById("userLoginForm");
const loginButton = loginForm?.querySelector('button[type="submit"]');

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.querySelectorAll(".plan-contact").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();
    const plan = button.dataset.plan;
    const message =
      `Здравствуйте! Свяжитесь со мной для подключения GlowUp AI. ` +
      `Выбранный тариф: ${plan}. Мой email для доступа: `;
    window.location.href =
      `https://wa.me/79184943411?text=${encodeURIComponent(message)}`;
  });
});

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  result.innerHTML = '<div class="status warn">Проверяем доступ…</div>';
  loginButton.disabled = true;
  loginButton.textContent = "Входим…";

  const email = document.getElementById("userEmail").value.trim();
  const accessCode = document.getElementById("accessCode").value.trim();

  try {
    const response = await fetch("/api/user/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify({ email, accessCode })
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) throw new Error(data.error || "Не удалось войти.");

    const target = data.redirectTo || "/cabinet";
    result.innerHTML = `
      <div class="status ok">
        Доступ подтверждён. Открываем личный кабинет…<br>
        <a class="btn2" href="${escapeHtml(target)}" style="display:inline-block;margin-top:10px">Открыть вручную</a>
      </div>`;

    // replace() prevents returning to the login form with the Back button.
    window.location.replace(target);
  } catch (error) {
    result.innerHTML = `<div class="status bad">${escapeHtml(error.message)}</div>`;
    loginButton.disabled = false;
    loginButton.textContent = "Войти в кабинет";
  }
});

async function checkExistingSession() {
  try {
    const response = await fetch("/api/me", {
      credentials: "same-origin",
      cache: "no-store"
    });
    if (!response.ok) return;
    const data = await response.json();
    const name = data.user?.name ? `, ${escapeHtml(data.user.name)}` : "";
    result.innerHTML = `
      <div class="status ok">
        Вы уже вошли${name}.<br>
        <a class="btn" href="/cabinet" style="display:inline-block;margin-top:10px">Открыть личный кабинет</a>
      </div>`;
  } catch {}
}

checkExistingSession();
