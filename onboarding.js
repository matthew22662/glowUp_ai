const photoInput = document.getElementById("photo");
const uploadBox = document.getElementById("uploadBox");
const photoPreview = document.getElementById("photoPreview");
const profileResult = document.getElementById("profileResult");
const analysisStatus = document.getElementById("analysisStatus");
const analyzeButton = document.getElementById("analyzeButton");

photoInput.addEventListener("change", () => {
  const file = photoInput.files[0];
  if (!file) return;
  if (file.size > 6 * 1024 * 1024) {
    photoInput.value = "";
    analysisStatus.innerHTML = '<div class="status bad">Файл больше 6 МБ. Выберите фотографию меньшего размера.</div>';
    return;
  }
  photoPreview.src = URL.createObjectURL(file);
  uploadBox.classList.add("has-image");
});

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function profilePayload() {
  return {
    age: Number(document.getElementById("age").value),
    height: Number(document.getElementById("height").value) || null,
    weight: Number(document.getElementById("weight").value) || null,
    activity: document.getElementById("activity").value,
    availableMinutes: Number(document.getElementById("availableMinutes").value),
    goal: document.getElementById("goal").value,
    sleepHours: Number(document.getElementById("sleepHours").value) || null,
    notes: document.getElementById("notes").value.trim(),
    confirmedAdult: document.getElementById("confirmedAdult").checked,
    consentPhotoAnalysis: document.getElementById("consentPhotoAnalysis").checked
  };
}

async function jsonRequest(url, options = {}) {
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

function handleAuthError(error) {
  if (error.status === 401 || error.status === 403) {
    window.location.replace("/#login");
    return true;
  }
  return false;
}

document.getElementById("profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  profileResult.innerHTML = '<div class="status warn">Сохраняем анкету…</div>';
  try {
    await jsonRequest("/api/onboarding/profile", {
      method: "POST",
      body: JSON.stringify(profilePayload())
    });
    profileResult.innerHTML = '<div class="status ok">Анкета сохранена. Теперь можно запустить анализ.</div>';
  } catch (error) {
    if (handleAuthError(error)) return;
    profileResult.innerHTML = `<div class="status bad">${escapeHtml(error.message)}</div>`;
  }
});

analyzeButton.addEventListener("click", async () => {
  const file = photoInput.files[0];
  if (!file) {
    analysisStatus.innerHTML = '<div class="status bad">Сначала выберите фотографию.</div>';
    return;
  }

  analyzeButton.disabled = true;
  analyzeButton.textContent = "Анализируем…";
  analysisStatus.innerHTML = '<div class="status warn"><div class="spinner"></div>Анализируем фотографию и анкету. Это может занять до минуты…</div>';

  try {
    await jsonRequest("/api/onboarding/profile", {
      method: "POST",
      body: JSON.stringify(profilePayload())
    });

    const formData = new FormData();
    formData.append("photo", file);

    const response = await fetch("/api/analyze-photo", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      body: formData
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "Не удалось выполнить анализ.");
      error.status = response.status;
      throw error;
    }

    renderAnalysis(data.analysis);
    analysisStatus.innerHTML = '<div class="status ok">Анализ готов и сохранён в личном кабинете.</div>';
  } catch (error) {
    if (handleAuthError(error)) return;
    analysisStatus.innerHTML = `<div class="status bad">${escapeHtml(error.message)}</div>`;
  } finally {
    analyzeButton.disabled = false;
    analyzeButton.textContent = "Проанализировать фото";
  }
});

function renderAnalysis(analysis) {
  document.getElementById("analysisSection").classList.remove("hidden");
  document.getElementById("analysisSummary").textContent = analysis.summary || "";

  document.getElementById("presentationGrid").innerHTML =
    (analysis.presentation || []).map(item => `
      <article class="analysiscard">
        <h3>${escapeHtml(item.title || "")}</h3>
        <p class="muted">${escapeHtml(item.observation || "")}</p>
        <b>Что сделать:</b>
        <p>${escapeHtml(item.action || "")}</p>
      </article>`).join("");

  document.getElementById("photoTips").innerHTML =
    (analysis.photoTips || []).map(tip => `<div class="task">${escapeHtml(tip)}</div>`).join("");

  document.getElementById("first7Days").innerHTML =
    (analysis.plan?.first7Days || []).map(day => `
      <div class="daycard">
        <b>День ${Number(day.day) || ""}: ${escapeHtml(day.focus || "")}</b>
        <ul>${(day.tasks || []).map(task => `<li>${escapeHtml(task)}</li>`).join("")}</ul>
      </div>`).join("");

  document.getElementById("habits").innerHTML =
    (analysis.plan?.habits || []).map(habit =>
      `<div class="task">${escapeHtml(habit)}</div>`).join("");

  document.getElementById("analysisDisclaimer").textContent =
    analysis.disclaimer || "Рекомендации носят информационный характер.";
  document.getElementById("analysisSection").scrollIntoView({ behavior: "smooth" });
}

async function loadStatus() {
  try {
    const status = await jsonRequest("/api/status");
    const box = document.getElementById("aiConnectionNotice");
    if (status.aiEnabled) {
      box.className = "status ok";
      box.textContent = "AI-анализ подключён. После заполнения анкеты можно загрузить фото.";
    } else {
      box.className = "status warn";
      box.textContent = "AI-анализ ещё не подключён. Владельцу сайта нужно добавить OPENAI_API_KEY в Render.";
    }
  } catch {}
}

async function loadSaved() {
  try {
    const data = await jsonRequest("/api/onboarding");
    const profile = data.profile || {};
    for (const id of ["age", "height", "weight", "availableMinutes", "sleepHours", "notes"]) {
      if (profile[id] !== null && profile[id] !== undefined) {
        document.getElementById(id).value = profile[id];
      }
    }
    if (profile.activity) document.getElementById("activity").value = profile.activity;
    if (profile.goal) document.getElementById("goal").value = profile.goal;
    document.getElementById("confirmedAdult").checked = Boolean(profile.confirmedAdult);
    document.getElementById("consentPhotoAnalysis").checked = Boolean(profile.consentPhotoAnalysis);
    if (data.analysis) renderAnalysis(data.analysis);
  } catch (error) {
    handleAuthError(error);
  }
}

Promise.all([loadStatus(), loadSaved()]);
