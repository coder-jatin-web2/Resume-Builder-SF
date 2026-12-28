(function () {
  const STORAGE_KEY = "resumestudio_state_v1";
  const { THEMES, createId, createEmptyState, createSampleState } = window.ResumeData;
  const { renderResume, getInitials, escapeHtml, hasAnyContent } = window.ResumeTemplates;

  let state = loadState();
  let activeSection = "personal";
  let zoomMode = "fit"; // "fit" or numeric scale
  let toastTimer = null;
  let saveTimer = null;
  let cloudSaveTimer = null;
  let isDownloadingPdf = false;
  let lastSyncedUserId = null;
  let userEditedLocally = false;

  // Dynamic @page rule so switching A4 / US Letter controls PDF page size
  const pageStyleEl = document.createElement("style");
  pageStyleEl.id = "dynamicPageSize";
  document.head.appendChild(pageStyleEl);

  // Elements
  const el = {
    saveStatus: document.getElementById("saveStatus"),
    workspace: document.getElementById("workspace"),
    progressFill: document.getElementById("progressFill"),
    progressPct: document.getElementById("progressPct"),
    progressHint: document.getElementById("progressHint"),
    sectionNav: document.getElementById("sectionNav"),
    paletteBar: document.getElementById("paletteBar"),
    swatchGroup: document.getElementById("swatchGroup"),
    genSwatchGroup: document.getElementById("genSwatchGroup"),
    ctaTemplateLabel: document.getElementById("ctaTemplateLabel"),

    photoPreview: document.getElementById("photoPreview"),
    photoInitials: document.getElementById("photoInitials"),
    photoImg: document.getElementById("photoImg"),
    photoInput: document.getElementById("photoInput"),
    btnRemovePhoto: document.getElementById("btnRemovePhoto"),

    summaryCount: document.getElementById("summaryCount"),

    experienceList: document.getElementById("experienceList"),
    educationList: document.getElementById("educationList"),
    projectsList: document.getElementById("projectsList"),
    certificationsList: document.getElementById("certificationsList"),
    languagesList: document.getElementById("languagesList"),

    skillInput: document.getElementById("skillInput"),
    skillChipsEditor: document.getElementById("skillChipsEditor"),

    previewStage: document.getElementById("previewStage"),
    previewScaleWrap: document.getElementById("previewScaleWrap"),
    livePreviewHost: document.getElementById("livePreviewHost"),
    zoomLabel: document.getElementById("zoomLabel"),

    generatedOverlay: document.getElementById("generatedOverlay"),
    generatedScroll: document.getElementById("generatedScroll"),
    generatedScaleWrap: document.getElementById("generatedScaleWrap"),
    generatedPreviewHost: document.getElementById("generatedPreviewHost"),
    paperSizeSelect: document.getElementById("paperSizeSelect"),
    printContainer: document.getElementById("printContainer"),
    toast: document.getElementById("toast"),
  };

  /* ---------------- Persistence ---------------- */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = createEmptyState();
        return {
          ...base,
          ...parsed,
          personal: { ...base.personal, ...(parsed.personal || {}) },
          customSection: { ...base.customSection, ...(parsed.customSection || {}) },
          experience: Array.isArray(parsed.experience) ? parsed.experience : [],
          education: Array.isArray(parsed.education) ? parsed.education : [],
          skills: Array.isArray(parsed.skills) ? parsed.skills : [],
          projects: Array.isArray(parsed.projects) ? parsed.projects : [],
          certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
          languages: Array.isArray(parsed.languages) ? parsed.languages : [],
        };
      }
    } catch (err) {
      console.warn("Could not read saved resume state:", err);
    }
    return createSampleState();
  }

  function setSaveStatus(label, dotColor) {
    if (!el.saveStatus) return;
    const textEl = el.saveStatus.querySelector("span:last-child");
    const dotEl = el.saveStatus.querySelector(".save-dot");
    if (textEl) textEl.textContent = label;
    if (dotEl && dotColor) dotEl.style.background = dotColor;
  }

  function scheduleCloudSave() {
    if (!window.ResumeAuth || !window.ResumeAuth.isAuthenticated()) return;
    if (!window.ResumeCloud) return;

    setSaveStatus("Syncing...", "#f59e0b");
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(async () => {
      const res = await window.ResumeCloud.saveResumeToCloud(state);
      if (res.ok) {
        setSaveStatus("Cloud synced", "#059669");
      } else if (!res.skipped) {
        setSaveStatus("Local saved", "#f59e0b");
      }
    }, 1200);
  }

  function scheduleSave() {
    userEditedLocally = true;
    setSaveStatus("Saving...", "#3b82f6");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        if (window.ResumeAuth && window.ResumeAuth.isAuthenticated()) {
          scheduleCloudSave();
        } else {
          setSaveStatus("Saved locally", "#059669");
        }
      } catch (err) {
        setSaveStatus("Storage full", "#dc2626");
      }
    }, 240);
  }

  /* ---------------- Toast ---------------- */
  function showToast(message) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2800);
  }

  /* ---------------- Progress ---------------- */
  function updateProgress() {
    const p = state.personal;
    let score = 0;
    if (p.fullName.trim()) score += 15;
    if (p.jobTitle.trim()) score += 10;
    if (p.email.trim()) score += 10;
    if (p.phone.trim() || p.location.trim()) score += 5;
    if (state.summary.trim().length > 20) score += 15;
    if (state.experience.length > 0) score += 20;
    if (state.education.length > 0) score += 10;
    if (state.skills.length >= 3) score += 10;
    else if (state.skills.length > 0) score += 5;
    if (state.projects.length > 0 || state.certifications.length > 0) score += 5;

    const pct = Math.min(100, score);
    el.progressFill.style.width = `${pct}%`;
    el.progressPct.textContent = `${pct}%`;

    if (pct === 100) {
      el.progressHint.textContent = "Complete! Ready to generate and download PDF.";
    } else if (pct >= 70) {
      el.progressHint.textContent = "Looking great — add optional projects or polish details.";
    } else if (pct >= 35) {
      el.progressHint.textContent = "Good progress — fill in experience, education & skills.";
    } else {
      el.progressHint.textContent = "Add your details to build your resume.";
    }
  }

  /* ---------------- Template & Theme UI ---------------- */
  function renderSwatches() {
    const makeHtml = (compact) =>
      THEMES.map((t) => {
        const active = state.theme === t.id ? "active" : "";
        return `
          <button
            type="button"
            class="swatch-btn ${active}"
            data-theme-id="${t.id}"
            title="${escapeHtml(t.name)}"
            aria-label="${escapeHtml(t.name)}"
            aria-pressed="${state.theme === t.id}"
          >
            <span class="swatch-dot" style="background:${t.swatch}"></span>
            ${compact ? "" : `<span>${escapeHtml(t.name)}</span>`}
          </button>
        `;
      }).join("");

    el.swatchGroup.innerHTML = makeHtml(false);
    el.genSwatchGroup.innerHTML = makeHtml(true);

    document.querySelectorAll("[data-theme-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.theme = btn.dataset.themeId;
        if (state.template !== "colorful") {
          state.template = "colorful";
        }
        syncTemplateControls();
        renderPreviews();
        scheduleSave();
      });
    });
  }

  function syncTemplateControls() {
    const isColorful = state.template === "colorful";

    document.querySelectorAll(".template-option").forEach((card) => {
      const val = card.dataset.templateCard;
      const selected = val === state.template;
      card.classList.toggle("selected", selected);
      const radio = card.querySelector("input[type='radio']");
      if (radio) radio.checked = selected;
    });

    document.querySelectorAll("[data-quick-template]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.quickTemplate === state.template);
    });

    document.querySelectorAll("[data-gen-template]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.genTemplate === state.template);
    });

    el.paletteBar.hidden = !isColorful;
    el.genSwatchGroup.hidden = !isColorful;
    el.ctaTemplateLabel.textContent =
      state.template === "academic"
        ? "Academic Blue selected"
        : isColorful
        ? "Modern Color selected"
        : "Plain Classic (No Color) selected";
    el.paperSizeSelect.value = state.paperSize || "a4";

    updatePageSizeCss();
    renderSwatches();
  }

  function updatePageSizeCss() {
    const size = state.paperSize === "letter" ? "letter" : "A4";
    pageStyleEl.textContent = `@page { size: ${size}; margin: 0; }`;
  }

  /* ---------------- Static Field Sync ---------------- */
  function syncStaticInputs() {
    document.querySelectorAll("[data-bind]").forEach((input) => {
      const path = input.dataset.bind.split(".");
      let val = state;
      for (const key of path) val = val ? val[key] : "";
      if (input.value !== (val || "")) {
        input.value = val || "";
      }
    });
    el.summaryCount.textContent = `${state.summary.length} chars`;
    syncPhotoPreview();
  }

  function syncPhotoPreview() {
    el.photoInitials.textContent = getInitials(state.personal.fullName);
    if (state.personal.photo) {
      el.photoImg.src = state.personal.photo;
      el.photoImg.hidden = false;
      el.photoInitials.hidden = true;
      el.btnRemovePhoto.hidden = false;
    } else {
      el.photoImg.hidden = true;
      el.photoImg.removeAttribute("src");
      el.photoInitials.hidden = false;
      el.btnRemovePhoto.hidden = true;
    }
  }

  /* ---------------- Dynamic Repeater Rendering ---------------- */
  function moveItem(list, index, delta) {
    const next = index + delta;
    if (next < 0 || next >= list.length) return;
    const tmp = list[index];
    list[index] = list[next];
    list[next] = tmp;
  }

  function bindRepeaterActions(container, listKey, rerender) {
    container.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.index);
        const action = btn.dataset.action;
        const list = state[listKey];
        if (action === "delete") {
          list.splice(idx, 1);
        } else if (action === "up") {
          moveItem(list, idx, -1);
        } else if (action === "down") {
          moveItem(list, idx, 1);
        }
        rerender();
        renderPreviews();
        updateProgress();
        scheduleSave();
      });
    });

    container.querySelectorAll("[data-item-field]").forEach((input) => {
      const eventName = input.type === "checkbox" || input.tagName === "SELECT" ? "change" : "input";
      input.addEventListener(eventName, () => {
        const idx = Number(input.dataset.index);
        const field = input.dataset.itemField;
        const item = state[listKey][idx];
        if (!item) return;

        if (input.type === "checkbox") {
          item[field] = input.checked;
          if (field === "current") {
            const endInput = container.querySelector(`[data-index="${idx}"][data-item-field="endDate"]`);
            if (endInput) {
              endInput.disabled = input.checked;
              if (input.checked) {
                endInput.value = "";
                item.endDate = "";
              }
            }
          }
        } else {
          item[field] = input.value;
          // Update card title live when primary label changes
          const titleEl = container.querySelector(`[data-item-title="${idx}"]`);
          if (titleEl && ["role", "company", "degree", "school", "name"].includes(field)) {
            titleEl.textContent = getItemTitle(listKey, item, idx);
          }
        }

        renderPreviews();
        updateProgress();
        scheduleSave();
      });
    });
  }

  function getItemTitle(listKey, item, idx) {
    if (listKey === "experience") {
      return [item.role, item.company].filter(Boolean).join(" at ") || `Experience #${idx + 1}`;
    }
    if (listKey === "education") {
      return [item.degree, item.school].filter(Boolean).join(" — ") || `Education #${idx + 1}`;
    }
    if (listKey === "projects") {
      return item.name || `Project #${idx + 1}`;
    }
    if (listKey === "certifications") {
      return item.name || `Certification #${idx + 1}`;
    }
    if (listKey === "languages") {
      return item.name || `Language #${idx + 1}`;
    }
    return `Item #${idx + 1}`;
  }

  function renderHeaderActions(idx, length) {
    return `
      <div class="repeater-actions">
        <button type="button" class="repeater-btn" data-action="up" data-index="${idx}" title="Move up" aria-label="Move up" ${idx === 0 ? "disabled" : ""}>↑</button>
        <button type="button" class="repeater-btn" data-action="down" data-index="${idx}" title="Move down" aria-label="Move down" ${idx === length - 1 ? "disabled" : ""}>↓</button>
        <button type="button" class="repeater-btn delete" data-action="delete" data-index="${idx}" title="Remove" aria-label="Remove">✕</button>
      </div>
    `;
  }

  function renderExperienceList() {
    if (!state.experience.length) {
      el.experienceList.innerHTML = `<div class="repeater-empty">No work experience added yet. Click <strong>+ Add Role</strong> to add one.</div>`;
      return;
    }

    el.experienceList.innerHTML = state.experience
      .map(
        (exp, idx) => `
        <div class="repeater-item">
          <div class="repeater-item-head">
            <span class="repeater-item-title" data-item-title="${idx}">${escapeHtml(getItemTitle("experience", exp, idx))}</span>
            ${renderHeaderActions(idx, state.experience.length)}
          </div>
          <div class="field-grid">
            <div class="field-group">
              <label>Job Title</label>
              <input type="text" data-index="${idx}" data-item-field="role" value="${escapeHtml(exp.role)}" placeholder="e.g., Software Engineer" />
            </div>
            <div class="field-group">
              <label>Company</label>
              <input type="text" data-index="${idx}" data-item-field="company" value="${escapeHtml(exp.company)}" placeholder="e.g., Acme Corp" />
            </div>
            <div class="field-group">
              <label>Start Date</label>
              <input type="text" data-index="${idx}" data-item-field="startDate" value="${escapeHtml(exp.startDate)}" placeholder="e.g., Jan 2022" />
            </div>
            <div class="field-group">
              <label>End Date</label>
              <input type="text" data-index="${idx}" data-item-field="endDate" value="${escapeHtml(exp.endDate)}" placeholder="e.g., Dec 2024" ${exp.current ? "disabled" : ""} />
              <label class="checkbox-inline">
                <input type="checkbox" data-index="${idx}" data-item-field="current" ${exp.current ? "checked" : ""} />
                Currently working here
              </label>
            </div>
            <div class="field-group field-span-2">
              <label>Location</label>
              <input type="text" data-index="${idx}" data-item-field="location" value="${escapeHtml(exp.location)}" placeholder="e.g., Mumbai, India (Remote)" />
            </div>
            <div class="field-group field-span-2">
              <label>Key Achievements &amp; Responsibilities (one per line)</label>
              <textarea rows="3" data-index="${idx}" data-item-field="description" placeholder="Built new feature X resulting in 25% faster workflows.&#10;Mentored 2 junior engineers...">${escapeHtml(exp.description)}</textarea>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    bindRepeaterActions(el.experienceList, "experience", renderExperienceList);
  }

  function renderEducationList() {
    if (!state.education.length) {
      el.educationList.innerHTML = `<div class="repeater-empty">No education entries yet. Click <strong>+ Add Education</strong> to add one.</div>`;
      return;
    }

    el.educationList.innerHTML = state.education
      .map(
        (edu, idx) => `
        <div class="repeater-item">
          <div class="repeater-item-head">
            <span class="repeater-item-title" data-item-title="${idx}">${escapeHtml(getItemTitle("education", edu, idx))}</span>
            ${renderHeaderActions(idx, state.education.length)}
          </div>
          <div class="field-grid">
            <div class="field-group">
              <label>Degree / Program</label>
              <input type="text" data-index="${idx}" data-item-field="degree" value="${escapeHtml(edu.degree)}" placeholder="e.g., B.Tech in Computer Science" />
            </div>
            <div class="field-group">
              <label>School / University</label>
              <input type="text" data-index="${idx}" data-item-field="school" value="${escapeHtml(edu.school)}" placeholder="e.g., Delhi University" />
            </div>
            <div class="field-group">
              <label>Start Year / Date</label>
              <input type="text" data-index="${idx}" data-item-field="startDate" value="${escapeHtml(edu.startDate)}" placeholder="e.g., 2020" />
            </div>
            <div class="field-group">
              <label>End Year / Date</label>
              <input type="text" data-index="${idx}" data-item-field="endDate" value="${escapeHtml(edu.endDate)}" placeholder="e.g., 2024" />
            </div>
            <div class="field-group">
              <label>Location</label>
              <input type="text" data-index="${idx}" data-item-field="location" value="${escapeHtml(edu.location)}" placeholder="e.g., New Delhi, India" />
            </div>
            <div class="field-group">
              <label>GPA / Percentage / Honors</label>
              <input type="text" data-index="${idx}" data-item-field="grade" value="${escapeHtml(edu.grade)}" placeholder="e.g., CGPA: 8.8 / 10" />
            </div>
            <div class="field-group field-span-2">
              <label>Relevant Coursework / Notes (optional)</label>
              <input type="text" data-index="${idx}" data-item-field="details" value="${escapeHtml(edu.details)}" placeholder="e.g., Data Structures, Algorithms, Machine Learning" />
            </div>
          </div>
        </div>
      `
      )
      .join("");

    bindRepeaterActions(el.educationList, "education", renderEducationList);
  }

  function renderProjectsList() {
    if (!state.projects.length) {
      el.projectsList.innerHTML = `<div class="repeater-empty">No projects added yet. Click <strong>+ Add Project</strong> to showcase your work.</div>`;
      return;
    }

    el.projectsList.innerHTML = state.projects
      .map(
        (proj, idx) => `
        <div class="repeater-item">
          <div class="repeater-item-head">
            <span class="repeater-item-title" data-item-title="${idx}">${escapeHtml(getItemTitle("projects", proj, idx))}</span>
            ${renderHeaderActions(idx, state.projects.length)}
          </div>
          <div class="field-grid">
            <div class="field-group">
              <label>Project Name</label>
              <input type="text" data-index="${idx}" data-item-field="name" value="${escapeHtml(proj.name)}" placeholder="e.g., E-Commerce Storefront" />
            </div>
            <div class="field-group">
              <label>Year / Date</label>
              <input type="text" data-index="${idx}" data-item-field="date" value="${escapeHtml(proj.date)}" placeholder="e.g., 2025" />
            </div>
            <div class="field-group">
              <label>Tech Stack / Role</label>
              <input type="text" data-index="${idx}" data-item-field="tech" value="${escapeHtml(proj.tech)}" placeholder="e.g., React, Node.js, MongoDB" />
            </div>
            <div class="field-group">
              <label>Live / GitHub Link</label>
              <input type="text" data-index="${idx}" data-item-field="link" value="${escapeHtml(proj.link)}" placeholder="e.g., github.com/user/project" />
            </div>
            <div class="field-group field-span-2">
              <label>Description (one bullet per line)</label>
              <textarea rows="2" data-index="${idx}" data-item-field="description" placeholder="Describe what you built and its impact...">${escapeHtml(proj.description)}</textarea>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    bindRepeaterActions(el.projectsList, "projects", renderProjectsList);
  }

  function renderCertificationsList() {
    if (!state.certifications.length) {
      el.certificationsList.innerHTML = `<div class="repeater-empty">No certifications added yet.</div>`;
      return;
    }

    el.certificationsList.innerHTML = state.certifications
      .map(
        (cert, idx) => `
        <div class="repeater-item">
          <div class="repeater-item-head">
            <span class="repeater-item-title" data-item-title="${idx}">${escapeHtml(getItemTitle("certifications", cert, idx))}</span>
            ${renderHeaderActions(idx, state.certifications.length)}
          </div>
          <div class="field-grid">
            <div class="field-group field-span-2">
              <label>Certification / Award Name</label>
              <input type="text" data-index="${idx}" data-item-field="name" value="${escapeHtml(cert.name)}" placeholder="e.g., AWS Cloud Practitioner" />
            </div>
            <div class="field-group">
              <label>Issuing Organization</label>
              <input type="text" data-index="${idx}" data-item-field="issuer" value="${escapeHtml(cert.issuer)}" placeholder="e.g., Amazon Web Services" />
            </div>
            <div class="field-group">
              <label>Date / Year</label>
              <input type="text" data-index="${idx}" data-item-field="date" value="${escapeHtml(cert.date)}" placeholder="e.g., 2024" />
            </div>
          </div>
        </div>
      `
      )
      .join("");

    bindRepeaterActions(el.certificationsList, "certifications", renderCertificationsList);
  }

  function renderLanguagesList() {
    if (!state.languages.length) {
      el.languagesList.innerHTML = `<div class="repeater-empty">No languages added yet.</div>`;
      return;
    }

    const levels = ["Native", "Fluent", "Professional", "Intermediate", "Basic"];
    el.languagesList.innerHTML = state.languages
      .map(
        (lang, idx) => `
        <div class="repeater-item">
          <div class="repeater-item-head">
            <span class="repeater-item-title" data-item-title="${idx}">${escapeHtml(getItemTitle("languages", lang, idx))}</span>
            ${renderHeaderActions(idx, state.languages.length)}
          </div>
          <div class="field-grid">
            <div class="field-group">
              <label>Language</label>
              <input type="text" data-index="${idx}" data-item-field="name" value="${escapeHtml(lang.name)}" placeholder="e.g., English" />
            </div>
            <div class="field-group">
              <label>Proficiency</label>
              <select data-index="${idx}" data-item-field="level">
                ${levels
                  .map(
                    (lv) =>
                      `<option value="${lv}" ${lang.level === lv ? "selected" : ""}>${lv}</option>`
                  )
                  .join("")}
              </select>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    bindRepeaterActions(el.languagesList, "languages", renderLanguagesList);
  }

  function renderSkillsEditor() {
    if (!state.skills.length) {
      el.skillChipsEditor.innerHTML = `<span class="field-hint">No skills added yet. Start typing above!</span>`;
      return;
    }
    el.skillChipsEditor.innerHTML = state.skills
      .map(
        (skill, idx) => `
        <span class="skill-chip-item">
          <span>${escapeHtml(skill)}</span>
          <button type="button" class="skill-chip-remove" data-remove-skill="${idx}" aria-label="Remove ${escapeHtml(skill)}">×</button>
        </span>
      `
      )
      .join("");

    el.skillChipsEditor.querySelectorAll("[data-remove-skill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.skills.splice(Number(btn.dataset.removeSkill), 1);
        renderSkillsEditor();
        renderPreviews();
        updateProgress();
        scheduleSave();
      });
    });
  }

  function addSkillsFromText(raw) {
    const tokens = String(raw || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!tokens.length) return;
    const existing = new Set(state.skills.map((s) => s.toLowerCase()));
    let added = 0;
    tokens.forEach((tok) => {
      if (!existing.has(tok.toLowerCase())) {
        state.skills.push(tok);
        existing.add(tok.toLowerCase());
        added++;
      }
    });
    if (added > 0) {
      renderSkillsEditor();
      renderPreviews();
      updateProgress();
      scheduleSave();
    }
  }

  /* ---------------- Previews & Scaling ---------------- */
  function renderPreviews() {
    const html = renderResume(state);
    el.livePreviewHost.innerHTML = html;
    if (!el.generatedOverlay.hidden) {
      el.generatedPreviewHost.innerHTML = html;
      requestAnimationFrame(applyGeneratedScale);
    }
    requestAnimationFrame(applyPreviewScale);
  }

  function applySheetScale(stageEl, wrapEl, hostEl, scaleOverride) {
    if (!stageEl || !wrapEl || !hostEl) return 1;
    const sheetWidth = state.paperSize === "letter" ? 816 : 794;
    const cs = window.getComputedStyle(stageEl);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const stageWidth = stageEl.clientWidth - padX;
    if (stageWidth <= 0) return 1;

    const scale = scaleOverride != null ? scaleOverride : Math.min(1, stageWidth / sheetWidth);
    wrapEl.style.transform = `scale(${scale})`;
    const sheet = hostEl.querySelector(".resume-sheet");
    const sheetHeight = sheet ? sheet.offsetHeight : 1123;
    wrapEl.style.width = `${sheetWidth}px`;
    wrapEl.style.marginBottom = `${Math.round(sheetHeight * (scale - 1))}px`;
    if (scale < 1) {
      const side = `${Math.round((sheetWidth * (scale - 1)) / 2)}px`;
      wrapEl.style.marginLeft = side;
      wrapEl.style.marginRight = side;
    } else {
      wrapEl.style.marginLeft = "0";
      wrapEl.style.marginRight = "0";
    }
    return scale;
  }

  function applyPreviewScale() {
    const sheetWidth = state.paperSize === "letter" ? 816 : 794;
    const cs = window.getComputedStyle(el.previewStage);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const stageWidth = el.previewStage.clientWidth - padX;
    if (stageWidth <= 0) return;

    let scale;
    if (zoomMode === "fit") {
      scale = Math.min(1, stageWidth / sheetWidth);
      el.zoomLabel.textContent = "Fit";
    } else {
      scale = zoomMode;
      el.zoomLabel.textContent = `${Math.round(scale * 100)}%`;
    }
    applySheetScale(el.previewStage, el.previewScaleWrap, el.livePreviewHost, scale);
  }

  function applyGeneratedScale() {
    if (el.generatedOverlay.hidden) return;
    applySheetScale(el.generatedScroll, el.generatedScaleWrap, el.generatedPreviewHost, null);
  }

  /* ---------------- Section Navigation ---------------- */
  function switchSection(sectionId) {
    activeSection = sectionId;
    el.sectionNav.querySelectorAll(".nav-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.section === sectionId);
    });
    document.querySelectorAll("[data-panel]").forEach((panel) => {
      panel.classList.toggle("active-section", panel.dataset.panel === sectionId);
    });
  }

  /* ---------------- Generate & Print PDF ---------------- */
  function openGeneratedResume() {
    if (!hasAnyContent(state)) {
      switchSection("personal");
      const nameInput = document.getElementById("fullName");
      nameInput.classList.add("input-error");
      nameInput.focus();
      showToast("Please enter at least your name or click Load Sample first.");
      return;
    }

    const nameInput = document.getElementById("fullName");
    if (nameInput) nameInput.classList.remove("input-error");

    el.generatedPreviewHost.innerHTML = renderResume(state);
    el.generatedOverlay.hidden = false;
    document.body.classList.add("modal-open");
    syncTemplateControls();
    requestAnimationFrame(applyGeneratedScale);
    showToast("Resume generated! Choose a style or download as PDF.");
  }

  function closeGeneratedResume() {
    el.generatedOverlay.hidden = true;
    document.body.classList.remove("modal-open");
    requestAnimationFrame(applyPreviewScale);
  }

  function setDownloadButtonsBusy(busy) {
    const mainBtn = document.getElementById("btnDownloadPdf");
    const quickBtn = document.getElementById("btnDownloadQuick");
    [mainBtn, quickBtn].forEach((btn) => {
      if (!btn) return;
      btn.disabled = busy;
      if (busy) {
        btn.dataset.prevHtml = btn.innerHTML;
        btn.textContent = btn === mainBtn ? "Saving PDF..." : "Saving...";
      } else if (btn.dataset.prevHtml) {
        btn.innerHTML = btn.dataset.prevHtml;
        delete btn.dataset.prevHtml;
      }
    });
  }

  function fallbackPrintPdf() {
    updatePageSizeCss();
    el.printContainer.innerHTML = renderResume(state);

    const safeName = (state.personal.fullName || "My")
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const suffix = state.template === "plain" ? "Resume_Plain" : "Resume";
    const prevTitle = document.title;
    document.title = `${safeName || "My"}_${suffix}`;

    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = prevTitle;
      }, 600);
    }, 80);
  }

  async function performPdfPrint() {
    if (isDownloadingPdf) return;
    if (!hasAnyContent(state)) {
      showToast("Add your details before downloading a PDF.");
      return;
    }

    isDownloadingPdf = true;
    setDownloadButtonsBusy(true);
    setSaveStatus("Saving PDF...", "#3b82f6");

    try {
      const cloud = window.ResumeCloud;
      const resumeHtml = renderResume(state);
      const fileName = cloud ? cloud.buildPdfFileName(state) : "Resume.pdf";

      // Generate a real PDF binary so we can BOTH save it in Supabase Storage AND download it
      const pdfBlob = cloud ? await cloud.generatePdfBlob(resumeHtml, state.paperSize) : null;

      if (pdfBlob && cloud) {
        const uploadRes = await cloud.savePdfAndMetadata(state, pdfBlob, fileName);
        if (typeof cloud.downloadPdfForDevice === "function") {
          await cloud.downloadPdfForDevice(pdfBlob, fileName, uploadRes.storagePath);
        } else {
          cloud.downloadBlobLocally(pdfBlob, fileName);
        }

        if (uploadRes.ok) {
          setSaveStatus("Cloud synced", "#059669");
          showToast("PDF downloaded & saved to Supabase!");
        } else {
          setSaveStatus("Local saved", "#f59e0b");
          showToast("PDF downloaded! (Could not upload to cloud — check connection.)");
        }
      } else {
        // Fallback if html2pdf CDN failed to load offline: still persist form data in Supabase
        if (cloud) {
          const saveRes = await cloud.saveResumeToCloud(state);
          setSaveStatus(saveRes.ok ? "Cloud synced" : "Local saved", saveRes.ok ? "#059669" : "#f59e0b");
        }
        showToast("Form saved to Supabase! Opening browser print dialog for PDF...");
        fallbackPrintPdf();
      }
    } catch (err) {
      console.warn("Download/save error:", err);
      showToast("Something went wrong generating PDF. Opening print dialog...");
      fallbackPrintPdf();
    } finally {
      isDownloadingPdf = false;
      setDownloadButtonsBusy(false);
    }
  }

  function downloadPdf() {
    if (!hasAnyContent(state)) {
      showToast("Add your details before downloading a PDF.");
      return;
    }

    if (window.ResumeAuth && typeof window.ResumeAuth.requireAuthForDownload === "function") {
      window.ResumeAuth.requireAuthForDownload(performPdfPrint);
      return;
    }
    showToast("Authentication service unavailable. Please refresh the page.");
  }

  /* ---------------- Photo Upload (resized for localStorage) ---------------- */
  function handlePhotoUpload(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please choose a valid image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        state.personal.photo = canvas.toDataURL("image/jpeg", 0.86);
        syncPhotoPreview();
        renderPreviews();
        scheduleSave();
        showToast("Profile photo updated!");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ---------------- Full Render ---------------- */
  function renderAll() {
    syncTemplateControls();
    syncStaticInputs();
    renderExperienceList();
    renderEducationList();
    renderSkillsEditor();
    renderProjectsList();
    renderCertificationsList();
    renderLanguagesList();
    updateProgress();
    renderPreviews();
  }

  /* ---------------- Event Wiring ---------------- */
  function bindEvents() {
    // Section navigation
    el.sectionNav.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-section]");
      if (btn) switchSection(btn.dataset.section);
    });

    document.querySelectorAll("[data-next]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchSection(btn.dataset.next);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // Mobile editor / preview switch
    document.querySelectorAll("[data-mobile-view]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const view = tab.dataset.mobileView;
        el.workspace.dataset.mobileView = view;
        document.querySelectorAll("[data-mobile-view]").forEach((t) => {
          const active = t.dataset.mobileView === view;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", active);
        });
        if (view === "preview") {
          requestAnimationFrame(applyPreviewScale);
        }
      });
    });

    // Two-way bind static fields
    document.querySelectorAll("[data-bind]").forEach((input) => {
      input.addEventListener("input", () => {
        const keys = input.dataset.bind.split(".");
        let obj = state;
        for (let i = 0; i < keys.length - 1; i++) {
          obj = obj[keys[i]];
        }
        obj[keys[keys.length - 1]] = input.value;

        if (input.id === "fullName") {
          input.classList.remove("input-error");
          syncPhotoPreview();
        }
        if (input.id === "summary") {
          el.summaryCount.textContent = `${input.value.length} chars`;
        }

        renderPreviews();
        updateProgress();
        scheduleSave();
      });
    });

    // Template switchers (editor cards, live preview bar, generated view bar)
    document.querySelectorAll(".template-option input[type='radio']").forEach((radio) => {
      radio.addEventListener("change", () => {
        if (!radio.checked) return;
        state.template = radio.value;
        syncTemplateControls();
        renderPreviews();
        scheduleSave();
      });
    });

    document.querySelectorAll("[data-quick-template]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.template = btn.dataset.quickTemplate;
        syncTemplateControls();
        renderPreviews();
        scheduleSave();
      });
    });

    document.querySelectorAll("[data-gen-template]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.template = btn.dataset.genTemplate;
        syncTemplateControls();
        renderPreviews();
        scheduleSave();
      });
    });

    // Photo controls
    el.photoInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handlePhotoUpload(file);
      e.target.value = "";
    });

    el.btnRemovePhoto.addEventListener("click", () => {
      state.personal.photo = "";
      syncPhotoPreview();
      renderPreviews();
      scheduleSave();
    });

    // Add repeatable entries
    document.getElementById("btnAddExperience").addEventListener("click", () => {
      state.experience.unshift({
        id: createId(),
        role: "",
        company: "",
        location: "",
        startDate: "",
        endDate: "",
        current: false,
        description: "",
      });
      renderExperienceList();
      renderPreviews();
      updateProgress();
      scheduleSave();
    });

    document.getElementById("btnAddEducation").addEventListener("click", () => {
      state.education.push({
        id: createId(),
        degree: "",
        school: "",
        location: "",
        startDate: "",
        endDate: "",
        grade: "",
        details: "",
      });
      renderEducationList();
      renderPreviews();
      updateProgress();
      scheduleSave();
    });

    document.getElementById("btnAddProject").addEventListener("click", () => {
      state.projects.push({
        id: createId(),
        name: "",
        tech: "",
        link: "",
        date: "",
        description: "",
      });
      renderProjectsList();
      renderPreviews();
      updateProgress();
      scheduleSave();
    });

    document.getElementById("btnAddCert").addEventListener("click", () => {
      state.certifications.push({
        id: createId(),
        name: "",
        issuer: "",
        date: "",
      });
      renderCertificationsList();
      renderPreviews();
      updateProgress();
      scheduleSave();
    });

    document.getElementById("btnAddLanguage").addEventListener("click", () => {
      state.languages.push({
        id: createId(),
        name: "",
        level: "Fluent",
      });
      renderLanguagesList();
      renderPreviews();
      updateProgress();
      scheduleSave();
    });

    // Skills input
    document.getElementById("btnAddSkill").addEventListener("click", () => {
      addSkillsFromText(el.skillInput.value);
      el.skillInput.value = "";
      el.skillInput.focus();
    });

    el.skillInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        addSkillsFromText(el.skillInput.value);
        el.skillInput.value = "";
      }
    });

    el.skillInput.addEventListener("paste", () => {
      setTimeout(() => {
        if (el.skillInput.value.includes(",")) {
          addSkillsFromText(el.skillInput.value);
          el.skillInput.value = "";
        }
      }, 0);
    });

    document.querySelectorAll("[data-quick-skill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        addSkillsFromText(btn.dataset.quickSkill);
      });
    });

    // Zoom controls
    document.getElementById("btnZoomOut").addEventListener("click", () => {
      if (zoomMode === "fit") {
        const sheetWidth = state.paperSize === "letter" ? 816 : 794;
        const current = Math.min(1, (el.previewStage.clientWidth - 36) / sheetWidth);
        zoomMode = Math.max(0.4, Math.round((current - 0.1) * 10) / 10);
      } else {
        zoomMode = Math.max(0.4, Math.round((zoomMode - 0.1) * 10) / 10);
      }
      applyPreviewScale();
    });

    document.getElementById("btnZoomIn").addEventListener("click", () => {
      if (zoomMode === "fit") {
        const sheetWidth = state.paperSize === "letter" ? 816 : 794;
        const current = Math.min(1, (el.previewStage.clientWidth - 36) / sheetWidth);
        zoomMode = Math.min(1.15, Math.round((current + 0.1) * 10) / 10);
      } else {
        const next = Math.round((zoomMode + 0.1) * 10) / 10;
        zoomMode = next >= 1.15 ? "fit" : next;
      }
      applyPreviewScale();
    });

    // Sample & Clear (desktop + mobile quick actions)
    const handleLoadSample = () => {
      const keepTemplate = state.template;
      const keepTheme = state.theme;
      state = createSampleState();
      state.template = keepTemplate;
      state.theme = keepTheme;
      renderAll();
      scheduleSave();
      showToast("Sample resume loaded — edit any detail to make it yours!");
    };
    const handleClearAll = () => {
      if (!confirm("Clear all entered resume details and start blank?")) return;
      const keepTemplate = state.template;
      const keepTheme = state.theme;
      state = createEmptyState();
      state.template = keepTemplate;
      state.theme = keepTheme;
      renderAll();
      scheduleSave();
      showToast("Form cleared.");
    };
    document.getElementById("btnLoadSample").addEventListener("click", handleLoadSample);
    document.getElementById("btnClearAll").addEventListener("click", handleClearAll);
    const mobileSample = document.getElementById("btnLoadSampleMobile");
    const mobileClear = document.getElementById("btnClearAllMobile");
    if (mobileSample) mobileSample.addEventListener("click", handleLoadSample);
    if (mobileClear) mobileClear.addEventListener("click", handleClearAll);

    // Generate Resume triggers
    ["btnGenerateTop", "btnGenerateBottom", "btnGenerateSticky"].forEach((id) => {
      document.getElementById(id).addEventListener("click", openGeneratedResume);
    });

    document.getElementById("btnBackToEdit").addEventListener("click", closeGeneratedResume);

    // Paper size
    el.paperSizeSelect.addEventListener("change", () => {
      state.paperSize = el.paperSizeSelect.value;
      updatePageSizeCss();
      renderPreviews();
      scheduleSave();
    });

    // PDF download triggers
    document.getElementById("btnDownloadPdf").addEventListener("click", downloadPdf);
    document.getElementById("btnDownloadQuick").addEventListener("click", downloadPdf);

    // Close modal on Escape (ignore if auth dialog is open on top)
    document.addEventListener("keydown", (e) => {
      const authOverlay = document.getElementById("authOverlay");
      if (authOverlay && !authOverlay.hidden) return;
      if (e.key === "Escape" && !el.generatedOverlay.hidden) {
        closeGeneratedResume();
      }
    });

    // Refit preview on resize / rotation
    window.addEventListener("resize", () => {
      if (el.generatedOverlay.hidden) {
        applyPreviewScale();
      } else {
        applyGeneratedScale();
      }
    });
  }

  async function handleAuthStateChange(user, event) {
    if (!user) {
      lastSyncedUserId = null;
      setSaveStatus("Saved locally", "#059669");
      return;
    }

    if (lastSyncedUserId === user.id && event !== "SIGNED_IN") return;
    lastSyncedUserId = user.id;

    if (!window.ResumeCloud) return;

    // If user just signed in to download their current resume, keep local edits & upload immediately
    const pendingDownload =
      window.ResumeAuth &&
      typeof window.ResumeAuth.hasPendingDownload === "function" &&
      window.ResumeAuth.hasPendingDownload();

    if (pendingDownload) {
      setSaveStatus("Syncing...", "#f59e0b");
      const saveRes = await window.ResumeCloud.saveResumeToCloud(state);
      setSaveStatus(saveRes.ok ? "Cloud synced" : "Local saved", saveRes.ok ? "#059669" : "#f59e0b");
      return;
    }

    // Otherwise check Supabase for a saved resume and hydrate if user hasn't edited locally yet
    const cloudRes = await window.ResumeCloud.loadResumeFromCloud();
    if (cloudRes.ok && cloudRes.resume && cloudRes.resume.form_data && !userEditedLocally) {
      const base = createEmptyState();
      const loaded = cloudRes.resume.form_data;
      state = {
        ...base,
        ...loaded,
        personal: { ...base.personal, ...(loaded.personal || {}) },
        customSection: { ...base.customSection, ...(loaded.customSection || {}) },
        experience: Array.isArray(loaded.experience) ? loaded.experience : [],
        education: Array.isArray(loaded.education) ? loaded.education : [],
        skills: Array.isArray(loaded.skills) ? loaded.skills : [],
        projects: Array.isArray(loaded.projects) ? loaded.projects : [],
        certifications: Array.isArray(loaded.certifications) ? loaded.certifications : [],
        languages: Array.isArray(loaded.languages) ? loaded.languages : [],
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {}
      renderAll();
      setSaveStatus("Cloud synced", "#059669");
      showToast("Loaded your saved resume from Supabase.");
    } else if (hasAnyContent(state)) {
      const saveRes = await window.ResumeCloud.saveResumeToCloud(state);
      setSaveStatus(saveRes.ok ? "Cloud synced" : "Local saved", saveRes.ok ? "#059669" : "#f59e0b");
    } else {
      setSaveStatus("Cloud synced", "#059669");
    }
  }

  // Initialize
  bindEvents();
  renderAll();
  if (window.ResumeAuth && typeof window.ResumeAuth.init === "function") {
    window.ResumeAuth.init({
      onToast: showToast,
      onAuthChange: handleAuthStateChange,
    });
  }
})();
