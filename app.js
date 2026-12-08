const CSV_FILE = "ksu-enrollment-stats.csv";
const TARGET_YEARS = ["2567", "2568", "2569", "2570"];
const BACHELOR_NORMAL_LEVEL = "ปริญญาตรี หลักสูตรปกติ";

let allRows = [];
let facultyChartScope = "all";
let yearChartInstance = null;
let facultyChartInstance = null;

const el = {
  errorBanner: document.getElementById("errorBanner"),
  facultyFilter: document.getElementById("facultyFilter"),
  levelFilter: document.getElementById("levelFilter"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  filterSummary: document.getElementById("filterSummary"),
  kpiTotalStudents: document.getElementById("kpiTotalStudents"),
  kpiTotalSub: document.getElementById("kpiTotalSub"),
  kpi2569Students: document.getElementById("kpi2569Students"),
  kpi2569Sub: document.getElementById("kpi2569Sub"),
  kpiYoYChange: document.getElementById("kpiYoYChange"),
  kpiYoYSub: document.getElementById("kpiYoYSub"),
  kpiBachNormalShare: document.getElementById("kpiBachNormalShare"),
  kpiBachNormalSub: document.getElementById("kpiBachNormalSub"),
  facultyChartSubtitle: document.getElementById("facultyChartSubtitle"),
  programSearch: document.getElementById("programSearch"),
  programTableBody: document.getElementById("programTableBody"),
  segButtons: document.querySelectorAll(".seg-btn"),
};

function formatInt(value) {
  return new Intl.NumberFormat("th-TH").format(value);
}

function formatPct(value, showSign = false) {
  const fixed = value.toFixed(2);
  if (showSign && value > 0) return `+${fixed}%`;
  return `${fixed}%`;
}

function showError(message) {
  el.errorBanner.textContent = message;
  el.errorBanner.classList.remove("hidden");
}

function populateSelect(selectEl, values, defaultLabel) {
  selectEl.innerHTML = "";
  const defaultOpt = document.createElement("option");
  defaultOpt.value = "all";
  defaultOpt.textContent = defaultLabel;
  selectEl.appendChild(defaultOpt);

  values.forEach((val) => {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = val;
    selectEl.appendChild(opt);
  });
}

function getFilteredRows() {
  const selectedFaculty = el.facultyFilter.value;
  const selectedLevel = el.levelFilter.value;

  return allRows.filter((row) => {
    if (selectedFaculty !== "all" && row.faculty !== selectedFaculty) return false;
    if (selectedLevel !== "all" && row.level !== selectedLevel) return false;
    return true;
  });
}

function sumStudents(rows) {
  return rows.reduce((acc, r) => acc + r.students, 0);
}

function updateKpis(filteredRows) {
  const total = sumStudents(filteredRows);
  const rows2569 = filteredRows.filter((r) => r.academic_year === "2569");
  const rows2568 = filteredRows.filter((r) => r.academic_year === "2568");
  const sum2569 = sumStudents(rows2569);
  const sum2568 = sumStudents(rows2568);

  el.kpiTotalStudents.textContent = `${formatInt(total)} คน`;
  el.kpiTotalSub.textContent = `จาก ${formatInt(filteredRows.length)} รายการ (ปี 2567–2570)`;

  el.kpi2569Students.textContent = `${formatInt(sum2569)} คน`;
  el.kpi2569Sub.textContent =
    rows2569.length > 0 ? `ข้อมูล ณ 30 มิ.ย. 2569 (${rows2569.length} สาขา/กลุ่ม)` : "ไม่พบข้อมูลปี 2569 ตามตัวกรอง";

  el.kpiYoYChange.classList.remove("is-positive", "is-negative");
  if (sum2568 > 0) {
    const pctChange = ((sum2569 - sum2568) / sum2568) * 100;
    el.kpiYoYChange.textContent = formatPct(pctChange, true);
    if (pctChange > 0) el.kpiYoYChange.classList.add("is-positive");
    else if (pctChange < 0) el.kpiYoYChange.classList.add("is-negative");
    el.kpiYoYSub.textContent = `ปี 2568: ${formatInt(sum2568)} คน → ปี 2569: ${formatInt(sum2569)} คน`;
  } else {
    el.kpiYoYChange.textContent = "—";
    el.kpiYoYSub.textContent = "ไม่มีข้อมูลปี 2568 สำหรับเปรียบเทียบ";
  }

  // Compute ปริญญาตรี หลักสูตรปกติ share in 2569 within the filtered dataset
  const selectedFaculty = el.facultyFilter.value;
  const facultyRows2569 = allRows.filter(
    (r) => r.academic_year === "2569" && (selectedFaculty === "all" || r.faculty === selectedFaculty)
  );
  const bachNormal2569 = sumStudents(
    filteredRows.filter((r) => r.academic_year === "2569" && r.level === BACHELOR_NORMAL_LEVEL)
  );
  const denom2569 = el.levelFilter.value === "all" ? sum2569 : sumStudents(facultyRows2569);

  if (denom2569 > 0) {
    const share = (bachNormal2569 / denom2569) * 100;
    el.kpiBachNormalShare.textContent = formatPct(share, false);
    el.kpiBachNormalSub.textContent = `${formatInt(bachNormal2569)} จาก ${formatInt(denom2569)} คน (ปี 2569)`;
  } else {
    el.kpiBachNormalShare.textContent = "—";
    el.kpiBachNormalSub.textContent = "ไม่มีข้อมูลปี 2569 ตามตัวกรอง";
  }
}

function renderYearChart(filteredRows) {
  const totalsByYear = TARGET_YEARS.map((yr) =>
    sumStudents(filteredRows.filter((r) => r.academic_year === yr))
  );

  const labels = TARGET_YEARS.map((yr) => (yr === "2570" ? "2570*" : yr));
  const bgColors = TARGET_YEARS.map((yr) =>
    yr === "2570" ? "rgba(217, 119, 6, 0.78)" : "rgba(106, 63, 212, 0.85)"
  );
  const borderColors = TARGET_YEARS.map((yr) => (yr === "2570" ? "#b45309" : "#5830ba"));

  const ctx = document.getElementById("yearChart").getContext("2d");

  if (yearChartInstance) {
    yearChartInstance.destroy();
  }

  yearChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "จำนวนผู้รายงานตัว (คน)",
          data: totalsByYear,
          backgroundColor: bgColors,
          borderColor: borderColors,
          borderWidth: 1,
          borderRadius: 8,
          maxBarThickness: 64,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => {
              const raw = items[0].label;
              return raw.startsWith("2570")
                ? "ปีการศึกษา 2570 (ข้อมูลถึง 4 ธ.ค. 2569)"
                : `ปีการศึกษา ${raw}`;
            },
            label: (ctxItem) => `ผู้รายงานตัว: ${formatInt(ctxItem.parsed.y)} คน`,
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: (val) => formatInt(val),
            font: { family: "Noto Sans Thai, sans-serif" },
          },
          grid: { color: "#eef0f4" },
        },
        x: {
          ticks: {
            font: { family: "Noto Sans Thai, sans-serif", size: 13, weight: "600" },
          },
          grid: { display: false },
        },
      },
    },
  });
}

