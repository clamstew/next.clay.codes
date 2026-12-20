import type { Resource } from "i18next";
import en from "~/locales/en/common.json";
import fr from "~/locales/fr/common.json";
import it from "~/locales/it/common.json";
import de from "~/locales/de/common.json";
import es from "~/locales/es/common.json";
import pt from "~/locales/pt/common.json";
import { defaultNS } from "./config";

export const resources = {
  en: { [defaultNS]: en },
  fr: { [defaultNS]: fr },
  it: { [defaultNS]: it },
  de: { [defaultNS]: de },
  es: { [defaultNS]: es },
  pt: { [defaultNS]: pt },
} satisfies Resource;

export type AppResources = (typeof resources)["en"];
