const rawData = JSON.parse(document.getElementById("initialData").textContent);
let currentData = [...rawData];

const colors = {
  green: "#12b981",
  yellow: "#f59e0b",
  red: "#ef4444",
  blue: "#2563eb",
  grid: getComputedStyle(document.documentElement).getPropertyValue("--line").trim(),
  text: getComputedStyle(document.documentElement).getPropertyValue("--text").trim(),
  muted: getComputedStyle(document.documentElement).getPropertyValue("--muted").trim()
};

const els = {
  departmentFilter: document.getElementById("departmentFilter"),
  kpiEnps: document.getElementById("kpiEnps"),
  kpiEnpsText: document.getElementById("kpiEnpsText"),
  kpiResponses: document.getElementById("kpiResponses"),
  kpiAverage: document.getElementById("kpiAverage"),
  kpiSatisfaction: document.getElementById("kpiSatisfaction"),
  heroScore: document.getElementById("heroScore"),
  heroStatus: document.getElementById("heroStatus"),
  heroRing: document.getElementById("heroRing"),
  distributionLabel: document.getElementById("distributionLabel"),
  insightText: document.getElementById("insightText"),
  insightList: document.getElementById("insightList"),
  heatmapTableBody: document.querySelector("#heatmapTable tbody"),
  sampleTableBody: document.querySelector("#sampleTable tbody"),
  csvUpload: document.getElementById("csvUpload"),
  uploadStatus: document.getElementById("uploadStatus"),
  resetData: document.getElementById("resetData"),
  themeToggle: document.getElementById("themeToggle"),
  printReport: document.getElementById("printReport")
};

function classify(score) {
  if (score >= 9) return "promoter";
  if (score >= 7) return "passive";
  return "detractor";
}

function average(values) {
  const clean = values.filter(v => Number.isFinite(v));
  return clean.length ? clean.reduce((a, b) => a + b, 0) / clean.length : 0;
}

function groupBy(array, key) {
  return array.reduce((acc, item) => {
    const value = item[key] || "Не указано";
    acc[value] = acc[value] || [];
    acc[value].push(item);
    return acc;
  }, {});
}

function getFilteredData() {
  const department = els.departmentFilter.value;
  return department === "all"
    ? currentData
    : currentData.filter(row => row.department === department);
}

function calculateMetrics(data) {
  const total = data.length || 1;
  const promoters = data.filter(row => classify(Number(row.score)) === "promoter").length;
  const passives = data.filter(row => classify(Number(row.score)) === "passive").length;
  const detractors = data.filter(row => classify(Number(row.score)) === "detractor").length;
  const enps = Math.round((promoters / total) * 100 - (detractors / total) * 100);
  return {
    total: data.length,
    promoters,
    passives,
    detractors,
    promoterPercent: Math.round((promoters / total) * 100),
    passivePercent: Math.round((passives / total) * 100),
    detractorPercent: Math.round((detractors / total) * 100),
    enps,
    averageScore: average(data.map(row => Number(row.score))),
    satisfaction: average(data.map(row => Number(row.satisfaction)))
  };
}

function describeEnps(enps) {
  if (enps >= 50) return { title: "Отличный уровень лояльности", tone: "Команда в целом довольна условиями и готова рекомендовать компанию." };
  if (enps >= 20) return { title: "Хороший уровень лояльности", tone: "Показатель положительный, но есть зоны, которые стоит усилить." };
  if (enps >= 0) return { title: "Средний уровень лояльности", tone: "Лояльность есть, но часть сотрудников пока не стала уверенными промоутерами." };
  return { title: "Зона риска", tone: "Количество критиков выше количества промоутеров, поэтому нужны быстрые управленческие действия." };
}

function setupDepartmentOptions() {
  const departments = [...new Set(currentData.map(row => row.department))].sort();
  const selected = els.departmentFilter.value;
  els.departmentFilter.innerHTML = `<option value="all">Все отделы</option>` + departments.map(dept => (
    `<option value="${dept}">${dept}</option>`
  )).join("");
  if ([...els.departmentFilter.options].some(o => o.value === selected)) {
    els.departmentFilter.value = selected;
  }
}

function updateDashboard() {
  setupDepartmentOptions();
  const data = getFilteredData();
  const metrics = calculateMetrics(data);
  const description = describeEnps(metrics.enps);
  const label = els.departmentFilter.value === "all" ? "Все отделы" : els.departmentFilter.value;

  els.kpiEnps.textContent = metrics.enps;
  els.kpiEnpsText.textContent = description.title;
  els.kpiResponses.textContent = metrics.total;
  els.kpiAverage.textContent = metrics.averageScore.toFixed(1);
  els.kpiSatisfaction.textContent = metrics.satisfaction.toFixed(1);
  els.heroScore.textContent = metrics.enps;
  els.heroStatus.textContent = description.tone;
  els.distributionLabel.textContent = label;

  const ringPercent = Math.max(0, Math.min(100, metrics.enps + 50));
  els.heroRing.style.setProperty("--angle", `${ringPercent * 3.6}deg`);

  drawDistributionChart(metrics);
  drawDepartmentChart();
  drawTrendChart(data);
  renderHeatmap();
  renderInsights(metrics, data);
  renderSampleTable(data);
}