function renderFacultyChart(filteredRows) {
  const scopedRows =
    facultyChartScope === "all"
      ? filteredRows
      : filteredRows.filter((r) => r.academic_year === facultyChartScope);

  const scopeLabelMap = {
    all: "รวมทุกปีการศึกษา (2567–2570) เรียงจากมากไปน้อย",
    2569: "เฉพาะปีการศึกษา 2569 เรียงจากมากไปน้อย",
    2570: "เฉพาะปีการศึกษา 2570 (ณ 4 ธ.ค. 2569) เรียงจากมากไปน้อย",
  };
  el.facultyChartSubtitle.textContent = scopeLabelMap[facultyChartScope];

  const facultyTotalsMap = new Map();
  scopedRows.forEach((r) => {
    facultyTotalsMap.set(r.faculty, (facultyTotalsMap.get(r.faculty) || 0) + r.students);
  });

  // Include zero-count selected faculty only if nothing matches? Better show all matching sorted desc.
  const sortedEntries = Array.from(facultyTotalsMap.entries()).sort((a, b) => b[1] - a[1]);
  const labels = sortedEntries.map(([name]) => name);
  const values = sortedEntries.map(([, val]) => val);

  const ctx = document.getElementById("facultyChart").getContext("2d");

  if (facultyChartInstance) {
    facultyChartInstance.destroy();
  }

  facultyChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "ผู้รายงานตัว (คน)",
          data: values,
          backgroundColor: "rgba(106, 63, 212, 0.82)",
          borderColor: "#5830ba",
          borderWidth: 1,
          borderRadius: 6,
          maxBarThickness: 32,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctxItem) => `ผู้รายงานตัว: ${formatInt(ctxItem.parsed.x)} คน`,
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            callback: (val) => formatInt(val),
            font: { family: "Noto Sans Thai, sans-serif" },
          },
          grid: { color: "#eef0f4" },
        },
        y: {
          ticks: {
            font: { family: "Noto Sans Thai, sans-serif", size: 12 },
          },
          grid: { display: false },
        },
      },
    },
  });
}

