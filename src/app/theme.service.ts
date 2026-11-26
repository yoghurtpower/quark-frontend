import { Injectable, signal } from "@angular/core";

@Injectable({ providedIn: "root" })
export class ThemeService {
  readonly isDark = signal(this.initialDarkMode());

  constructor() {
    this.applyTheme();
  }

  toggle(): void {
    this.isDark.update((value) => !value);
    this.applyTheme();
    try {
      localStorage.setItem("meshquark-theme", this.isDark() ? "dark" : "light");
    } catch {}
  }

  private initialDarkMode(): boolean {
    try {
      const saved = localStorage.getItem("meshquark-theme");
      if (saved === "dark" || saved === "light") return saved === "dark";
    } catch {}
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  private applyTheme(): void {
    document.documentElement.dataset["theme"] = this.isDark()
      ? "dark"
      : "light";
    document.documentElement.style.colorScheme = this.isDark()
      ? "dark"
      : "light";
  }
}
