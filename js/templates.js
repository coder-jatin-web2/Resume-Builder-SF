(function (global) {
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toLines(text) {
    return String(text || "")
      .split(/\r?\n/)
      .map((line) => line.replace(/^[\s•\-*]+/, "").trim())
      .filter(Boolean);
  }

  function formatDateRange(start, end, current) {
    const s = String(start || "").trim();
    const e = current ? "Present" : String(end || "").trim();
    if (s && e) return `${s} – ${e}`;
    return s || e || "";
  }

  function getInitials(name) {
    const parts = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return "RS";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function cleanUrl(url) {
    return String(url || "")
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/$/, "");
  }

  function hasAnyContent(state) {
    const p = state.personal || {};
    return Boolean(
      p.fullName ||
        p.jobTitle ||
        p.email ||
        p.phone ||
        state.summary ||
        state.experience.length ||
        state.education.length ||
        state.skills.length ||
        state.projects.length ||
        state.certifications.length ||
        state.languages.length ||
        (state.customSection && (state.customSection.title || state.customSection.content))
    );
  }

  function renderPlainTemplate(state, paperClass) {
    const p = state.personal || {};
    const contacts = [
      p.email,
      p.phone,
      p.location,
      cleanUrl(p.website),
      cleanUrl(p.linkedin),
      cleanUrl(p.github),
    ].filter(Boolean);

    const summaryText = String(state.summary || "").trim();
    const customLines = toLines(state.customSection && state.customSection.content);
    const customTitle = String((state.customSection && state.customSection.title) || "").trim();

    if (!hasAnyContent(state)) {
      return `
        <article class="resume-sheet resume-plain ${paperClass}">
          <div class="resume-empty-placeholder">
            <h3>Plain Classic Resume Preview</h3>
            <p>Start entering your details on the left — or click <strong>Load Sample</strong> in the top bar to see how this black-and-white resume looks filled out.</p>
          </div>
        </article>
      `;
    }

    return `
      <article class="resume-sheet resume-plain ${paperClass}">
        <header class="rp-header">
          <h1 class="rp-name">${escapeHtml(p.fullName || "Your Name")}</h1>
          ${p.jobTitle ? `<p class="rp-title">${escapeHtml(p.jobTitle)}</p>` : ""}
          ${
            contacts.length
              ? `<div class="rp-contact">
                  ${contacts.map((c) => `<span class="rp-contact-item">${escapeHtml(c)}</span>`).join("")}
                </div>`
              : ""
          }
        </header>

        ${
          summaryText
            ? `<section class="rp-section">
                <h2 class="rp-section-title">Summary</h2>
                <p class="rp-summary">${escapeHtml(summaryText)}</p>
              </section>`
            : ""
        }

        ${
          state.experience.length
            ? `<section class="rp-section">
                <h2 class="rp-section-title">Experience</h2>
                ${state.experience
                  .map((exp) => {
                    const range = formatDateRange(exp.startDate, exp.endDate, exp.current);
                    const bullets = toLines(exp.description);
                    const subLeft = exp.company || "";
                    const subRight = exp.location || "";
                    return `
                      <div class="rp-entry">
                        <div class="rp-entry-top">
                          <span class="rp-entry-role">${escapeHtml(exp.role || "Role Title")}</span>
                          ${range ? `<span class="rp-entry-date">${escapeHtml(range)}</span>` : ""}
                        </div>
                        ${
                          subLeft || subRight
                            ? `<div class="rp-entry-sub">
                                <span>${escapeHtml(subLeft)}</span>
                                <span>${escapeHtml(subRight)}</span>
                              </div>`
                            : ""
                        }
                        ${
                          bullets.length
                            ? `<ul class="rp-bullets">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
                            : ""
                        }
                      </div>
                    `;
                  })
                  .join("")}
              </section>`
            : ""
        }

        ${
          state.education.length
            ? `<section class="rp-section">
                <h2 class="rp-section-title">Education</h2>
                ${state.education
                  .map((edu) => {
                    const range = formatDateRange(edu.startDate, edu.endDate, false);
                    const meta = [edu.school, edu.location].filter(Boolean).join(", ");
                    return `
                      <div class="rp-entry">
                        <div class="rp-entry-top">
                          <span class="rp-entry-role">${escapeHtml(edu.degree || "Degree")}</span>
                          ${range ? `<span class="rp-entry-date">${escapeHtml(range)}</span>` : ""}
                        </div>
                        ${
                          meta || edu.grade
                            ? `<div class="rp-entry-sub">
                                <span>${escapeHtml(meta)}</span>
                                <span>${escapeHtml(edu.grade || "")}</span>
                              </div>`
                            : ""
                        }
                        ${edu.details ? `<p class="rp-summary" style="margin-top:3px;font-size:12px;">${escapeHtml(edu.details)}</p>` : ""}
                      </div>
                    `;
                  })
                  .join("")}
              </section>`
            : ""
        }

        ${
          state.projects.length
            ? `<section class="rp-section">
                <h2 class="rp-section-title">Projects</h2>
                ${state.projects
                  .map((proj) => {
                    const bullets = toLines(proj.description);
                    const sub = [proj.tech, cleanUrl(proj.link)].filter(Boolean).join(" • ");
                    return `
                      <div class="rp-entry">
                        <div class="rp-entry-top">
                          <span class="rp-entry-role">${escapeHtml(proj.name || "Project Name")}</span>
                          ${proj.date ? `<span class="rp-entry-date">${escapeHtml(proj.date)}</span>` : ""}
                        </div>
                        ${sub ? `<div class="rp-entry-sub"><span>${escapeHtml(sub)}</span></div>` : ""}
                        ${
                          bullets.length
                            ? `<ul class="rp-bullets">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
                            : ""
                        }
                      </div>
                    `;
                  })
                  .join("")}
              </section>`
            : ""
        }

        ${
          state.skills.length
            ? `<section class="rp-section">
                <h2 class="rp-section-title">Skills</h2>
                <p class="rp-skills-text">${state.skills.map((s) => escapeHtml(s)).join(" • ")}</p>
              </section>`
            : ""
        }

        ${
          state.certifications.length
            ? `<section class="rp-section">
                <h2 class="rp-section-title">Certifications &amp; Awards</h2>
                <div class="rp-inline-list">
                  ${state.certifications
                    .map((c) => {
                      const extra = [c.issuer, c.date].filter(Boolean).join(", ");
                      return `<div class="rp-inline-item"><strong>${escapeHtml(c.name || "Certification")}</strong>${extra ? ` <span>— ${escapeHtml(extra)}</span>` : ""}</div>`;
                    })
                    .join("")}
                </div>
              </section>`
            : ""
        }

        ${
          state.languages.length
            ? `<section class="rp-section">
                <h2 class="rp-section-title">Languages</h2>
                <p class="rp-skills-text">${state.languages
                  .map((l) => `<strong>${escapeHtml(l.name)}</strong>${l.level ? ` (${escapeHtml(l.level)})` : ""}`)
                  .join(" • ")}</p>
              </section>`
            : ""
        }

        ${
          customLines.length
            ? `<section class="rp-section">
                <h2 class="rp-section-title">${escapeHtml(customTitle || "Additional Information")}</h2>
                <ul class="rp-bullets">
                  ${customLines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
                </ul>
              </section>`
            : ""
        }
      </article>
    `;
  }

  const ICONS = {
    mail: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg>`,
    phone: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
    location: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
    globe: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
    linkedin: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>`,
    github: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>`,
  };

  function renderColorfulTemplate(state, paperClass) {
    const p = state.personal || {};
    const theme = state.theme || "ocean";

    const contactItems = [
      p.email ? { icon: ICONS.mail, text: p.email } : null,
      p.phone ? { icon: ICONS.phone, text: p.phone } : null,
      p.location ? { icon: ICONS.location, text: p.location } : null,
      p.website ? { icon: ICONS.globe, text: cleanUrl(p.website) } : null,
      p.linkedin ? { icon: ICONS.linkedin, text: cleanUrl(p.linkedin) } : null,
      p.github ? { icon: ICONS.github, text: cleanUrl(p.github) } : null,
    ].filter(Boolean);

    const summaryText = String(state.summary || "").trim();
    const customLines = toLines(state.customSection && state.customSection.content);
    const customTitle = String((state.customSection && state.customSection.title) || "").trim();

    if (!hasAnyContent(state)) {
      return `
        <article class="resume-sheet resume-colorful ${paperClass}" data-theme="${escapeHtml(theme)}">
          <aside class="rc-sidebar">
            <div class="rc-avatar-wrap">
              <div class="rc-avatar">RS</div>
            </div>
            <div class="rc-side-section">
              <h2 class="rc-side-title">Contact</h2>
              <p style="font-size:11px;color:rgba(255,255,255,0.75);line-height:1.5;">Your email, phone, location, and links will appear here.</p>
            </div>
            <div class="rc-side-section">
              <h2 class="rc-side-title">Skills</h2>
              <div class="rc-skills-grid">
                <span class="rc-skill-chip">Skill 1</span>
                <span class="rc-skill-chip">Skill 2</span>
                <span class="rc-skill-chip">Skill 3</span>
              </div>
            </div>
          </aside>
          <main class="rc-main">
            <div class="resume-empty-placeholder" style="padding: 80px 24px;">
              <h3>Modern Color Resume Preview</h3>
              <p>Enter your details on the left or click <strong>Load Sample</strong> to instantly preview this colorful two-column resume.</p>
            </div>
          </main>
        </article>
      `;
    }

    return `
      <article class="resume-sheet resume-colorful ${paperClass}" data-theme="${escapeHtml(theme)}">
        <aside class="rc-sidebar">
          <div class="rc-avatar-wrap">
            <div class="rc-avatar">
              ${
                p.photo
                  ? `<img src="${escapeHtml(p.photo)}" alt="${escapeHtml(p.fullName || "Profile")}" />`
                  : escapeHtml(getInitials(p.fullName))
              }
            </div>
          </div>

          ${
            contactItems.length
              ? `<section class="rc-side-section">
                  <h2 class="rc-side-title">Contact</h2>
                  <div class="rc-contact-list">
                    ${contactItems
                      .map(
                        (item) => `
                        <div class="rc-contact-item">
                          <span class="rc-icon" aria-hidden="true">${item.icon}</span>
                          <span>${escapeHtml(item.text)}</span>
                        </div>
                      `
                      )
                      .join("")}
                  </div>
                </section>`
              : ""
          }

          ${
            state.skills.length
              ? `<section class="rc-side-section">
                  <h2 class="rc-side-title">Skills</h2>
                  <div class="rc-skills-grid">
                    ${state.skills.map((skill) => `<span class="rc-skill-chip">${escapeHtml(skill)}</span>`).join("")}
                  </div>
                </section>`
              : ""
          }

          ${
            state.languages.length
              ? `<section class="rc-side-section">
                  <h2 class="rc-side-title">Languages</h2>
                  <div>
                    ${state.languages
                      .map(
                        (l) => `
                        <div class="rc-lang-item">
                          <span>${escapeHtml(l.name)}</span>
                          ${l.level ? `<span class="rc-lang-level">${escapeHtml(l.level)}</span>` : ""}
                        </div>
                      `
                      )
                      .join("")}
                  </div>
                </section>`
              : ""
          }

          ${
            state.certifications.length
              ? `<section class="rc-side-section">
                  <h2 class="rc-side-title">Certifications</h2>
                  ${state.certifications
                    .map((c) => {
                      const meta = [c.issuer, c.date].filter(Boolean).join(" • ");
                      return `
                        <div class="rc-cert-item">
                          <div class="rc-cert-name">${escapeHtml(c.name || "Certification")}</div>
                          ${meta ? `<div class="rc-cert-meta">${escapeHtml(meta)}</div>` : ""}
                        </div>
                      `;
                    })
                    .join("")}
                </section>`
              : ""
          }
        </aside>

        <main class="rc-main">
          <header class="rc-hero">
            <h1 class="rc-name">${escapeHtml(p.fullName || "Your Name")}</h1>
            ${p.jobTitle ? `<div class="rc-role">${escapeHtml(p.jobTitle)}</div>` : ""}
          </header>

          ${
            summaryText
              ? `<section class="rc-section">
                  <h2 class="rc-section-title"><span class="rc-section-dot" aria-hidden="true"></span>Profile Summary</h2>
                  <p class="rc-summary-box">${escapeHtml(summaryText)}</p>
                </section>`
              : ""
          }

          ${
            state.experience.length
              ? `<section class="rc-section">
                  <h2 class="rc-section-title"><span class="rc-section-dot" aria-hidden="true"></span>Work Experience</h2>
                  <div class="rc-timeline">
                    ${state.experience
                      .map((exp) => {
                        const range = formatDateRange(exp.startDate, exp.endDate, exp.current);
                        const bullets = toLines(exp.description);
                        return `
                          <div class="rc-entry">
                            <div class="rc-entry-head">
                              <span class="rc-entry-role">${escapeHtml(exp.role || "Role Title")}</span>
                              ${range ? `<span class="rc-date-pill">${escapeHtml(range)}</span>` : ""}
                            </div>
                            ${
                              exp.company || exp.location
                                ? `<div class="rc-entry-sub">${escapeHtml(exp.company || "")}${exp.company && exp.location ? ` <span>• ${escapeHtml(exp.location)}</span>` : exp.location ? `<span>${escapeHtml(exp.location)}</span>` : ""}</div>`
                                : ""
                            }
                            ${
                              bullets.length
                                ? `<ul class="rc-bullets">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
                                : ""
                            }
                          </div>
                        `;
                      })
                      .join("")}
                  </div>
                </section>`
              : ""
          }

          ${
            state.education.length
              ? `<section class="rc-section">
                  <h2 class="rc-section-title"><span class="rc-section-dot" aria-hidden="true"></span>Education</h2>
                  <div class="rc-timeline">
                    ${state.education
                      .map((edu) => {
                        const range = formatDateRange(edu.startDate, edu.endDate, false);
                        return `
                          <div class="rc-entry">
                            <div class="rc-entry-head">
                              <span class="rc-entry-role">${escapeHtml(edu.degree || "Degree")}</span>
                              ${range ? `<span class="rc-date-pill">${escapeHtml(range)}</span>` : ""}
                            </div>
                            ${
                              edu.school || edu.location
                                ? `<div class="rc-entry-sub">${escapeHtml(edu.school || "")}${edu.school && edu.location ? ` <span>• ${escapeHtml(edu.location)}</span>` : edu.location ? `<span>${escapeHtml(edu.location)}</span>` : ""}</div>`
                                : ""
                            }
                            ${edu.grade ? `<p style="font-size:11.3px;font-weight:600;color:#334155;margin-top:3px;">${escapeHtml(edu.grade)}</p>` : ""}
                            ${edu.details ? `<p style="font-size:11.3px;color:#475569;margin-top:2px;">${escapeHtml(edu.details)}</p>` : ""}
                          </div>
                        `;
                      })
                      .join("")}
                  </div>
                </section>`
              : ""
          }

          ${
            state.projects.length
              ? `<section class="rc-section">
                  <h2 class="rc-section-title"><span class="rc-section-dot" aria-hidden="true"></span>Projects</h2>
                  <div class="rc-timeline" style="gap:9px;">
                    ${state.projects
                      .map((proj) => {
                        const bullets = toLines(proj.description);
                        const sub = [proj.tech, cleanUrl(proj.link)].filter(Boolean).join(" • ");
                        return `
                          <div class="rc-project-card">
                            <div class="rc-entry-head">
                              <span class="rc-entry-role">${escapeHtml(proj.name || "Project Name")}</span>
                              ${proj.date ? `<span class="rc-date-pill">${escapeHtml(proj.date)}</span>` : ""}
                            </div>
                            ${sub ? `<div class="rc-entry-sub">${escapeHtml(sub)}</div>` : ""}
                            ${
                              bullets.length
                                ? `<ul class="rc-bullets">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
                                : ""
                            }
                          </div>
                        `;
                      })
                      .join("")}
                  </div>
                </section>`
              : ""
          }

          ${
            customLines.length
              ? `<section class="rc-section">
                  <h2 class="rc-section-title"><span class="rc-section-dot" aria-hidden="true"></span>${escapeHtml(customTitle || "Additional Information")}</h2>
                  <div class="rc-custom-list">
                    ${customLines.map((line) => `<span class="rc-custom-pill">${escapeHtml(line)}</span>`).join("")}
                  </div>
                </section>`
              : ""
          }
        </main>
      </article>
    `;
  }

  function renderResume(state) {
    const paperClass = state.paperSize === "letter" ? "paper-letter" : "paper-a4";
    if (state.template === "plain") {
      return renderPlainTemplate(state, paperClass);
    }
    return renderColorfulTemplate(state, paperClass);
  }

  global.ResumeTemplates = {
    renderResume,
    getInitials,
    escapeHtml,
    hasAnyContent,
  };
})(window);
