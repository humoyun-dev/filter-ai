const KEY = "filterai-preferences";

type Preferences = {
  theme: "light" | "dark" | "system";
  language: "en" | "uz";
  density: "comfortable" | "compact";
  notifications: {
    email: boolean;
    push: boolean;
  };
};

const defaultPrefs: Preferences = {
  theme: "system",
  language: "en",
  density: "comfortable",
  notifications: { email: true, push: false },
};

export function loadPreferences(): Preferences {
  if (typeof window === "undefined") return defaultPrefs;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultPrefs;
    return { ...defaultPrefs, ...JSON.parse(raw) };
  } catch {
    return defaultPrefs;
  }
}

export function savePreferences(prefs: Preferences) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(prefs));
}

export function getDefaultPreferences() {
  return defaultPrefs;
}
