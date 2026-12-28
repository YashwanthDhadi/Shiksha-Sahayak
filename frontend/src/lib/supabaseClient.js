import { createClient } from "@supabase/supabase-js";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const BUILD_SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const BUILD_SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export let isSupabaseConfigured = Boolean(BUILD_SUPABASE_URL && BUILD_SUPABASE_ANON_KEY);

export let supabase = isSupabaseConfigured
  ? createClient(BUILD_SUPABASE_URL, BUILD_SUPABASE_ANON_KEY)
  : null;

let _initPromise = null;

export async function ensureSupabaseReady() {
  if (supabase) {
    return true;
  }
  if (!_initPromise) {
    _initPromise = fetch(`${API_BASE_URL}/api/client-config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (cfg?.supabase_url && cfg?.supabase_anon_key) {
          supabase = createClient(cfg.supabase_url, cfg.supabase_anon_key);
          isSupabaseConfigured = true;
          return true;
        }
        return false;
      })
      .catch(() => false);
  }
  return _initPromise;
}

export function isCloudAuthConfigured() {
  return Boolean(supabase);
}

const LOCAL_SESSION_KEY = "shiksha_sahayak_session";

function emailToTeacherId(email) {
  const cleaned = email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `teacher-${cleaned || "local"}`;
}

export function saveLocalSession(session) {
  try {
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota issues in private browsing
  }
}

export function clearLocalSession() {
  try {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getLocalSession() {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function getActiveSession() {
  await ensureSupabaseReady();
  const local = getLocalSession();
  if (local?.teacherId) {
    return local;
  }
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.user) {
      const user = data.session.user;
      return {
        teacherId: user.id,
        email: user.email || "",
        isDemo: false,
        authMode: "cloud",
      };
    }
  }
  return null;
}

export function signInAsDemoTeacher() {
  const session = {
    teacherId: "demo-priya",
    email: "priya.sharma@gpsrampur.edu.in",
    displayName: "Priya Sharma",
    isDemo: true,
    authMode: "demo",
  };
  saveLocalSession(session);
  return session;
}

export async function signInWithEmail(email, password) {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !password) {
    throw new Error("Please enter both your email address and password.");
  }

  await ensureSupabaseReady();
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });
    if (error) {
      throw new Error(error.message || "Could not sign in. Please check your details.");
    }
    const session = {
      teacherId: data.user.id,
      email: data.user.email || trimmedEmail,
      isDemo: false,
      authMode: "cloud",
    };
    saveLocalSession(session);
    return session;
  }

  const session = {
    teacherId: emailToTeacherId(trimmedEmail),
    email: trimmedEmail,
    isDemo: false,
    authMode: "local",
  };
  saveLocalSession(session);
  return session;
}

export async function signUpWithEmail(email, password, fullName = "") {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || password.length < 6) {
    throw new Error("Please enter a valid email and a password of at least 6 characters.");
  }

  await ensureSupabaseReady();
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        data: { full_name: fullName.trim() || "Teacher" },
      },
    });
    if (error) {
      throw new Error(error.message || "Could not create your account right now.");
    }
    if (!data.user) {
      throw new Error("Account created! Please check your email inbox to verify before signing in.");
    }
    const session = {
      teacherId: data.user.id,
      email: data.user.email || trimmedEmail,
      displayName: fullName.trim() || undefined,
      isDemo: false,
      authMode: "cloud",
      needsSetup: true,
    };
    saveLocalSession(session);
    return session;
  }

  const session = {
    teacherId: emailToTeacherId(trimmedEmail),
    email: trimmedEmail,
    displayName: fullName.trim() || undefined,
    isDemo: false,
    authMode: "local",
    needsSetup: true,
  };
  saveLocalSession(session);
  return session;
}

export async function signOutTeacher() {
  clearLocalSession();
  if (supabase) {
    await supabase.auth.signOut().catch(() => {});
  }
}
