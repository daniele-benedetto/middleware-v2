const REDUNDANT_WORD_SHARE = 0.8;

function toWords(text: string) {
  return text
    .toLocaleLowerCase("it-IT")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export function isQuestionRedundantWithTitle(title: string, question: string) {
  const titleWords = toWords(title);
  if (titleWords.length === 0) return false;
  const questionWords = new Set(toWords(question));
  const shared = titleWords.filter((word) => questionWords.has(word)).length;
  return shared / titleWords.length >= REDUNDANT_WORD_SHARE;
}

export function resolveFigureQuestion(title: string, question: string | null) {
  if (!question) return undefined;
  return isQuestionRedundantWithTitle(title, question) ? undefined : question;
}
