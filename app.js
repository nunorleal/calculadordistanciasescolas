(function () {
  const allSchoolsKey = "distanceCalculatorAllSchools";
  const addedSchoolsKey = "distanceCalculatorAddedSchools";
  const deletedSchoolsKey = "distanceCalculatorDeletedSchools";
  const savedSchools = loadAllSchools();
  const hasSavedSchools = Array.isArray(savedSchools);
  const schools = hasSavedSchools ? savedSchools : Array.isArray(window.SCHOOLS_DATA) ? [...window.SCHOOLS_DATA] : [];
  const byCode = new Map(schools.map((school) => [school.code, school]));

  const els = {
    exportData: document.getElementById("exportData"),
    importData: document.getElementById("importData"),
    search: document.getElementById("schoolSearch"),
    suggestions: document.getElementById("schoolSuggestions"),
    limit: document.getElementById("limitSelect"),
    customLimit: document.getElementById("customLimit"),
    customLimitModal: document.getElementById("customLimitModal"),
    confirmCustomLimit: document.getElementById("confirmCustomLimit"),
    cancelCustomLimit: document.getElementById("cancelCustomLimit"),
    qzp: document.getElementById("qzpFilter"),
    municipality: document.getElementById("municipalityFilter"),
    sameQzp: document.getElementById("sameQzpOnly"),
    teipOnly: document.getElementById("teipOnly"),
    originName: document.getElementById("originName"),
    originCode: document.getElementById("originCode"),
    originQzp: document.getElementById("originQzp"),
    originMunicipality: document.getElementById("originMunicipality"),
    resultCount: document.getElementById("resultCount"),
    resultsBody: document.getElementById("resultsBody"),
    addForm: document.getElementById("addSchoolForm"),
    addMessage: document.getElementById("addSchoolMessage"),
    clearAdded: document.getElementById("clearAddedSchools"),
    newCode: document.getElementById("newCode"),
    newName: document.getElementById("newName"),
    newMunicipalityCode: document.getElementById("newMunicipalityCode"),
    newMunicipality: document.getElementById("newMunicipality"),
    newQzp: document.getElementById("newQzp"),
    newTeip: document.getElementById("newTeip"),
    newLat: document.getElementById("newLat"),
    newLon: document.getElementById("newLon"),
    listSearch: document.getElementById("schoolListSearch"),
    listCount: document.getElementById("schoolListCount"),
    listBody: document.getElementById("schoolListBody"),
  };

  function loadAllSchools() {
    try {
      const parsed = JSON.parse(localStorage.getItem(allSchoolsKey) || "null");
      if (Array.isArray(parsed)) return parsed;
      if (parsed && Array.isArray(parsed.schools)) return parsed.schools;
      return null;
    } catch {
      return null;
    }
  }

  function saveAllSchools() {
    localStorage.setItem(allSchoolsKey, JSON.stringify(schools));
  }

  function loadAddedSchools() {
    try {
      const parsed = JSON.parse(localStorage.getItem(addedSchoolsKey) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveAddedSchools(addedSchools) {
    localStorage.setItem(addedSchoolsKey, JSON.stringify(addedSchools));
  }

  function loadDeletedCodes() {
    try {
      const parsed = JSON.parse(localStorage.getItem(deletedSchoolsKey) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveDeletedCodes(codes) {
    localStorage.setItem(deletedSchoolsKey, JSON.stringify([...new Set(codes)]));
  }

  function timestampForFilename(date) {
    const pad = (value) => String(value).padStart(2, "0");
    return [
      date.getFullYear(),
      pad(date.getMonth() + 1),
      pad(date.getDate()),
      pad(date.getHours()),
      pad(date.getMinutes()),
      pad(date.getSeconds()),
    ].join("_");
  }

  function normalizeImportedSchool(school) {
    return {
      code: String(school.code || "").trim(),
      name: String(school.name || "").trim(),
      municipalityCode: String(school.municipalityCode || "").trim(),
      municipality: String(school.municipality || "").trim(),
      qzp: normalizeQzp(school.qzp),
      teip: String(school.teip || "").trim(),
      lat: Number(school.lat),
      lon: Number(school.lon),
      oldQzp: school.oldQzp ? normalizeQzp(school.oldQzp) : undefined,
      added: Boolean(school.added),
    };
  }

  function validateSchoolsImport(importedSchools) {
    if (!Array.isArray(importedSchools) || !importedSchools.length) {
      throw new Error("O ficheiro não tem uma lista de escolas válida.");
    }

    const codes = new Set();
    const normalizedSchools = importedSchools.map(normalizeImportedSchool);
    normalizedSchools.forEach((school) => {
      if (!/^\d{3,6}$/.test(school.code)) throw new Error(`Código inválido: ${school.code || "(vazio)"}`);
      if (!school.name) throw new Error(`Nome em falta no código ${school.code}.`);
      if (!school.municipality) throw new Error(`Concelho em falta no código ${school.code}.`);
      if (!school.qzp) throw new Error(`QZP em falta no código ${school.code}.`);
      if (!Number.isFinite(school.lat) || !Number.isFinite(school.lon)) {
        throw new Error(`Coordenadas inválidas no código ${school.code}.`);
      }
      if (codes.has(school.code)) throw new Error(`Código repetido: ${school.code}.`);
      codes.add(school.code);
    });

    return normalizedSchools;
  }

  function exportData() {
    const createdAt = new Date();
    const payload = {
      app: "Calculador de distâncias",
      version: 1,
      createdAt: createdAt.toISOString(),
      schools,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Calculadordistancias_${timestampForFilename(createdAt)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const importedSchools = Array.isArray(parsed) ? parsed : parsed.schools;
        const normalizedSchools = validateSchoolsImport(importedSchools);
        schools.splice(0, schools.length, ...normalizedSchools);
        saveAllSchools();
        saveAddedSchools([]);
        saveDeletedCodes([]);
        els.search.value = "";
        refreshSchoolIndexes();
        render();
        window.alert(`Importação concluída: ${schools.length} escolas carregadas.`);
      } catch (error) {
        window.alert(`Não foi possível importar o ficheiro. ${error.message}`);
      } finally {
        els.importData.value = "";
      }
    });
    reader.readAsText(file, "utf-8");
  }

  function normalize(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function haversineKm(a, b) {
    const radiusKm = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

    return 2 * radiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function formatKm(value) {
    if (value < 10) return `${value.toFixed(1)} km`;
    return `${Math.round(value)} km`;
  }

  function parseCoordinate(value) {
    const normalized = String(value || "").trim().replace(",", ".");
    if (!/^-?\d+(\.\d+)?$/.test(normalized)) return NaN;
    return Number(normalized);
  }

  function normalizeQzp(value) {
    const trimmed = String(value || "").trim();
    return /^\d+$/.test(trimmed) ? trimmed.padStart(2, "0") : trimmed;
  }

  function optionLabel(school) {
    return `${school.code} - ${school.name}`;
  }

  function suggestionText(school) {
    return `${school.code} - ${school.name} | ${school.municipality} | QZP ${school.qzp}`;
  }

  function fillSelect(select, values) {
    const current = select.value;
    select.innerHTML = '<option value="">Todos</option>';
    values.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
    select.value = values.includes(current) ? current : "";
  }

  function fillSelectWithPlaceholder(select, values, placeholder) {
    const current = select.value;
    select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>`;
    values.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
    select.value = values.includes(current) ? current : "";
  }

  function populateFilters() {
    const qzps = [...new Set(schools.map((school) => school.qzp).filter(Boolean))]
      .sort((a, b) => Number(a) - Number(b));
    const municipalities = [...new Set(schools.map((school) => school.municipality).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "pt"));
    const teipOptions = [...new Set(schools.map((school) => school.teip).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "pt"));

    fillSelect(els.qzp, qzps);
    fillSelect(els.municipality, municipalities);
    fillSelectWithPlaceholder(els.newQzp, qzps, "Escolher");
    fillSelectWithPlaceholder(els.newMunicipality, municipalities, "Escolher");
    fillSelectWithPlaceholder(els.newTeip, teipOptions, "Sem indicação");
  }

  function setAddMessage(message, type) {
    els.addMessage.textContent = message;
    els.addMessage.dataset.type = type || "";
  }

  function refreshSchoolIndexes() {
    byCode.clear();
    schools.forEach((school) => byCode.set(school.code, school));
    populateFilters();
    renderSuggestions();
    renderSchoolList();
  }

  function addSchoolFromForm(event) {
    event.preventDefault();

    const code = els.newCode.value.trim();
    const lat = parseCoordinate(els.newLat.value);
    const lon = parseCoordinate(els.newLon.value);

    if (!/^\d{3,6}$/.test(code)) {
      setAddMessage("O código deve ter apenas números, normalmente 3 a 6 dígitos.", "error");
      return;
    }

    if (byCode.has(code)) {
      setAddMessage("Esse código já existe na lista.", "error");
      return;
    }

    if (!Number.isFinite(lat) || lat < 36 || lat > 43) {
      setAddMessage("A latitude deve estar em graus decimais, por exemplo 41.5465.", "error");
      return;
    }

    if (!Number.isFinite(lon) || lon < -10 || lon > -6) {
      setAddMessage("A longitude deve estar em graus decimais, por exemplo -8.4180.", "error");
      return;
    }

    const school = {
      code,
      name: els.newName.value.trim(),
      municipalityCode: els.newMunicipalityCode.value.trim(),
      municipality: els.newMunicipality.value.trim(),
      qzp: normalizeQzp(els.newQzp.value),
      teip: els.newTeip.value.trim(),
      lat,
      lon,
      added: true,
    };

    const addedSchools = loadAddedSchools();
    addedSchools.push(school);
    saveAddedSchools(addedSchools);
    schools.push(school);
    saveAllSchools();
    refreshSchoolIndexes();

    els.search.value = optionLabel(school);
    els.addForm.reset();
    setAddMessage("Escola adicionada nesta app. Fica guardada neste navegador.", "success");
    render();
  }

  function syncMunicipalityCode() {
    const municipality = els.newMunicipality.value;
    const match = schools.find((school) => school.municipality === municipality && school.municipalityCode);
    if (match) els.newMunicipalityCode.value = match.municipalityCode;
  }

  function clearAddedSchools() {
    const addedCodes = new Set(loadAddedSchools().map((school) => school.code));
    if (!addedCodes.size) {
      setAddMessage("Não há escolas adicionadas para limpar.", "error");
      return;
    }

    for (let index = schools.length - 1; index >= 0; index -= 1) {
      if (addedCodes.has(schools[index].code)) schools.splice(index, 1);
    }

    saveAddedSchools([]);
    saveAllSchools();
    refreshSchoolIndexes();
    setAddMessage("Escolas adicionadas removidas deste navegador.", "success");
    render();
  }

  function deleteSchool(code) {
    const school = byCode.get(code);
    if (!school) return;

    const confirmed = window.confirm(`Apagar "${school.name}" da lista geral?`);
    if (!confirmed) return;

    const index = schools.findIndex((item) => item.code === code);
    if (index >= 0) schools.splice(index, 1);

    const addedSchools = loadAddedSchools().filter((item) => item.code !== code);
    saveAddedSchools(addedSchools);

    if (!school.added) {
      const deletedCodes = loadDeletedCodes();
      deletedCodes.push(code);
      saveDeletedCodes(deletedCodes);
    }

    saveAllSchools();

    if (findOrigin()?.code === code) {
      els.search.value = "";
    }

    refreshSchoolIndexes();
    render();
  }

  function findOrigin() {
    const raw = els.search.value.trim();
    if (!raw) return null;

    const codeMatch = raw.match(/\d{3,6}/);
    if (codeMatch && byCode.has(codeMatch[0])) return byCode.get(codeMatch[0]);

    const query = normalize(raw);
    if (!query) return null;

    return schools.find((school) => {
      const haystack = normalize(`${school.code} ${school.name} ${school.municipality}`);
      return haystack.includes(query);
    }) || null;
  }

  function getSearchMatches(query) {
    const normalizedQuery = normalize(query);
    if (!normalizedQuery) return [];

    return schools
      .map((school) => {
        const codeStarts = school.code.startsWith(query.trim());
        const name = normalize(school.name);
        const municipality = normalize(school.municipality);
        const searchable = normalize(`${school.code} ${school.name} ${school.municipality}`);
        if (!searchable.includes(normalizedQuery)) return null;

        let score = 4;
        if (codeStarts) score = 0;
        else if (name.startsWith(normalizedQuery)) score = 1;
        else if (municipality.startsWith(normalizedQuery)) score = 2;

        return { school, score };
      })
      .filter(Boolean)
      .sort((a, b) =>
        a.score - b.score ||
        a.school.name.localeCompare(b.school.name, "pt") ||
        a.school.code.localeCompare(b.school.code)
      )
      .map((entry) => entry.school)
      .slice(0, 12);
  }

  function closeSuggestions() {
    els.suggestions.innerHTML = "";
    els.suggestions.hidden = true;
  }

  function selectOrigin(school) {
    els.search.value = optionLabel(school);
    closeSuggestions();
    render();
  }

  function renderSuggestions() {
    const raw = els.search.value.trim();
    const exactOrigin = findOrigin();
    if (!raw || (exactOrigin && raw === optionLabel(exactOrigin))) {
      closeSuggestions();
      return;
    }

    const matches = getSearchMatches(raw);
    if (!matches.length) {
      els.suggestions.innerHTML = '<span class="suggestion-empty">Sem resultados</span>';
      els.suggestions.hidden = false;
      return;
    }

    els.suggestions.innerHTML = matches.map((school) => `
      <button class="suggestion-option" type="button" data-code="${escapeHtml(school.code)}" role="option">
        <strong>${escapeHtml(school.name)}</strong>
        <span>${escapeHtml(school.code)} | ${escapeHtml(school.municipality)} | QZP ${escapeHtml(school.qzp)}</span>
      </button>
    `).join("");
    els.suggestions.hidden = false;
  }

  function getResults(origin) {
    if (!origin) return [];

    const limit = getResultLimit();
    const qzpFilter = els.sameQzp.checked ? origin.qzp : els.qzp.value;
    const municipalityFilter = els.municipality.value;

    const otherSchools = schools
      .filter((school) => school.code !== origin.code)
      .filter((school) => !qzpFilter || school.qzp === qzpFilter)
      .filter((school) => !municipalityFilter || school.municipality === municipalityFilter)
      .filter((school) => !els.teipOnly.checked || school.teip)
      .map((school) => ({ ...school, distance: haversineKm(origin, school) }))
      .sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name, "pt"))

    return [{ ...origin, distance: 0 }, ...otherSchools].slice(0, limit);
  }

  function getResultLimit() {
    if (els.limit.value === "all") return Infinity;
    if (els.limit.value === "custom") {
      const custom = Number(els.customLimit.value);
      return Number.isFinite(custom) && custom > 0 ? Math.floor(custom) : 1;
    }
    return Number(els.limit.value);
  }

  function openCustomLimitModal() {
    els.customLimitModal.hidden = false;
    els.customLimit.focus();
    els.customLimit.select();
  }

  function closeCustomLimitModal() {
    els.customLimitModal.hidden = true;
  }

  function applyCustomLimit() {
    const custom = Number(els.customLimit.value);
    if (!Number.isFinite(custom) || custom < 1) {
      els.customLimit.value = 1;
    } else {
      els.customLimit.value = Math.floor(custom);
    }
    closeCustomLimitModal();
    render();
  }

  function renderSummary(origin) {
    els.originName.textContent = origin ? origin.name : "Escolhe uma escola";
    els.originCode.textContent = origin ? origin.code : "-";
    els.originQzp.textContent = origin ? origin.qzp || "-" : "-";
    els.originMunicipality.textContent = origin ? origin.municipality || "-" : "-";
  }

  function renderResults(results, origin) {
    if (!origin) {
      els.resultCount.textContent = "Sem escola selecionada";
      els.resultsBody.innerHTML = '<tr><td colspan="7" class="empty-state">Começa por escrever o nome ou o código de uma escola.</td></tr>';
      return;
    }

    els.resultCount.textContent = `${results.length} resultado${results.length === 1 ? "" : "s"}`;

    if (!results.length) {
      els.resultsBody.innerHTML = '<tr><td colspan="7" class="empty-state">Não há escolas para os filtros selecionados.</td></tr>';
      return;
    }

    els.resultsBody.innerHTML = results.map((school, index) => `
      <tr>
        <td class="rank">${index + 1}</td>
        <td class="distance">${formatKm(school.distance)}</td>
        <td class="code">${escapeHtml(school.code)}</td>
        <td class="school-name">${escapeHtml(school.name)}</td>
        <td>${escapeHtml(school.municipality)}</td>
        <td>${escapeHtml(school.qzp)}</td>
        <td>${school.teip ? `<span class="tag">${escapeHtml(school.teip)}</span>` : ""}</td>
      </tr>
    `).join("");
  }

  function getSortedSchools() {
    return [...schools].sort((a, b) =>
      a.name.localeCompare(b.name, "pt") ||
      a.municipality.localeCompare(b.municipality, "pt") ||
      a.code.localeCompare(b.code)
    );
  }

  function renderSchoolList() {
    const query = normalize(els.listSearch.value);
    const listedSchools = getSortedSchools().filter((school) => {
      if (!query) return true;
      const haystack = normalize(`${school.code} ${school.name} ${school.municipality} ${school.qzp} ${school.teip}`);
      return haystack.includes(query);
    });

    els.listCount.textContent = `${listedSchools.length} escola${listedSchools.length === 1 ? "" : "s"}`;

    if (!listedSchools.length) {
      els.listBody.innerHTML = '<tr><td colspan="10" class="empty-state">Não há escolas para esta pesquisa.</td></tr>';
      return;
    }

    els.listBody.innerHTML = listedSchools.map((school) => `
      <tr>
        <td class="code">${escapeHtml(school.code)}</td>
        <td class="school-name">${escapeHtml(school.name)}</td>
        <td>${escapeHtml(school.municipality)}</td>
        <td class="code">${escapeHtml(school.municipalityCode)}</td>
        <td>${escapeHtml(school.qzp)}</td>
        <td>${school.teip ? `<span class="tag">${escapeHtml(school.teip)}</span>` : ""}</td>
        <td class="code">${Number(school.lat).toFixed(6)}</td>
        <td class="code">${Number(school.lon).toFixed(6)}</td>
        <td>${school.added ? "Adicionada" : "Base"}</td>
        <td><button class="delete-school" type="button" data-code="${escapeHtml(school.code)}">Apagar</button></td>
      </tr>
    `).join("");
  }

  function render() {
    const origin = findOrigin();
    renderSummary(origin);
    renderResults(getResults(origin), origin);
  }

  populateFilters();

  if (!hasSavedSchools) {
    const legacyDeletedCodes = loadDeletedCodes();
    const legacyAddedSchools = loadAddedSchools();
    const deletedCodes = new Set(legacyDeletedCodes);
    for (let index = schools.length - 1; index >= 0; index -= 1) {
      if (deletedCodes.has(schools[index].code)) schools.splice(index, 1);
    }

    legacyAddedSchools.forEach((school) => {
      if (!byCode.has(school.code)) schools.push(school);
    });
    if (legacyDeletedCodes.length || legacyAddedSchools.length) saveAllSchools();
  }
  refreshSchoolIndexes();

  [
    els.search,
    els.limit,
    els.qzp,
    els.municipality,
    els.sameQzp,
    els.teipOnly,
  ].forEach((el) => el.addEventListener("input", render));

  els.limit.addEventListener("change", () => {
    if (els.limit.value === "custom") openCustomLimitModal();
    render();
  });
  els.confirmCustomLimit.addEventListener("click", applyCustomLimit);
  els.cancelCustomLimit.addEventListener("click", () => {
    closeCustomLimitModal();
    if (els.limit.value === "custom") render();
  });
  els.customLimit.addEventListener("keydown", (event) => {
    if (event.key === "Enter") applyCustomLimit();
    if (event.key === "Escape") closeCustomLimitModal();
  });
  els.customLimitModal.addEventListener("click", (event) => {
    if (event.target === els.customLimitModal) closeCustomLimitModal();
  });

  els.search.addEventListener("input", renderSuggestions);
  els.search.addEventListener("focus", renderSuggestions);
  els.search.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const firstSuggestion = els.suggestions.querySelector(".suggestion-option");
    if (!firstSuggestion) return;
    event.preventDefault();
    selectOrigin(byCode.get(firstSuggestion.dataset.code));
  });

  els.sameQzp.addEventListener("change", () => {
    els.qzp.disabled = els.sameQzp.checked;
    render();
  });
  els.addForm.addEventListener("submit", addSchoolFromForm);
  els.clearAdded.addEventListener("click", clearAddedSchools);
  els.exportData.addEventListener("click", exportData);
  els.importData.addEventListener("change", importData);
  els.newMunicipality.addEventListener("change", syncMunicipalityCode);
  els.listSearch.addEventListener("input", renderSchoolList);
  els.listBody.addEventListener("click", (event) => {
    const button = event.target.closest(".delete-school");
    if (button) deleteSchool(button.dataset.code);
  });
  els.suggestions.addEventListener("click", (event) => {
    const button = event.target.closest(".suggestion-option");
    if (!button) return;
    selectOrigin(byCode.get(button.dataset.code));
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".autocomplete")) closeSuggestions();
  });

  const defaultSchool = byCode.get("161380") || schools[0];
  if (defaultSchool) {
    els.search.value = optionLabel(defaultSchool);
    render();
  }
})();
