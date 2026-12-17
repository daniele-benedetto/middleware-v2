import { isLongPublicTitle } from "@/lib/public/title-scale";

export function getPageHeroTitleClassName(title: string) {
  const wordCount = title.trim().split(/\s+/).filter(Boolean).length;

  if (isLongPublicTitle(title)) {
    return "font-heading text-[clamp(38px,6.3vw,94px)] leading-[0.96] font-black tracking-[-0.052em] [text-wrap:balance]";
  }

  if (wordCount >= 9) {
    return "font-heading text-[clamp(42px,7vw,108px)] leading-[0.94] font-black tracking-[-0.056em] [text-wrap:balance]";
  }

  return "font-heading text-[clamp(48px,9.5vw,138px)] leading-[0.86] font-black tracking-[-0.06em] [text-wrap:balance]";
}
