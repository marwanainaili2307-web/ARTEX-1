"use client";

import { Languages } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { useLanguage } from "./language-provider";

/** Small "中 / EN" switch. Lives in the sidebar footer next to the theme toggle. */
export function LanguageToggle() {
  const { lang, toggle } = useLanguage();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-label={lang === "en" ? "Switch to Chinese" : "Switch to English"}
          className="size-8 text-sm font-medium"
        >
          {lang === "en" ? "中" : <Languages className="size-4" />}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{lang === "en" ? "Switch to Chinese" : "Switch to English"}</TooltipContent>
    </Tooltip>
  );
}