function renderInsights(metrics, data) {
  const byDepartment = Object.entries(groupBy(currentData, "department"))
    .map(([department, rows]) => ({ department, ...calculateMetrics(rows) }))
    .sort((a, b) => a.enps - b.enps);

  const weakest = byDepartment[0];
  const strongest = byDepartment[byDepartment.length - 1];
  const description = describeEnps(metrics.enps);

  els.insightText.textContent =
    `Итоговый eNPS равен ${metrics.enps}. ${description.tone} ` +
    `Промоутеры составляют ${metrics.promoterPercent}%, критики — ${metrics.detractorPercent}%.`;

  const recommendations = [
    `Самый сильный отдел по eNPS: ${strongest.department} (${strongest.enps}). Его практики можно использовать как пример для других команд.`,
    `Зона внимания: ${weakest.department} (${weakest.enps}). Рекомендуется провести дополнительные интервью и изучить причины низких оценок.`,
    metrics.detractorPercent > 25
      ? "Доля критиков высокая, поэтому важно быстро улучшить коммуникацию, нагрузку и обратную связь."
      : "Доля критиков контролируемая, но нейтральных сотрудников нужно перевести в промоутеры через развитие и признание.",
    `Средняя удовлетворенность: ${metrics.satisfaction.toFixed(1)} из 5. Это помогает объяснить, почему eNPS находится на текущем уровне.`
  ];

  els.insightList.innerHTML = recommendations.map(item => `<li>${item}</li>`).join("");
}

function renderHeatmap() {
  const byDepartment = Object.entries(groupBy(currentData, "department")).sort(([a], [b]) => a.localeCompare(b));
  els.heatmapTableBody.innerHTML = byDepartment.map(([department, rows]) => {
    const values = {
      satisfaction: average(rows.map(r => Number(r.satisfaction))),
      workLife: average(rows.map(r => Number(r.workLife))),
      management: average(rows.map(r => Number(r.management))),
      growth: average(rows.map(r => Number(r.growth)))
    };

    return `<tr>
      <td><strong>${department}</strong></td>
      ${heatCell(values.satisfaction)}
      ${heatCell(values.workLife)}
      ${heatCell(values.management)}
      ${heatCell(values.growth)}
    </tr>`;
  }).join("");
}

function heatCell(value) {
  let cls = "cell-low";
  if (value >= 4) cls = "cell-high";
  else if (value >= 3) cls = "cell-mid";
  return `<td class="score-cell ${cls}">${value.toFixed(1)}</td>`;
}

function renderSampleTable(data) {
  els.sampleTableBody.innerHTML = data.slice(0, 12).map(row => `
    <tr>
      <td>${row.id ?? "—"}</td>
      <td>${row.department}</td>
      <td>${row.score}</td>
      <td>${Number(row.satisfaction).toFixed(1)}</td>
      <td>${row.month || "—"}</td>
      <td>${row.comment || "—"}</td>
    </tr>
  `).join("");
}

function drawDistributionChart(metrics) {
  const canvas = document.getElementById("distributionChart");
  const ctx = canvas.getContext("2d");
  clearCanvas(ctx, canvas);

  const cx = canvas.width / 2;
  const cy = canvas.height / 2 - 4;
  const radius = 96;
  const width = 42;
  const values = [metrics.promoters, metrics.passives, metrics.detractors];
  const chartColors = [colors.green, colors.yellow, colors.red];
  const total = Math.max(1, values.reduce((a, b) => a + b, 0));
  let start = -Math.PI / 2;

  values.forEach((value, index) => {
    const angle = (value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, start + angle);
    ctx.lineWidth = width;
    ctx.strokeStyle = chartColors[index];
    ctx.lineCap = "round";
    ctx.stroke();
    start += angle;
  });

  ctx.fillStyle = colors.text;
  ctx.font = "900 38px Arial";
  ctx.textAlign = "center";
  ctx.fillText(metrics.enps, cx, cy + 4);
  ctx.fillStyle = colors.muted;
  ctx.font = "700 14px Arial";
  ctx.fillText("eNPS", cx, cy + 30);
}

function drawDepartmentChart() {
  const canvas = document.getElementById("departmentChart");
  const ctx = canvas.getContext("2d");
  clearCanvas(ctx, canvas);

  const grouped = Object.entries(groupBy(currentData, "department"))
    .map(([department, rows]) => ({ department, enps: calculateMetrics(rows).enps }))
    .sort((a, b) => b.enps - a.enps);

  drawBarChart(ctx, canvas, grouped.map(x => x.department), grouped.map(x => x.enps), -100, 100);
}

function drawTrendChart(data) {
  const canvas = document.getElementById("trendChart");
  const ctx = canvas.getContext("2d");
  clearCanvas(ctx, canvas);

  const monthOrder = ["Январь", "Февраль", "Март", "Апрель", "Май"];
  const grouped = groupBy(data, "month");
  const points = monthOrder.map(month => ({
    label: month,
    value: grouped[month] ? calculateMetrics(grouped[month]).enps : 0
  }));

  drawLineChart(ctx, canvas, points);
}