function renderProgramTable(filteredRows) {
  const query = el.programSearch.value.trim().toLowerCase();
  const visibleRows = filteredRows
    .filter((r) => !query || r.program.toLowerCase().includes(query))
    .slice()
    .sort((a, b) => {
      if (a.academic_year !== b.academic_year) return Number(b.academic_year) - Number(a.academic_year);
      return b.students - a.students;
    });

  if (visibleRows.length === 0) {
    el.programTableBody.innerHTML =
      '<tr><td colspan="6" class="empty-cell">ไม่พบข้อมูลที่ตรงกับเงื่อนไข</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  visibleRows.forEach((row) => {
    const tr = document.createElement("tr");

    const tdYear = document.createElement("td");
    tdYear.textContent = row.academic_year;

    const tdFaculty = document.createElement("td");
    tdFaculty.textContent = row.faculty;

    const tdLevel = document.createElement("td");
    tdLevel.textContent = row.level;

    const tdSession = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "badge-session";
    if (row.session === "พิเศษ") {
      badge.classList.add("special");
      badge.textContent = "พิเศษ";
    } else if (row.session) {
      badge.textContent = row.session;
    } else {
      badge.classList.add("empty");
      badge.textContent = "ไม่ระบุ";
    }
    tdSession.appendChild(badge);

    const tdProgram = document.createElement("td");
    tdProgram.textContent = row.program;

    const tdStudents = document.createElement("td");
    tdStudents.className = "num-col";
    tdStudents.textContent = formatInt(row.students);

    tr.append(tdYear, tdFaculty, tdLevel, tdSession, tdProgram, tdStudents);
    fragment.appendChild(tr);
  });

  el.programTableBody.innerHTML = "";
  el.programTableBody.appendChild(fragment);
}

function updateDashboard() {
  const filteredRows = getFilteredRows();
  el.filterSummary.textContent = `แสดง ${formatInt(filteredRows.length)} จาก ${formatInt(allRows.length)} รายการ`;
  updateKpis(filteredRows);
  renderYearChart(filteredRows);
  renderFacultyChart(filteredRows);
  renderProgramTable(filteredRows);
}

function bindEvents() {
  el.facultyFilter.addEventListener("change", updateDashboard);
  el.levelFilter.addEventListener("change", updateDashboard);
  el.programSearch.addEventListener("input", () => renderProgramTable(getFilteredRows()));

  el.resetFiltersBtn.addEventListener("click", () => {
    el.facultyFilter.value = "all";
    el.levelFilter.value = "all";
    el.programSearch.value = "";
    updateDashboard();
  });

  el.segButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      el.segButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      facultyChartScope = btn.dataset.yearScope;
      renderFacultyChart(getFilteredRows());
    });
  });
}

function initDashboard() {
  if (typeof Papa === "undefined" || typeof Chart === "undefined") {
    showError("ไม่สามารถโหลดไลบรารี PapaParse หรือ Chart.js จาก CDN ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต");
    return;
  }

  Papa.parse(CSV_FILE, {
    download: true,
    header: true,
    skipEmptyLines: true,
    complete: (results) => {
      if (!results.data || results.data.length === 0) {
        showError(`ไม่พบข้อมูลในไฟล์ ${CSV_FILE}`);
        return;
      }

      allRows = results.data
        .map((row) => ({
          academic_year: String(row.academic_year || "").trim(),
          as_of_date: String(row.as_of_date || "").trim(),
          faculty: String(row.faculty || "").trim(),
          level: String(row.level || "").trim(),
          session: String(row.session || "").trim(),
          program: String(row.program || "").trim(),
          students: Number(row.students) || 0,
        }))
        .filter((row) => row.academic_year && row.faculty);

      const faculties = Array.from(new Set(allRows.map((r) => r.faculty))).sort((a, b) =>
        a.localeCompare(b, "th")
      );
      const levels = Array.from(new Set(allRows.map((r) => r.level))).sort((a, b) =>
        a.localeCompare(b, "th")
      );

      populateSelect(el.facultyFilter, faculties, "ทุกคณะ (ทั้งหมด)");
      populateSelect(el.levelFilter, levels, "ทุกระดับการศึกษา (ทั้งหมด)");

      bindEvents();
      updateDashboard();
    },
    error: (err) => {
      showError(
        `ไม่สามารถอ่านไฟล์ ${CSV_FILE} ได้ (${err?.message || "กรุณาเปิดผ่าน Local Web Server เช่น http://localhost"})`
      );
    },
  });
}

document.addEventListener("DOMContentLoaded", initDashboard);
