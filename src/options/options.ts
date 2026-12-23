import { getCategoryInfo } from "../shared/categories";
import { getSettings, removeIgnoredRule, saveSettings } from "../shared/storage";
import { getStats, resetStats } from "../shared/stats";
import { applyTheme } from "../shared/theme";
import {t,setUiLanguage,translateDocument} from '../shared/i18n';
import type {Settings} from '../shared/types';

const edited=new Set<keyof Settings>();
for(const [id,key] of Object.entries({'ui-language':'uiLanguage','language-mode':'languageMode',language:'language',theme:'theme',debounce:'debounceMs',dictionary:'personalDictionary'})) {
 for(const event of ['input','change']) document.getElementById(id)?.addEventListener(event,()=>edited.add(key as keyof Settings));
}

const languageSelect = document.getElementById("language") as HTMLSelectElement;
const themeSelect = document.getElementById("theme") as HTMLSelectElement;
const debounceInput = document.getElementById("debounce") as HTMLInputElement;
const dictionaryInput = document.getElementById("dictionary") as HTMLTextAreaElement;
const saveButton = document.getElementById("save") as HTMLButtonElement;
const savedLabel = document.getElementById("saved")!;
const ignoredRulesList = document.getElementById("ignored-rules")!;
const exportDictButton = document.getElementById("export-dict") as HTMLButtonElement;
const importDictButton = document.getElementById("import-dict") as HTMLButtonElement;
const importFileInput = document.getElementById("import-file") as HTMLInputElement;
const statsSummary = document.getElementById("stats-summary")!;
const statsList = document.getElementById("stats-list")!;
const resetStatsButton = document.getElementById("reset-stats") as HTMLButtonElement;

async function renderIgnoredRules(ruleIds: string[]): Promise<void> {
  ignoredRulesList.replaceChildren();

  if (ruleIds.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = t("No hay reglas ignoradas.");
    ignoredRulesList.appendChild(empty);
    return;
  }

  for (const ruleId of ruleIds) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = ruleId;
    item.appendChild(label);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = t("Eliminar");
    removeButton.addEventListener("click", async () => {
      const updated = await removeIgnoredRule(ruleId);
      await renderIgnoredRules(updated);
    });
    item.appendChild(removeButton);
    ignoredRulesList.appendChild(item);
  }
}

async function renderStats(): Promise<void> {
  const stats = await getStats();
  statsSummary.textContent = t('{week} correcciones esta semana · {total} en total',{week:stats.correctionsThisWeek,total:stats.correctionsTotal});
  statsList.replaceChildren();

  const entries = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = t("Aún no hay datos por categoría.");
    statsList.appendChild(empty);
    return;
  }

  for (const [category, count] of entries.slice(0, 8)) {
    const info = getCategoryInfo(category);
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = info.label;
    const total = document.createElement("strong");
    total.textContent = String(count);
    item.append(label, total);
    statsList.appendChild(item);
  }
}

async function init(): Promise<void> {
  const settings = await getSettings();
  setUiLanguage(settings.uiLanguage);translateDocument();
  (document.getElementById('ui-language') as HTMLSelectElement).value=settings.uiLanguage;
  (document.getElementById('language-mode') as HTMLSelectElement).value=settings.languageMode;
  applyTheme(settings.theme);

  languageSelect.value = settings.language === "en" ? "en-US" : settings.language;
  themeSelect.value = settings.theme;
  debounceInput.value = String(settings.debounceMs);
  const ignoredSites = document.getElementById("ignored-site-words")!;
  for(const [hostname,words] of Object.entries(settings.ignoredWordsBySite)) {
    const row=document.createElement("p"); row.textContent=`${hostname}: ${words.join(", ")} `;
    const remove=document.createElement("button");remove.type="button";remove.textContent=t("Borrar");
    remove.addEventListener("click",async()=>{const current=await getSettings();delete current.ignoredWordsBySite[hostname];await saveSettings({ignoredWordsBySite:current.ignoredWordsBySite});row.remove();});
    row.append(remove);ignoredSites.append(row);
  }
  dictionaryInput.value = settings.personalDictionary.join("\n");
  await renderIgnoredRules(settings.ignoredRules);
  await renderStats();

  themeSelect.addEventListener("change", () => {
    applyTheme(themeSelect.value as "system" | "light" | "dark");
  });

  exportDictButton.addEventListener("click", () => {
    const words = dictionaryInput.value
      .split("\n")
      .map((word) => word.trim())
      .filter(Boolean);
    const blob = new Blob([words.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "linguacheck-dictionary.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  });

  importDictButton.addEventListener("click", () => importFileInput.click());
  importFileInput.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    if (!file) return;
    const content = await file.text();
    let words: string[] = [];

    try {
      const parsed = JSON.parse(content) as unknown;
      if (Array.isArray(parsed)) {
        words = parsed.map(String);
      } else if (parsed && typeof parsed === "object" && Array.isArray((parsed as { words?: string[] }).words)) {
        words = (parsed as { words: string[] }).words;
      }
    } catch {
      words = content.split(/\r?\n/);
    }

    const merged = Array.from(
      new Set([
        ...dictionaryInput.value.split("\n").map((word) => word.trim()).filter(Boolean),
        ...words.map((word) => word.trim()).filter(Boolean),
      ]),
    );
    dictionaryInput.value = merged.join("\n");
    edited.add('personalDictionary');
    importFileInput.value = "";
  });

  resetStatsButton.addEventListener("click", async () => {
    await resetStats();
    await renderStats();
  });

  saveButton.addEventListener("click", async () => {
    const personalDictionary = dictionaryInput.value
      .split("\n")
      .map((word) => word.trim())
      .filter(Boolean);

    const draft:Partial<Settings>={
      uiLanguage:(document.getElementById('ui-language') as HTMLSelectElement).value as 'system'|'ca'|'es'|'en',
      languageMode:(document.getElementById('language-mode') as HTMLSelectElement).value as 'fixed'|'multilingual',
      language: languageSelect.value,
      debounceMs: Math.max(200, Math.min(3000, Number(debounceInput.value) || 400)),
      personalDictionary,
      theme: themeSelect.value as "system" | "light" | "dark",
    };
    // Saving a UI-only edit must preserve a checking language changed elsewhere.
    await saveSettings(Object.fromEntries(Object.entries(draft).filter(([key])=>edited.has(key as keyof Settings))));
    edited.clear();

    applyTheme(themeSelect.value as "system" | "light" | "dark");
    savedLabel.classList.add("visible");
    window.setTimeout(() => savedLabel.classList.remove("visible"), 1500);
    const newUi=(document.getElementById('ui-language') as HTMLSelectElement).value;
    if(newUi!==settings.uiLanguage) location.reload();
  });
}

void init();