function drawBarChart(ctx, canvas, labels, values, min, max) {
  const padding = { left: 54, right: 18, top: 20, bottom: 54 };
  const w = canvas.width - padding.left - padding.right;
  const h = canvas.height - padding.top - padding.bottom;
  const zeroY = padding.top + h - ((0 - min) / (max - min)) * h;

  drawAxis(ctx, padding, w, h, canvas);
  ctx.strokeStyle = colors.grid;
  ctx.beginPath();
  ctx.moveTo(padding.left, zeroY);
  ctx.lineTo(canvas.width - padding.right, zeroY);
  ctx.stroke();

  const gap = 16;
  const barW = (w - gap * (values.length - 1)) / values.length;

  values.forEach((value, i) => {
    const x = padding.left + i * (barW + gap);
    const y = padding.top + h - ((value - min) / (max - min)) * h;
    const barH = Math.abs(zeroY - y);
    ctx.fillStyle = value >= 0 ? colors.green : colors.red;
    roundRect(ctx, x, Math.min(y, zeroY), barW, Math.max(4, barH), 10);
    ctx.fill();

    ctx.fillStyle = colors.text;
    ctx.font = "800 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(value, x + barW / 2, Math.min(y, zeroY) - 8);

    ctx.save();
    ctx.translate(x + barW / 2, canvas.height - 15);
    ctx.rotate(-0.35);
    ctx.fillStyle = colors.muted;
    ctx.font = "700 12px Arial";
    ctx.fillText(labels[i], 0, 0);
    ctx.restore();
  });
}

function drawLineChart(ctx, canvas, points) {
  const padding = { left: 52, right: 22, top: 22, bottom: 46 };
  const values = points.map(p => p.value);
  const min = Math.min(-40, Math.min(...values) - 10);
  const max = Math.max(60, Math.max(...values) + 10);
  const w = canvas.width - padding.left - padding.right;
  const h = canvas.height - padding.top - padding.bottom;

  drawAxis(ctx, padding, w, h, canvas);

  const coords = points.map((p, i) => ({
    x: padding.left + (w / Math.max(1, points.length - 1)) * i,
    y: padding.top + h - ((p.value - min) / (max - min)) * h,
    ...p
  }));

  ctx.strokeStyle = colors.blue;
  ctx.lineWidth = 4;
  ctx.beginPath();
  coords.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  coords.forEach(p => {
    ctx.fillStyle = colors.blue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = colors.text;
    ctx.font = "800 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(p.value, p.x, p.y - 14);

    ctx.fillStyle = colors.muted;
    ctx.font = "700 12px Arial";
    ctx.fillText(p.label, p.x, canvas.height - 18);
  });
}

function drawAxis(ctx, padding, w, h, canvas) {
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(canvas.width - padding.right, y);
    ctx.stroke();
  }
}

function clearCanvas(ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) throw new Error("CSV должен содержать заголовок и хотя бы одну строку данных.");

  const headers = lines[0].split(",").map(h => h.trim());
  const required = ["department", "score", "satisfaction", "workLife", "management", "growth", "month"];
  const missing = required.filter(key => !headers.includes(key));
  if (missing.length) throw new Error(`Не хватает колонок: ${missing.join(", ")}`);

  return lines.slice(1).map((line, index) => {
    const values = line.split(",").map(v => v.trim());
    const row = {};
    headers.forEach((h, i) => row[h] = values[i]);

    const score = Number(row.score);
    if (!Number.isFinite(score) || score < 0 || score > 10) {
      throw new Error(`Ошибка в строке ${index + 2}: score должен быть от 0 до 10.`);
    }

    return {
      id: index + 1,
      department: row.department || "Не указано",
      score,
      satisfaction: Number(row.satisfaction) || 0,
      workLife: Number(row.workLife) || 0,
      management: Number(row.management) || 0,
      growth: Number(row.growth) || 0,
      month: row.month || "Не указано",
      comment: row.comment || "Загружено из CSV"
    };
  });
}

els.departmentFilter.addEventListener("change", updateDashboard);

els.csvUpload.addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = e => {
    try {
      currentData = parseCSV(e.target.result);
      els.departmentFilter.value = "all";
      els.uploadStatus.textContent = `Загружен файл: ${file.name}. Записей: ${currentData.length}.`;
      updateDashboard();
    } catch (error) {
      els.uploadStatus.textContent = error.message;
      alert(error.message);
    }
  };
  reader.readAsText(file, "UTF-8");
});

els.resetData.addEventListener("click", () => {
  currentData = [...rawData];
  els.departmentFilter.value = "all";
  els.csvUpload.value = "";
  els.uploadStatus.textContent = "Сейчас используются встроенные демо-данные.";
  updateDashboard();
});

els.themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  els.themeToggle.textContent = next === "dark" ? "☀️ Тема" : "🌙 Тема";
  setTimeout(updateDashboard, 50);
});

els.printReport.addEventListener("click", () => window.print());

updateDashboard();
