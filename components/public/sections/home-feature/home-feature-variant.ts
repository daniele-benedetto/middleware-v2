import type { IssueHomeVariant } from "@/lib/server/modules/issues/schema";

export type HomeFeatureVariantClasses = {
  border: string;
  hoverSelect: string;
};

export const homeFeatureVariantClasses: Record<IssueHomeVariant, HomeFeatureVariantClasses> = {
  default: {
    border: "border-foreground",
    hoverSelect: "md:group-hover:border-accent md:group-hover:bg-accent",
  },
  red: {
    border: "border-cream-border-muted",
    hoverSelect: "md:group-hover:border-foreground md:group-hover:bg-foreground",
  },
  black: {
    border: "border-dark-border",
    hoverSelect: "md:group-hover:border-accent md:group-hover:bg-accent",
  },
};
