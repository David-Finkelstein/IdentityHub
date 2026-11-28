export type JiraProjectOption = { key: string; name: string };

export function formatProjectOption(project: JiraProjectOption): string {
  return `${project.key} — ${project.name}`;
}

/** Normalize free-typed or datalist values to a Jira project key. */
export function resolveProjectKey(
  raw: string,
  projects?: JiraProjectOption[],
): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const fromComposite = trimmed.match(/^([^\s—]+)\s*—/u);
  if (fromComposite) {
    return fromComposite[1];
  }

  if (!projects?.length) {
    return trimmed;
  }

  const byKey = projects.find((p) => p.key === trimmed);
  if (byKey) return byKey.key;

  const byExactLabel = projects.find((p) => formatProjectOption(p) === trimmed);
  if (byExactLabel) return byExactLabel.key;

  const byName = projects.find(
    (p) => p.name.localeCompare(trimmed, undefined, { sensitivity: 'accent' }) === 0,
  );
  if (byName) return byName.key;

  return trimmed;
}