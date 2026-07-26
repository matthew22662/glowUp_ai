function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function loadCabinet() {
  const loading = document.getElementById("dashboardLoading");
  const content = document.getElementById("dashboardContent");

  try {
    const [meResponse, statusResponse] = await Promise.all([
      fetch("/api/me", { credentials: "same-origin", cache: "no-store" }),
      fetch("/api/status", { credentials: "same-origin", cache: "no-store" })
    ]);

    const data = await meResponse.json().catch(() => ({}));
    if (!meResponse.ok) throw new Error(data.error || "Доступ не найден.");

    const status = await statusResponse.json().catch(() => ({}));
    const user = data.user;
    const start = new Date(user.start_date + "T00:00:00");
    const expiry = new Date(user.expires_at + "T23:59:59");
    const now = new Date();
    const daysLeft = Math.max(0, Math.ceil((expiry - now) / 86400000));
    const percent = Math.max(0, Math.min(100, Math.round(daysLeft / user.plan_days * 100)));

    document.getElementById("welcome").textContent =
      user.name ? `${user.name}, добро пожаловать` : "Добро пожаловать";
    document.getElementById("accessInfo").textContent =
      `${user.email} · доступ до ${expiry.toLocaleDateString("ru-RU")}`;
    document.getElementById("daysLeft").textContent = daysLeft;
    document.getElementById("accessBar").style.width = `${percent}%`;
    document.getElementById("periodText").textContent =
      `Тариф: ${user.plan_days} дней · начало ${start.toLocaleDateString("ru-RU")}`;

    const analysisCta = document.getElementById("analysisCta");
    if (user.hasAnalysis) {
      analysisCta.textContent = "Открыть последний анализ";
      analysisCta.href = "/onboarding#analysisSection";
      document.getElementById("analysisProgress").innerHTML =
        '<span class="pill active">Анализ готов</span><p class="muted">Результат сохранён в вашем кабинете.</p>';
    } else if (user.hasProfile) {
      analysisCta.textContent = "Продолжить анализ";
      document.getElementById("analysisProgress").innerHTML =
        '<span class="pill active">Анкета сохранена</span><p class="muted">Осталось загрузить фотографию и запустить анализ.</p>';
    } else {
      analysisCta.textContent = "Начать анализ";
      document.getElementById("analysisProgress").innerHTML =
        '<span class="pill expired">Не начат</span><p class="muted">Заполните анкету и загрузите фотографию.</p>';
    }

    const aiStatus = document.getElementById("aiStatus");
    if (status.aiEnabled) {
      aiStatus.className = "status ok";
      aiStatus.textContent = "AI-анализ подключён и готов к работе.";
    } else {
      aiStatus.className = "status warn";
      aiStatus.textContent = "AI-анализ пока не подключён: владельцу сайта нужно добавить OPENAI_API_KEY в Render.";
    }

    const dbStatus = document.getElementById("dbStatus");
    if (status.persistentDatabase) {
      dbStatus.className = "status ok";
      dbStatus.textContent = "Общая база данных подключена. Данные сохраняются после перезапуска.";
    } else {
      dbStatus.className = "status bad";
      dbStatus.textContent = "Работает временная база. После перезапуска данные могут исчезнуть.";
    }

    loading.classList.add("hidden");
    content.classList.remove("hidden");
  } catch (error) {
    loading.className = "status bad";
    loading.innerHTML =
      `${escapeHtml(error.message)}<br><br><a class="btn2" href="/#login">Вернуться ко входу</a>`;
  }
}

document.getElementById("logout").addEventListener("click", async () => {
  await fetch("/api/user/logout", {
    method: "POST",
    credentials: "same-origin"
  });
  window.location.replace("/");
});

loadCabinet();
