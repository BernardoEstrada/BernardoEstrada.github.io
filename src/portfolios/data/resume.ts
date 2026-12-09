import type { ResumeSchema, EnrichedSkill, SkillType, SkillSource, SkillDomain } from "@portfolios/types/resume";
import resumeJson from "@assets/BernardoEstrada.resume.json";
import skillsMappingJson from "./skills.mapping.json";

/**
 * Site-only skill metadata that JSON Resume has no fields for. Everything is optional:
 * - categories: per skill category (resume `skills[].name`) → type/domain applied to all its keywords.
 *   If omitted, domain is taken from the category name when it is a domain ("Backend" → backend).
 *   source is used for its skills the resume never mentions (default "work").
 * - skills: per skill name overrides (shortName, level, type, domain, source, group).
 */
interface SkillOverrides {
  type?: SkillType;
  domain?: SkillDomain;
  source?: SkillSource;
}
interface SkillsMapping {
  categories?: Record<string, SkillOverrides>;
  skills?: Record<string, SkillOverrides & { shortName?: string; level?: string; group?: string }>;
}

const mapping = skillsMappingJson as SkillsMapping;
const rawResume = resumeJson as unknown as ResumeSchema;

/** Display order of skill domains (OS skills window, terminal filter). */
export const DOMAINS: SkillDomain[] = ["ai", "backend", "frontend", "devops", "data", "general"];
const SHORT_NAME_MAX = 10;

/** All free text of a resume section, used to find where a skill is mentioned. */
function sectionText(section: unknown): string {
  if (typeof section === "string") return section;
  if (Array.isArray(section)) return section.map(sectionText).join("\n");
  if (section && typeof section === "object")
    return Object.entries(section)
      .filter(([k]) => !["url", "startDate", "endDate"].includes(k))
      .map(([, v]) => sectionText(v))
      .join("\n");
  return "";
}

const SOURCE_TEXT: [SkillSource, string][] = [
  ["work", sectionText(rawResume.work)],
  ["self", sectionText(rawResume.projects)],
  ["education", sectionText(rawResume.education)],
  ["cert", sectionText(rawResume.certificates)],
];

function countMentions(name: string, text: string): number {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.match(new RegExp(`(?<![\\w])${escaped}(?![\\w])`, "gi"))?.length ?? 0;
}

/** Short names: keep short names, else "(abbr)" inside the name, else the first word. */
function autoShortName(name: string): string {
  if (name.length <= SHORT_NAME_MAX) return name;
  return name.match(/\(([^)]+)\)/)?.[1] ?? name.split(/\s+/)[0];
}

function domainFromGroup(group?: string): SkillDomain {
  if (!group) return "general";
  const fromMapping = mapping.categories?.[group]?.domain;
  const fromName = DOMAINS.find((d) => d === group.toLowerCase());
  return fromMapping ?? fromName ?? "general";
}

function enrich(name: string, group?: string, level?: string, shortName?: string): EnrichedSkill {
  const override = mapping.skills?.[name] ?? {};
  const finalGroup = override.group ?? group;
  const category = finalGroup ? mapping.categories?.[finalGroup] : undefined;
  const mentions = SOURCE_TEXT.map(([source, text]) => [source, countMentions(name, text)] as const).filter(
    ([, n]) => n > 0,
  );
  const totalMentions = mentions.reduce((sum, [, n]) => sum + n, 0);

  return {
    name,
    group: finalGroup,
    shortName: override.shortName ?? shortName ?? autoShortName(name),
    // Bubble size: explicit level, else 1 + times the resume mentions the skill.
    level: override.level ?? (level || String(1 + totalMentions)),
    type: override.type ?? category?.type ?? "other",
    // Where the skill shows up: the one section mentioning it, "various" if several;
    // if never mentioned, the category's source, else "work".
    source:
      override.source ??
      (mentions.length === 1 ? mentions[0][0] : mentions.length > 1 ? "various" : category?.source ?? "work"),
    domain: override.domain ?? domainFromGroup(finalGroup),
  };
}

/**
 * Supports both JSON Resume skill styles:
 * - categories: { name: "Backend", keywords: ["NestJS", ...] } → one skill per keyword
 * - individual: { name: "NestJS", group?, level?, shortName? }
 */
const enrichedSkills: EnrichedSkill[] = (rawResume.skills ?? []).flatMap((s) =>
  s.keywords?.length && !s.group && !s.level
    ? s.keywords.map((keyword) => enrich(keyword, s.name))
    : s.name && s.name.length < 60 // skip long "skills" that look like course outcomes
    ? [enrich(s.name, s.group, s.level, s.shortName)]
    : [],
);

const resume: ResumeSchema = { ...rawResume, skills: enrichedSkills.map((s) => ({ ...s })) };

export function getEnrichedSkills(): EnrichedSkill[] {
  return enrichedSkills;
}

export { resume };
