(function (global) {
  const PDF_BUCKET = "resume-pdfs";

  function getClient() {
    return global.ResumeAuth && typeof global.ResumeAuth.getClient === "function"
      ? global.ResumeAuth.getClient()
      : null;
  }

  function buildPdfFileName(state) {
    const safeName = ((state.personal && state.personal.fullName) || "My")
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const suffix =
      state.template === "plain"
        ? "Resume_Plain"
        : state.template === "academic"
        ? "Resume_Academic"
        : "Resume";
    return `${safeName || "My"}_${suffix}.pdf`;
  }

  function buildResumePayload(userId, state) {
    const p = state.personal || {};
    return {
      user_id: userId,
      full_name: (p.fullName || "").trim() || null,
      job_title: (p.jobTitle || "").trim() || null,
      email: (p.email || "").trim() || null,
      phone: (p.phone || "").trim() || null,
      location: (p.location || "").trim() || null,
      template: state.template === "plain" ? "plain" : "colorful",
      theme: state.template === "academic" ? "academic-navy" : state.theme || "ocean",
      paper_size: state.paperSize === "letter" ? "letter" : "a4",
      form_data: state,
    };
  }

  async function getAuthenticatedUser() {
    const client = getClient();
    if (!client) return null;
    try {
      const { data, error } = await client.auth.getUser();
      if (error || !data || !data.user) return null;
      return data.user;
    } catch (err) {
      return null;
    }
  }

  async function saveResumeToCloud(state) {
    const client = getClient();
    if (!client) return { ok: false, skipped: true };

    const user = await getAuthenticatedUser();
    if (!user) return { ok: false, skipped: true };

    const payload = buildResumePayload(user.id, state);
    const { data, error } = await client
      .from("resumes")
      .upsert(payload, { onConflict: "user_id" })
      .select("id, updated_at")
      .single();

    if (error) {
      console.warn("Supabase resume save failed:", error);
      return { ok: false, error };
    }
    return { ok: true, resume: data };
  }

  async function loadResumeFromCloud() {
    const client = getClient();
    if (!client) return { ok: false, resume: null };

    const user = await getAuthenticatedUser();
    if (!user) return { ok: false, resume: null };

    const { data, error } = await client
      .from("resumes")
      .select("id, form_data, template, theme, paper_size, latest_pdf_name, latest_pdf_at, updated_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.warn("Supabase resume load failed:", error);
      return { ok: false, error };
    }
    return { ok: true, resume: data || null };
  }

  async function waitForImages(container) {
    const imgs = Array.from(container.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
          setTimeout(resolve, 2500);
        });
      })
    );
  }

  async function generatePdfBlob(resumeHtml, paperSize) {
    if (typeof global.html2pdf !== "function") {
      return null;
    }

    const isLetter = paperSize === "letter";
    const sheetWidth = isLetter ? 816 : 794;

    const sandbox = document.createElement("div");
    sandbox.style.position = "fixed";
    sandbox.style.left = "-12000px";
    sandbox.style.top = "0";
    sandbox.style.width = `${sheetWidth}px`;
    sandbox.style.background = "#ffffff";
    sandbox.style.zIndex = "-1";
    sandbox.style.pointerEvents = "none";
    sandbox.setAttribute("aria-hidden", "true");
    sandbox.innerHTML = resumeHtml;
    document.body.appendChild(sandbox);

    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 2000)),
        ]);
      }
      await waitForImages(sandbox);

      const target = sandbox.querySelector(".resume-sheet") || sandbox;
      target.style.boxShadow = "none";
      target.style.margin = "0";
      target.style.width = `${sheetWidth}px`;

      const worker = global
        .html2pdf()
        .set({
          margin: 0,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            logging: false,
            scrollX: 0,
            scrollY: 0,
            windowWidth: sheetWidth,
          },
          jsPDF: {
            unit: "mm",
            format: isLetter ? "letter" : "a4",
            orientation: "portrait",
          },
          pagebreak: { mode: ["css", "legacy"] },
        })
        .from(target);

      const blob = await worker.outputPdf("blob");
      return blob || null;
    } catch (err) {
      console.warn("html2pdf generation failed:", err);
      return null;
    } finally {
      sandbox.remove();
    }
  }

  async function savePdfAndMetadata(state, pdfBlob, fileName) {
    const client = getClient();
    if (!client) return { ok: false, error: new Error("Supabase client unavailable.") };

    const user = await getAuthenticatedUser();
    if (!user) return { ok: false, error: new Error("User not authenticated.") };

    // 1. Ensure the latest form data is saved in public.resumes
    const saveRes = await saveResumeToCloud(state);
    if (!saveRes.ok || !saveRes.resume) {
      return { ok: false, error: saveRes.error || new Error("Could not save resume data.") };
    }
    const resumeId = saveRes.resume.id;

    // 2. Upload PDF binary to private Storage bucket under <user_id>/...
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const safeFile = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${user.id}/${resumeId}_${timestamp}_${safeFile}`;

    const { error: uploadError } = await client.storage
      .from(PDF_BUCKET)
      .upload(storagePath, pdfBlob, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadError) {
      console.warn("Storage PDF upload failed:", uploadError);
      return { ok: false, error: uploadError, formSaved: true };
    }

    const nowIso = new Date().toISOString();

    // 3. Record latest PDF metadata on public.resumes
    await client
      .from("resumes")
      .update({
        latest_pdf_path: storagePath,
        latest_pdf_name: fileName,
        latest_pdf_at: nowIso,
      })
      .eq("id", resumeId);

    // 4. Insert export history row (keeps every downloaded PDF + data snapshot)
    const { error: exportErr } = await client.from("resume_pdf_exports").insert({
      user_id: user.id,
      resume_id: resumeId,
      file_name: fileName,
      storage_path: storagePath,
      file_size_bytes: pdfBlob.size || null,
      template: state.template === "plain" ? "plain" : "colorful",
      theme: state.template === "academic" ? "academic-navy" : state.theme || "ocean",
      paper_size: state.paperSize === "letter" ? "letter" : "a4",
      snapshot_data: state,
    });

    if (exportErr) {
      console.warn("Export history insert failed:", exportErr);
    }

    return {
      ok: true,
      storagePath,
      fileName,
      resumeId,
      exportRecorded: !exportErr,
    };
  }

  function downloadBlobLocally(pdfBlob, fileName) {
    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function downloadPdfForDevice(pdfBlob, fileName, storagePath) {
    const isCapacitorNative =
      Boolean(global.Capacitor && typeof global.Capacitor.isNativePlatform === "function" && global.Capacitor.isNativePlatform()) ||
      /;\s*wv\)/.test(navigator.userAgent || "");

    if (isCapacitorNative && storagePath) {
      const client = getClient();
      if (client) {
        try {
          const { data, error } = await client.storage
            .from(PDF_BUCKET)
            .createSignedUrl(storagePath, 120, { download: fileName });
          if (!error && data && data.signedUrl) {
            window.open(data.signedUrl, "_blank") || (window.location.href = data.signedUrl);
            return;
          }
        } catch (err) {
          console.warn("Signed URL fallback failed:", err);
        }
      }
    }
    downloadBlobLocally(pdfBlob, fileName);
  }

  global.ResumeCloud = {
    PDF_BUCKET,
    buildPdfFileName,
    saveResumeToCloud,
    loadResumeFromCloud,
    generatePdfBlob,
    savePdfAndMetadata,
    downloadBlobLocally,
    downloadPdfForDevice,
  };
})(window);
