export type Skill = {
  name: string;
  description: string;
  files: string[];
};

// The well-known endpoint that the `skills` CLI (skills.sh) reads when running
// `npx skills add https://backstage.io/`. Reached through the backend proxy
// (see the `proxy.endpoints['/backstage-skills']` entry in app-config.yaml)
// to avoid CORS issues in the browser.
export const SKILLS_URL = '/api/proxy/backstage-skills/skills';

export function skillFileUrl(name: string, file: string): string {
  return `${SKILLS_URL}/${name}/${file}`;
}

export function skillsShPageUrl(name: string): string {
  return `https://www.skills.sh/site/backstage.io/${name}`;
}

export function installCommand(): string {
  return 'npx skills add https://backstage.io/';
}

// Snapshot of https://backstage.io/.well-known/skills taken 2026-11-29.
// Used when the live endpoint cannot be reached (offline development, CORS).
export const fallbackSkills: Skill[] = [
  {
    name: 'mui-to-bui-migration',
    description:
      'Migrate Material-UI (MUI) to Backstage UI (BUI) with a codemod or standalone guidance. Use this skill when migrating MUI components and styles, running `@backstage/mui4-to-bui-migration-recipe`, or resolving `TODO(backstage-codemod)` comments after a BUI migration.',
    files: [
      'SKILL.md',
      'references/standalone-migration.md',
      'references/out-of-scope.md',
      'references/leftover-cleanup.md',
    ],
  },
  {
    name: 'new-frontend-system-migration',
    description:
      'Migrate a Backstage app, its frontend plugins, or both from the old frontend system to the new one. Use this skill when moving an app to the new `createApp`, adding new frontend system support to a plugin while keeping the old system working, or moving a plugin to the new frontend system entirely.',
    files: ['SKILL.md', 'references/app.md', 'references/plugin.md'],
  },
  {
    name: 'frontend-plugin-development',
    description:
      'Reference for building, wiring, running, and testing Backstage frontend plugins on the new frontend system. Use this skill when writing or changing a plugin built with `createFrontendPlugin`, adding entity page content, setting up a plugin\'s dev app or tests, wiring a plugin into an app, or debugging why a plugin, page, tab, API, or feature flag does not show up or fails at startup.',
    files: [
      'SKILL.md',
      'references/plugin-packaging.md',
      'references/app-integration.md',
      'references/entity-content.md',
      'references/dev-app.md',
      'references/testing.md',
      'references/troubleshooting.md',
    ],
  },
  {
    name: 'plugin-analytics-instrumentation',
    description:
      'Instrument a Backstage frontend plugin with analytics events using the Backstage Analytics API. Use this skill when adding, reviewing, or extending event capture (`captureEvent`, `AnalyticsContext`) in plugin components, deciding whether an interaction warrants an event, or writing tests for analytics behavior.',
    files: ['SKILL.md'],
  },
  {
    name: 'onboard-to-openapi-server',
    description:
      'Migrate a Backstage backend plugin\'s hand-written Express router to the typed OpenAPI tooling, and optionally generate a typed client and validate router tests against the spec. Use this skill when moving a backend plugin to `createOpenApiRouter` or adding an OpenAPI spec to an existing router.',
    files: ['SKILL.md'],
  },
  {
    name: 'backend-plugin-development',
    description:
      'Reference for developing Backstage backend plugins and modules on the new backend system. Use this skill when writing or changing tests for a backend plugin, module, service, or router, including mocking core services and credentials and testing against real databases, caches, the filesystem, or remote services.',
    files: ['SKILL.md', 'references/testing.md'],
  },
];

// Downloads a skill as a zip archive containing its directory layout
// (SKILL.md plus reference files), ready to unpack into a repository's
// .claude/skills directory. Returns the generated zip blob.
export async function downloadSkillZip(
  skill: Skill,
  fetchFn: typeof fetch = fetch,
): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  await Promise.all(
    skill.files.map(async file => {
      const response = await fetchFn(skillFileUrl(skill.name, file));
      if (!response.ok) {
        throw new Error(
          `Failed to download ${file}: ${response.status} ${response.statusText}`,
        );
      }
      zip.file(`${skill.name}/${file}`, await response.text());
    }),
  );
  return zip.generateAsync({ type: 'blob' });
}

export async function fetchSkills(
  fetchFn: typeof fetch = fetch,
): Promise<Skill[]> {
  try {
    const response = await fetchFn(SKILLS_URL);
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }
    const data: unknown = await response.json();
    const skills = (data as { skills?: unknown })?.skills;
    if (
      Array.isArray(skills) &&
      skills.every(
        s => typeof s?.name === 'string' && typeof s?.description === 'string',
      )
    ) {
      return skills as Skill[];
    }
    throw new Error('Unexpected response shape');
  } catch {
    return fallbackSkills;
  }
}
