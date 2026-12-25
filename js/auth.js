(function (global) {
  // Supabase Project Configuration (publishable client key only — safe for frontend)
  const SUPABASE_URL = "https://lohzbjlerfponcsqzroz.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_9JY7DCOgriQCwmRsaHef1A_stPYplD-";

  let client = null;
  let currentUser = null;
  let pendingCallback = null;
  let modalMode = "signin"; // "signin" | "signup" | "forgot" | "verify" | "reset"
  let lastSignupEmail = "";
  let toastFn = function () {};
  let onAuthChangeFn = function () {};
  let el = {};

  function getRedirectUrl() {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return window.location.origin + window.location.pathname;
    }
    return undefined;
  }

  function friendlyAuthError(error) {
    const msg = (error && error.message) || "Something went wrong. Please try again.";
    const lower = msg.toLowerCase();
    if (lower.includes("invalid login credentials")) {
      return "Incorrect email or password. Please check and try again.";
    }
    if (lower.includes("email not confirmed")) {
      return "Please confirm your email address first using the link we sent to your inbox.";
    }
    if (lower.includes("user already registered")) {
      return "An account with this email already exists. Try signing in instead.";
    }
    if (lower.includes("rate limit") || lower.includes("over_email_send_rate_limit")) {
      return "Too many email requests. Please wait a minute and try again.";
    }
    if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
      return "Network error — please check your internet connection and try again.";
    }
    return msg;
  }

  function setAlert(type, message) {
    if (!el.alert) return;
    if (!message) {
      el.alert.hidden = true;
      el.alert.textContent = "";
      el.alert.className = "auth-alert";
      return;
    }
    el.alert.className = `auth-alert auth-alert-${type}`;
    el.alert.textContent = message;
    el.alert.hidden = false;
  }

  function setSubmitting(form, busy, busyLabel) {
    const btn = form.querySelector("button[type='submit']");
    if (!btn) return;
    if (busy) {
      btn.dataset.originalLabel = btn.textContent;
      btn.textContent = busyLabel || "Please wait...";
      btn.disabled = true;
    } else {
      if (btn.dataset.originalLabel) {
        btn.textContent = btn.dataset.originalLabel;
      }
      btn.disabled = false;
    }
  }

  function setMode(nextMode, options) {
    modalMode = nextMode;
    const opts = options || {};
    if (!opts.keepAlert) setAlert("", "");

    const isTabMode = nextMode === "signin" || nextMode === "signup";
    el.tabs.hidden = !isTabMode;
    el.tabBtns.forEach((btn) => {
      const active = btn.dataset.authTab === nextMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active);
    });

    el.formSignin.hidden = nextMode !== "signin";
    el.formSignup.hidden = nextMode !== "signup";
    el.formForgot.hidden = nextMode !== "forgot";
    el.formReset.hidden = nextMode !== "reset";
    el.verifyPanel.hidden = nextMode !== "verify";

    if (nextMode === "signin") {
      el.title.textContent = opts.title || "Sign in to your account";
      el.subtitle.textContent =
        opts.subtitle ||
        (pendingCallback
          ? "Editing & previewing are free. Sign in to download your PDF resume."
          : "Access your account to download PDF resumes anytime.");
    } else if (nextMode === "signup") {
      el.title.textContent = opts.title || "Create a free account";
      el.subtitle.textContent =
        opts.subtitle ||
        (pendingCallback
          ? "Sign up once in seconds to unlock your PDF resume download."
          : "Free forever — create an account to download your resumes as PDF.");
    } else if (nextMode === "forgot") {
      el.title.textContent = "Reset your password";
      el.subtitle.textContent = "Enter your email and we'll send you a password reset link.";
    } else if (nextMode === "verify") {
      el.title.textContent = "Verify your email";
      el.subtitle.textContent = "One quick step before downloading your resume.";
      el.verifyEmailText.textContent = lastSignupEmail || "your email";
    } else if (nextMode === "reset") {
      el.title.textContent = "Choose a new password";
      el.subtitle.textContent = "Enter a new password (at least 6 characters) for your account.";
    }
  }

  function openModal(mode, options) {
    if (!el.overlay) return;
    setMode(mode || "signin", options);
    el.overlay.hidden = false;
    document.body.classList.add("auth-modal-open");

    requestAnimationFrame(() => {
      const targetInput =
        modalMode === "signin"
          ? document.getElementById("authSigninEmail")
          : modalMode === "signup"
          ? document.getElementById("authSignupName")
          : modalMode === "forgot"
          ? document.getElementById("authForgotEmail")
          : modalMode === "reset"
          ? document.getElementById("authResetPassword")
          : null;
      if (targetInput) targetInput.focus();
    });
  }

  function closeModal(clearPending) {
    if (!el.overlay) return;
    el.overlay.hidden = true;
    document.body.classList.remove("auth-modal-open");
    if (clearPending) pendingCallback = null;
    setAlert("", "");
  }

  function updateAuthUI() {
    const signedIn = Boolean(currentUser);

    if (el.btnOpenAuth) el.btnOpenAuth.hidden = signedIn;
    if (el.userMenu) el.userMenu.hidden = !signedIn;

    if (signedIn && el.userEmail && el.userAvatar) {
      const email = currentUser.email || "";
      const displayName =
        (currentUser.user_metadata && currentUser.user_metadata.full_name) || email;
      el.userEmail.textContent = email;
      el.userEmail.title = displayName;
      el.userAvatar.textContent = (displayName.trim()[0] || "U").toUpperCase();
    }

    // Update lock hint icons on PDF download buttons
    document.querySelectorAll("[data-pdf-lock-icon]").forEach((icon) => {
      icon.hidden = signedIn;
    });
    document.querySelectorAll("[data-pdf-download-icon]").forEach((icon) => {
      icon.hidden = !signedIn;
    });

    const genTip = document.getElementById("generatedAuthNote");
    if (genTip) {
      genTip.hidden = signedIn;
    }
  }

  function runPendingDownload() {
    if (typeof pendingCallback === "function") {
      const cb = pendingCallback;
      pendingCallback = null;
      closeModal(false);
      setTimeout(() => cb(), 180);
    }
  }

  async function requireAuthForDownload(onAllowed) {
    if (!client) {
      toastFn("Authentication service could not load. Please check your internet connection and refresh.");
      return;
    }

    try {
      // Verify the session server-side with Supabase Auth
      const { data, error } = await client.auth.getUser();
      if (!error && data && data.user) {
        currentUser = data.user;
        updateAuthUI();
        onAllowed();
        return;
      }
    } catch (err) {
      console.warn("Auth verification error:", err);
    }

    currentUser = null;
    updateAuthUI();
    pendingCallback = onAllowed;
    openModal("signin");
  }

  function bindElements() {
    el = {
      btnOpenAuth: document.getElementById("btnOpenAuth"),
      userMenu: document.getElementById("userMenu"),
      userAvatar: document.getElementById("userAvatar"),
      userEmail: document.getElementById("userEmail"),
      btnSignOut: document.getElementById("btnSignOut"),

      overlay: document.getElementById("authOverlay"),
      btnClose: document.getElementById("btnCloseAuth"),
      title: document.getElementById("authTitle"),
      subtitle: document.getElementById("authSubtitle"),
      tabs: document.getElementById("authTabs"),
      tabBtns: document.querySelectorAll("[data-auth-tab]"),
      alert: document.getElementById("authAlert"),

      formSignin: document.getElementById("formSignin"),
      formSignup: document.getElementById("formSignup"),
      formForgot: document.getElementById("formForgot"),
      formReset: document.getElementById("formReset"),
      verifyPanel: document.getElementById("authVerifyPanel"),
      verifyEmailText: document.getElementById("verifyEmailText"),

      btnForgotLink: document.getElementById("btnForgotLink"),
      btnBackToSignin: document.getElementById("btnBackToSignin"),
      btnResendVerify: document.getElementById("btnResendVerify"),
      btnVerifyToSignin: document.getElementById("btnVerifyToSignin"),
    };
  }

  function bindEvents() {
    if (el.btnOpenAuth) {
      el.btnOpenAuth.addEventListener("click", () => {
        pendingCallback = null;
        openModal("signin");
      });
    }

    if (el.btnClose) {
      el.btnClose.addEventListener("click", () => closeModal(true));
    }

    if (el.overlay) {
      el.overlay.addEventListener("click", (e) => {
        if (e.target === el.overlay) closeModal(true);
      });
    }

    el.tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.authTab));
    });

    if (el.btnForgotLink) {
      el.btnForgotLink.addEventListener("click", () => setMode("forgot"));
    }

    if (el.btnBackToSignin) {
      el.btnBackToSignin.addEventListener("click", () => setMode("signin"));
    }

    if (el.btnVerifyToSignin) {
      el.btnVerifyToSignin.addEventListener("click", () => {
        const signinEmail = document.getElementById("authSigninEmail");
        if (signinEmail && lastSignupEmail) signinEmail.value = lastSignupEmail;
        setMode("signin");
      });
    }

    // Password visibility toggles
    document.querySelectorAll("[data-toggle-pw]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.dataset.togglePw);
        if (!input) return;
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.textContent = show ? "Hide" : "Show";
      });
    });

    // Sign In
    if (el.formSignin) {
      el.formSignin.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!client) return setAlert("error", "Auth client not initialized. Check your connection and reload.");

        const email = document.getElementById("authSigninEmail").value.trim();
        const password = document.getElementById("authSigninPassword").value;
        if (!email || !password) {
          return setAlert("error", "Please enter both your email and password.");
        }

        setAlert("", "");
        setSubmitting(el.formSignin, true, "Signing in...");
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        setSubmitting(el.formSignin, false);

        if (error) {
          if (error.message && error.message.toLowerCase().includes("email not confirmed")) {
            lastSignupEmail = email;
          }
          return setAlert("error", friendlyAuthError(error));
        }

        currentUser = data.user;
        updateAuthUI();
        el.formSignin.reset();
        toastFn(`Signed in as ${currentUser.email}`);

        if (pendingCallback) {
          runPendingDownload();
        } else {
          closeModal(false);
        }
      });
    }

    // Sign Up
    if (el.formSignup) {
      el.formSignup.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!client) return setAlert("error", "Auth client not initialized. Check your connection and reload.");

        const fullName = document.getElementById("authSignupName").value.trim();
        const email = document.getElementById("authSignupEmail").value.trim();
        const password = document.getElementById("authSignupPassword").value;
        const confirmPw = document.getElementById("authSignupConfirm").value;

        if (!email || !password) {
          return setAlert("error", "Please enter your email and a password.");
        }
        if (password.length < 6) {
          return setAlert("error", "Password must be at least 6 characters long.");
        }
        if (password !== confirmPw) {
          return setAlert("error", "Passwords do not match.");
        }

        setAlert("", "");
        setSubmitting(el.formSignup, true, "Creating account...");
        const options = {
          data: fullName ? { full_name: fullName } : undefined,
        };
        const redirectTo = getRedirectUrl();
        if (redirectTo) options.emailRedirectTo = redirectTo;

        const { data, error } = await client.auth.signUp({
          email,
          password,
          options,
        });
        setSubmitting(el.formSignup, false);

        if (error) {
          return setAlert("error", friendlyAuthError(error));
        }

        // Supabase returns empty identities array if account already exists when email confirm is on
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          return setAlert("error", "An account with this email already exists. Please sign in instead.");
        }

        lastSignupEmail = email;
        el.formSignup.reset();

        if (data.session && data.user) {
          // Email confirmation disabled → user is logged in immediately
          currentUser = data.user;
          updateAuthUI();
          toastFn("Account created! You're now signed in.");
          if (pendingCallback) {
            runPendingDownload();
          } else {
            closeModal(false);
          }
        } else {
          // Email confirmation required
          setMode("verify", { keepAlert: false });
          setAlert(
            "success",
            "Account created! Check your inbox for the verification link, then sign in to download your PDF."
          );
        }
      });
    }

    // Resend verification email
    if (el.btnResendVerify) {
      el.btnResendVerify.addEventListener("click", async () => {
        if (!client || !lastSignupEmail) return;
        el.btnResendVerify.disabled = true;
        el.btnResendVerify.textContent = "Sending...";
        const { error } = await client.auth.resend({
          type: "signup",
          email: lastSignupEmail,
          options: { emailRedirectTo: getRedirectUrl() },
        });
        el.btnResendVerify.disabled = false;
        el.btnResendVerify.textContent = "Resend Verification Email";

        if (error) {
          setAlert("error", friendlyAuthError(error));
        } else {
          setAlert("success", `Verification email re-sent to ${lastSignupEmail}.`);
        }
      });
    }

    // Forgot Password
    if (el.formForgot) {
      el.formForgot.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!client) return setAlert("error", "Auth client not initialized.");

        const email = document.getElementById("authForgotEmail").value.trim();
        if (!email) return setAlert("error", "Please enter your email address.");

        setAlert("", "");
        setSubmitting(el.formForgot, true, "Sending link...");
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: getRedirectUrl(),
        });
        setSubmitting(el.formForgot, false);

        if (error) return setAlert("error", friendlyAuthError(error));
        setAlert(
          "success",
          "If an account exists for that email, a password reset link has been sent."
        );
      });
    }

    // Reset Password (after clicking recovery email link)
    if (el.formReset) {
      el.formReset.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!client) return setAlert("error", "Auth client not initialized.");

        const newPassword = document.getElementById("authResetPassword").value;
        if (newPassword.length < 6) {
          return setAlert("error", "Password must be at least 6 characters long.");
        }

        setAlert("", "");
        setSubmitting(el.formReset, true, "Updating...");
        const { error } = await client.auth.updateUser({ password: newPassword });
        setSubmitting(el.formReset, false);

        if (error) return setAlert("error", friendlyAuthError(error));
        el.formReset.reset();
        toastFn("Password updated successfully!");
        closeModal(false);
      });
    }

    // Sign Out
    if (el.btnSignOut) {
      el.btnSignOut.addEventListener("click", async () => {
        if (!client) return;
        const { error } = await client.auth.signOut();
        if (error) {
          toastFn(friendlyAuthError(error));
          return;
        }
        currentUser = null;
        pendingCallback = null;
        updateAuthUI();
        toastFn("Signed out.");
      });
    }

    // Close on Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && el.overlay && !el.overlay.hidden) {
        closeModal(true);
      }
    });
  }

  async function init(options) {
    toastFn = (options && options.onToast) || toastFn;
    onAuthChangeFn = (options && options.onAuthChange) || onAuthChangeFn;
    bindElements();
    bindEvents();

    if (!global.supabase || typeof global.supabase.createClient !== "function") {
      console.warn("Supabase JS library not loaded.");
      updateAuthUI();
      onAuthChangeFn(null, "NO_CLIENT");
      return;
    }

    client = global.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });

    // Listen for auth state changes (initial session, sign in, sign out, recovery)
    client.auth.onAuthStateChange((event, session) => {
      currentUser = session && session.user ? session.user : null;
      updateAuthUI();
      onAuthChangeFn(currentUser, event);

      if (event === "PASSWORD_RECOVERY") {
        openModal("reset");
      } else if (event === "SIGNED_IN" && pendingCallback) {
        runPendingDownload();
      }
    });

    // Validate any persisted session
    try {
      const { data } = await client.auth.getUser();
      currentUser = data && data.user ? data.user : null;
    } catch (err) {
      currentUser = null;
    }
    updateAuthUI();
    onAuthChangeFn(currentUser, "INITIAL");
  }

  global.ResumeAuth = {
    init,
    requireAuthForDownload,
    openModal,
    closeModal,
    getClient: () => client,
    hasPendingDownload: () => Boolean(pendingCallback),
    isAuthenticated: () => Boolean(currentUser),
    getUser: () => currentUser,
  };
})(window);
