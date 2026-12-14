(() => {
  "use strict";

  const STORAGE_KEY = "sawitku-dashboard-v1";
  const defaults = {
    farm: { name: "Kebun Sawit Plasma", capital: 0, area: "", startDate: "" },
    incomes: []
  };
  let state = loadState();
  let pendingDeleteId = null;
  const $ = (selector) => document.querySelector(selector);
  const incomeForm = $("#income-form");
  const settingsForm = $("#settings-form");

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return structuredCopy(defaults);
      const parsed = JSON.parse(saved);
      return {
        farm: { ...defaults.farm, ...(parsed.farm || {}) },
        incomes: Array.isArray(parsed.incomes) ? parsed.incomes.filter(isValidIncome) : []
      };
    } catch (error) {
      console.error("Could not load saved Sawitku data.", error);
      return structuredCopy(defaults);
    }
  }

  function structuredCopy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isValidIncome(item) {
    return item && typeof item.id === "string" &&
      /^\d{4}-\d{2}$/.test(item.month) &&
      Number.isFinite(Number(item.revenue)) &&
      Number.isFinite(Number(item.cost));
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.error("Could not save Sawitku data.", error);
      showToast("Data tidak dapat disimpan. Periksa ruang penyimpanan browser.", true);
      return false;
    }
  }

  function formatCurrency(value, compact) {
    const amount = Number(value) || 0;
    if (compact && Math.abs(amount) >= 1_000_000_000) {
      return `Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(amount / 1_000_000_000)} M`;
    }
    if (compact && Math.abs(amount) >= 1_000_000) {
      return `Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(amount / 1_000_000)} jt`;
    }
    if (compact && Math.abs(amount) >= 10_000) {
      return `Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(amount / 1_000)} rb`;
    }
    return `Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(amount)}`;
  }

  function formatFullCurrency(value) {
    return `Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Number(value) || 0)}`;
  }

  function formatMonth(month) {
    const date = new Date(`${month}-01T12:00:00`);
    return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(date);
  }

  function formatDate(value) {
    if (!value) return "Belum diatur";
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" })
      .format(new Date(`${value}T12:00:00`));
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function sortedIncomes() {
    return [...state.incomes].sort((a, b) => b.month.localeCompare(a.month));
  }

  function totals() {
    return state.incomes.reduce((result, item) => {
      result.revenue += Number(item.revenue);
      result.cost += Number(item.cost);
      return result;
    }, { revenue: 0, cost: 0 });
  }

  function render() {
    const summary = totals();
    const profit = summary.revenue - summary.cost;
    const capital = Number(state.farm.capital) || 0;
    const roi = capital > 0 ? (profit / capital) * 100 : 0;
    $("#farm-name").textContent = state.farm.name || defaults.farm.name;
    $("#farm-area").innerHTML = `${state.farm.area ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(state.farm.area)) : "—"} <i>ha</i>`;
    $("#farm-date").textContent = formatDate(state.farm.startDate);
    $("#metric-capital").textContent = formatCurrency(capital, true);
    $("#metric-revenue").textContent = formatCurrency(summary.revenue, true);
    $("#metric-cost").textContent = formatCurrency(summary.cost, true);
    $("#metric-profit").textContent = formatCurrency(profit, true);
    $("#roi-capital").textContent = formatCurrency(capital, true);
    $("#roi-profit").textContent = formatCurrency(profit, true);
    $("#revenue-foot").textContent = `${state.incomes.length} bulan tercatat`;
    $("#cost-foot").textContent = `${state.incomes.length} bulan tercatat`;
    $("#profit-foot").textContent = "Pemasukan dikurangi biaya operasional";

    const roiDisplay = capital > 0 ? `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(roi)}%` : "0%";
    $("#roi-value").innerHTML = `${escapeHtml(roiDisplay.replace("%", ""))}<span>%</span>`;
    $("#roi-ring").style.setProperty("--roi-progress", `${Math.min(Math.max(roi, 0), 100)}%`);
    $("#roi-ring").setAttribute("aria-label", `Pengembalian modal ${roiDisplay}`);
    $("#roi-heading").textContent = capital <= 0 ? "Modal belum diatur" : roi < 0 ? "Masih dalam proses" : roi >= 100 ? "Modal telah kembali" : "Terus bertumbuh";
    $("#roi-description").textContent = capital <= 0
      ? "Atur total modal dan catat pemasukan untuk melihat pengembalian investasi kebun Anda."
      : roi < 0
        ? "Biaya yang tercatat saat ini lebih besar daripada pemasukan."
        : roi >= 100
          ? "Keuntungan tercatat telah menyamai atau melampaui modal awal."
          : `Keuntungan bersih Anda setara ${roiDisplay} dari total modal.`;

    renderTable();
    renderChart();
  }

  function renderTable() {
    const query = $("#search-input").value.trim().toLocaleLowerCase("id-ID");
    const items = sortedIncomes().filter((item) =>
      formatMonth(item.month).toLocaleLowerCase("id-ID").includes(query) ||
      (item.note || "").toLocaleLowerCase("id-ID").includes(query));
    const body = $("#income-table-body");
    body.innerHTML = items.map((item) => {
      const net = Number(item.revenue) - Number(item.cost);
      return `<tr>
        <td data-label="Bulan"><span class="month-cell"><span class="month-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M8 3.5v4m8-4v4M4 10h16"/></svg></span>${escapeHtml(formatMonth(item.month))}</span></td>
        <td class="money-cell" data-label="Pemasukan">${formatFullCurrency(item.revenue)}</td>
        <td class="money-cell" data-label="Biaya operasional">${formatFullCurrency(item.cost)}</td>
        <td class="profit-cell${net < 0 ? " negative" : ""}" data-label="Keuntungan bersih">${formatFullCurrency(net)}</td>
        <td class="note-cell" data-label="Catatan" title="${escapeHtml(item.note || "—")}">${escapeHtml(item.note || "—")}</td>
        <td data-label="Aksi"><span class="row-actions">
          <button class="row-action" type="button" data-edit="${escapeHtml(item.id)}" aria-label="Edit ${escapeHtml(formatMonth(item.month))}" title="Edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l4.3-.9L19 8.4 15.6 5 4.9 15.7 4 20z"/></svg></button>
          <button class="row-action delete" type="button" data-delete="${escapeHtml(item.id)}" aria-label="Hapus ${escapeHtml(formatMonth(item.month))}" title="Hapus"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15m-13.5 0 1 13h10l1-13M9 7V4.5h6V7m-4 3v6m3-6v6"/></svg></button>
        </span></td>
      </tr>`;
    }).join("");
    const isEmpty = state.incomes.length === 0;
    $("#table-empty").classList.toggle("visible", isEmpty || items.length === 0);
    $("#table-empty strong").textContent = isEmpty ? "Belum ada pemasukan tercatat" : "Data tidak ditemukan";
    $("#table-empty p").textContent = isEmpty
      ? "Mulai catat hasil panen bulanan untuk memantau keuntungan kebun."
      : "Coba kata kunci lain untuk mencari catatan pemasukan.";
    $("#empty-add-button").style.display = isEmpty ? "" : "none";
    $("#table-count").textContent = query
      ? `Menampilkan ${items.length} dari ${state.incomes.length} catatan`
      : `Menampilkan ${items.length} catatan`;
  }

  function renderChart() {
    const svg = $("#cashflow-chart");
    const empty = $("#chart-empty");
    const allItems = [...state.incomes].sort((a, b) => a.month.localeCompare(b.month));
    if (!allItems.length) {
      svg.style.display = "none";
      empty.style.display = "flex";
      svg.innerHTML = "";
      return;
    }
    empty.style.display = "none";
    svg.style.display = "block";
    const period = $("#chart-period").value;
    let items = allItems;
    if (period !== "all") {
      const count = Number(period);
      const endDate = new Date();
      const endMonth = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, "0")}`;
      const startDate = new Date(endDate.getFullYear(), endDate.getMonth() - count + 1, 1);
      const startMonth = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, "0")}`;
      items = allItems.filter((item) => item.month >= startMonth && item.month <= endMonth);
      if (!items.length) items = allItems.slice(-count);
    }
    if (items.length > 12) items = items.slice(-12);

    const width = Math.max(svg.clientWidth, 450);
    const height = 184;
    const left = 57, right = 12, top = 10, bottom = 27;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const maxValue = Math.max(...items.flatMap((item) => [Number(item.revenue), Number(item.cost)]), 1);
    const scaleMax = maxValue * 1.15;
    const steps = 3;
    const groupWidth = plotWidth / items.length;
    const barWidth = Math.min(20, groupWidth * .28);
    const parts = [];
    for (let i = 0; i <= steps; i++) {
      const y = top + (plotHeight / steps) * i;
      const value = scaleMax * (1 - i / steps);
      parts.push(`<line class="chart-grid-line" x1="${left}" y1="${y}" x2="${width - right}" y2="${y}"/>`);
      parts.push(`<text class="chart-grid-label" x="${left - 7}" y="${y + 3}" text-anchor="end">${escapeHtml(shortAxisCurrency(value))}</text>`);
    }
    items.forEach((item, index) => {
      const center = left + groupWidth * (index + .5);
      const revenueHeight = (Number(item.revenue) / scaleMax) * plotHeight;
      const costHeight = (Number(item.cost) / scaleMax) * plotHeight;
      const revX = center - barWidth - 1;
      const costX = center + 1;
      const label = formatMonth(item.month).split(" ")[0].slice(0, 3);
      parts.push(`<rect class="chart-bar-income" x="${revX}" y="${top + plotHeight - revenueHeight}" width="${barWidth}" height="${Math.max(revenueHeight, 0)}" rx="3"><title>${escapeHtml(formatMonth(item.month))} · Pemasukan: ${escapeHtml(formatFullCurrency(item.revenue))}</title></rect>`);
      parts.push(`<rect class="chart-bar-cost" x="${costX}" y="${top + plotHeight - costHeight}" width="${barWidth}" height="${Math.max(costHeight, 0)}" rx="3"><title>${escapeHtml(formatMonth(item.month))} · Biaya: ${escapeHtml(formatFullCurrency(item.cost))}</title></rect>`);
      parts.push(`<text class="chart-x-label" x="${center}" y="${height - 6}" text-anchor="middle">${escapeHtml(label)}</text>`);
    });
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.innerHTML = parts.join("");
  }

  function shortAxisCurrency(value) {
    if (value >= 1_000_000_000) return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value / 1_000_000_000)}M`;
    if (value >= 1_000_000) return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(value / 1_000_000)}jt`;
    if (value >= 1_000) return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(value / 1_000)}rb`;
    return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(value);
  }

  function openIncomeModal(item) {
    incomeForm.reset();
    $("#income-form").dataset.editId = item ? item.id : "";
    $("#income-modal-title").textContent = item ? "Edit pemasukan" : "Tambah pemasukan";
    incomeForm.elements.month.value = item ? item.month : currentMonth();
    incomeForm.elements.revenue.value = item ? item.revenue : "";
    incomeForm.elements.cost.value = item ? item.cost : "0";
    incomeForm.elements.note.value = item ? item.note || "" : "";
    $("#income-modal").showModal();
  }

  function openSettingsModal() {
    settingsForm.elements.farmName.value = state.farm.name || "";
    settingsForm.elements.capital.value = state.farm.capital || "";
    settingsForm.elements.area.value = state.farm.area || "";
    settingsForm.elements.startDate.value = state.farm.startDate || "";
    $("#settings-modal").showModal();
  }

  function currentMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }

  function showToast(message, isError) {
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " error" : ""}`;
    toast.innerHTML = `<span class="toast-mark" aria-hidden="true">${isError ? "!" : "✓"}</span><span>${escapeHtml(message)}</span>`;
    $("#toast-region").appendChild(toast);
    window.setTimeout(() => toast.remove(), 3500);
  }

  function xmlEscape(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
    })[character]);
  }

  function excelCell(value, type) {
    if (type === "number") return `<c t="n"><v>${Number(value) || 0}</v></c>`;
    return `<c t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
  }

  function worksheet(rows, widths) {
    const columns = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("");
    const sheetRows = rows.map((row, rowIndex) =>
      `<row r="${rowIndex + 1}">${row.map((cell) => Array.isArray(cell) ? excelCell(cell[0], cell[1]) : excelCell(cell)).join("")}</row>`
    ).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${columns}</cols><sheetData>${sheetRows}</sheetData></worksheet>`;
  }

  function crc32(bytes) {
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ -1) >>> 0;
  }

  function createZip(files) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const write16 = (view, offsetValue, value) => view.setUint16(offsetValue, value, true);
    const write32 = (view, offsetValue, value) => view.setUint32(offsetValue, value >>> 0, true);
    files.forEach(([name, content]) => {
      const nameBytes = encoder.encode(name);
      const data = encoder.encode(content);
      const checksum = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      const localView = new DataView(local.buffer);
      write32(localView, 0, 0x04034b50);
      write16(localView, 4, 20);
      write16(localView, 6, 0x0800);
      write16(localView, 8, 0);
      write32(localView, 14, checksum);
      write32(localView, 18, data.length);
      write32(localView, 22, data.length);
      write16(localView, 26, nameBytes.length);
      local.set(nameBytes, 30);
      localParts.push(local, data);

      const central = new Uint8Array(46 + nameBytes.length);
      const centralView = new DataView(central.buffer);
      write32(centralView, 0, 0x02014b50);
      write16(centralView, 4, 20);
      write16(centralView, 6, 20);
      write16(centralView, 8, 0x0800);
      write16(centralView, 10, 0);
      write32(centralView, 16, checksum);
      write32(centralView, 20, data.length);
      write32(centralView, 24, data.length);
      write16(centralView, 28, nameBytes.length);
      write32(centralView, 42, offset);
      central.set(nameBytes, 46);
      centralParts.push(central);
      offset += local.length + data.length;
    });
    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);
    write32(endView, 0, 0x06054b50);
    write16(endView, 8, files.length);
    write16(endView, 10, files.length);
    write32(endView, 12, centralSize);
    write32(endView, 16, offset);
    return new Blob([...localParts, ...centralParts, end], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  function exportExcel() {
    const summary = totals();
    const profit = summary.revenue - summary.cost;
    const capital = Number(state.farm.capital) || 0;
    const roi = capital > 0 ? profit / capital : 0;
    const summaryRows = [
      ["RINGKASAN INVESTASI KEBUN SAWIT PLASMA"],
      ["Nama kebun", state.farm.name || defaults.farm.name],
      ["Luas lahan (ha)", [Number(state.farm.area) || 0, "number"]],
      ["Tanggal mulai investasi", state.farm.startDate || "Belum diatur"],
      ["Total modal awal (Rp)", [capital, "number"]],
      ["Total pemasukan (Rp)", [summary.revenue, "number"]],
      ["Total biaya operasional (Rp)", [summary.cost, "number"]],
      ["Keuntungan bersih (Rp)", [profit, "number"]],
      ["Pengembalian modal / ROI", `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(roi * 100)}%`],
      ["Jumlah bulan tercatat", [state.incomes.length, "number"]],
      ["Diekspor pada", new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date())]
    ];
    const incomeRows = [
      ["Bulan", "Pemasukan (Rp)", "Biaya operasional (Rp)", "Keuntungan bersih (Rp)", "Catatan"],
      ...sortedIncomes().reverse().map((item) => [
        formatMonth(item.month),
        [Number(item.revenue), "number"],
        [Number(item.cost), "number"],
        [Number(item.revenue) - Number(item.cost), "number"],
        item.note || ""
      ])
    ];
    const files = [
      ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
      ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Ringkasan" sheetId="1" r:id="rId1"/><sheet name="Pemasukan Bulanan" sheetId="2" r:id="rId2"/></sheets></workbook>`],
      ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>`],
      ["xl/worksheets/sheet1.xml", worksheet(summaryRows, [36, 34])],
      ["xl/worksheets/sheet2.xml", worksheet(incomeRows, [24, 22, 27, 25, 45])]
    ];
    const blob = createZip(files);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Sawitku-${(state.farm.name || "Kebun").replace(/[^\p{L}\p{N}-]+/gu, "-")}-${currentMonth()}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Laporan Excel berhasil diekspor.");
  }

  $("#today-label").textContent = new Intl.DateTimeFormat("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  }).format(new Date());

  $("#add-income-button").addEventListener("click", () => openIncomeModal());
  $("#mobile-add-income").addEventListener("click", () => openIncomeModal());
  $("#table-add-button").addEventListener("click", () => openIncomeModal());
  $("#empty-add-button").addEventListener("click", () => openIncomeModal());
  $("#nav-settings").addEventListener("click", openSettingsModal);
  $("#farm-settings-button").addEventListener("click", openSettingsModal);
  $("#edit-farm-button").addEventListener("click", openSettingsModal);
  $("#export-button").addEventListener("click", exportExcel);
  $("#search-input").addEventListener("input", renderTable);
  $("#chart-period").addEventListener("change", renderChart);

  function updateNavigation() {
    const activeId = window.location.hash === "#riwayat" ? "riwayat" : "dashboard";
    [
      ["nav-dashboard-link", "dashboard"],
      ["mobile-dashboard-link", "dashboard"],
      ["nav-income-link", "riwayat"],
      ["mobile-income-link", "riwayat"]
    ].forEach(([id, section]) => {
      const link = document.getElementById(id);
      const isActive = section === activeId;
      link.classList.toggle("active", isActive);
      if (isActive) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  document.querySelectorAll('a[href="#dashboard"], a[href="#riwayat"]').forEach((link) => {
    link.addEventListener("click", () => {
      window.setTimeout(updateNavigation, 0);
    });
  });
  window.addEventListener("hashchange", updateNavigation);

  incomeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!incomeForm.reportValidity()) return;
    const month = incomeForm.elements.month.value;
    const revenue = Number(incomeForm.elements.revenue.value);
    const cost = Number(incomeForm.elements.cost.value || 0);
    if (revenue < 0 || cost < 0 || !Number.isFinite(revenue) || !Number.isFinite(cost)) {
      showToast("Masukkan nilai pemasukan dan biaya yang valid.", true);
      return;
    }
    const editId = incomeForm.dataset.editId;
    const existing = state.incomes.find((item) => item.month === month);
    if (existing && existing.id !== editId) {
      const confirmed = window.confirm(`Catatan ${formatMonth(month)} sudah ada. Perbarui dengan data ini?`);
      if (!confirmed) return;
    }
    const record = {
      id: existing && existing.id !== editId ? existing.id : editId || createId(),
      month,
      revenue,
      cost,
      note: incomeForm.elements.note.value.trim()
    };
    state.incomes = state.incomes.filter((item) => item.month !== month && item.id !== editId);
    state.incomes.push(record);
    if (!saveState()) return;
    $("#income-modal").close();
    render();
    showToast(existing ? "Catatan pemasukan berhasil diperbarui." : "Pemasukan berhasil dicatat.");
  });

  settingsForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!settingsForm.reportValidity()) return;
    const capital = Number(settingsForm.elements.capital.value);
    const area = settingsForm.elements.area.value ? Number(settingsForm.elements.area.value) : "";
    if (capital < 0 || (area !== "" && area < 0)) {
      showToast("Modal dan luas lahan tidak boleh bernilai negatif.", true);
      return;
    }
    state.farm = {
      name: settingsForm.elements.farmName.value.trim(),
      capital,
      area,
      startDate: settingsForm.elements.startDate.value
    };
    if (!saveState()) return;
    $("#settings-modal").close();
    render();
    showToast("Profil kebun berhasil disimpan.");
  });

  $("#income-table-body").addEventListener("click", (event) => {
    const editButton = event.target.closest("[data-edit]");
    if (editButton) {
      const item = state.incomes.find((income) => income.id === editButton.dataset.edit);
      if (item) openIncomeModal(item);
      return;
    }
    const deleteButton = event.target.closest("[data-delete]");
    if (deleteButton) {
      const item = state.incomes.find((income) => income.id === deleteButton.dataset.delete);
      if (!item) return;
      pendingDeleteId = item.id;
      $("#delete-description").textContent = `Catatan pemasukan ${formatMonth(item.month)} akan dihapus dan tidak dapat dikembalikan.`;
      $("#delete-modal").showModal();
    }
  });

  $("#delete-form").addEventListener("submit", (event) => {
    event.preventDefault();
    state.incomes = state.incomes.filter((item) => item.id !== pendingDeleteId);
    if (!saveState()) return;
    pendingDeleteId = null;
    $("#delete-modal").close();
    render();
    showToast("Catatan pemasukan berhasil dihapus.");
  });

  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => document.getElementById(button.dataset.close).close());
  });
  document.querySelectorAll("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
  window.addEventListener("resize", () => {
    if (state.incomes.length) renderChart();
  });

  function createId() {
    return globalThis.crypto && typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  render();
  updateNavigation();
})();
