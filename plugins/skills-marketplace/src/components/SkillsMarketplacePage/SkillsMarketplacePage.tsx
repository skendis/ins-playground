import { useState } from 'react';
import { Progress } from '@backstage/core-components';
import { useApi, fetchApiRef } from '@backstage/frontend-plugin-api';
import { Header, Container } from '@backstage/ui';
import useAsync from 'react-use/esm/useAsync';
import {
  downloadSkillZip,
  fetchSkills,
  installCommand,
  skillsShPageUrl,
  type Skill,
} from '../../skills';

const cardStyle: React.CSSProperties = {
  border: '1px solid var(--bui-border, #ddd)',
  borderRadius: 8,
  padding: 16,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  minWidth: 280,
  flex: '1 1 320px',
  maxWidth: 480,
};

const codeStyle: React.CSSProperties = {
  fontFamily: 'monospace',
  fontSize: 13,
  background: 'var(--bui-bg-surface-2, #f5f5f5)',
  padding: '8px 10px',
  borderRadius: 6,
  overflowX: 'auto',
  whiteSpace: 'nowrap',
};

const buttonStyle: React.CSSProperties = {
  alignSelf: 'flex-start',
  padding: '6px 14px',
  borderRadius: 6,
  border: '1px solid var(--bui-border, #ccc)',
  background: 'transparent',
  color: 'inherit',
  cursor: 'pointer',
  fontSize: 13,
};

const InstallButton = ({ skill }: { skill: Skill }) => {
  const { fetch } = useApi(fetchApiRef);
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'failed'>(
    'idle',
  );
  return (
    <button
      type="button"
      style={{ ...buttonStyle, fontWeight: 600 }}
      disabled={state === 'working'}
      onClick={() => {
        setState('working');
        downloadSkillZip(skill, fetch)
          .then(blob => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${skill.name}.zip`;
            a.click();
            URL.revokeObjectURL(url);
            setState('done');
          })
          .catch(() => setState('failed'));
      }}
    >
      {state === 'working'
        ? 'Preparing...'
        : state === 'done'
          ? 'Downloaded!'
          : state === 'failed'
            ? 'Download failed - retry'
            : 'Install (download zip)'}
    </button>
  );
};

const CopyInstallButton = () => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      style={buttonStyle}
      onClick={() => {
        navigator.clipboard?.writeText(installCommand()).catch(() => undefined);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? 'Copied!' : 'Copy install command'}
    </button>
  );
};

const SkillCard = ({ skill }: { skill: Skill }) => (
  <div style={cardStyle}>
    <h3 style={{ margin: 0 }}>{skill.name}</h3>
    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
      {skill.description}
    </p>
    <div style={{ fontSize: 12, opacity: 0.7 }}>
      {skill.files.length} file{skill.files.length === 1 ? '' : 's'}
    </div>
    <code style={codeStyle}>{installCommand()}</code>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <InstallButton skill={skill} />
      <CopyInstallButton />
      <a
        href={skillsShPageUrl(skill.name)}
        target="_blank"
        rel="noreferrer"
        style={{ fontSize: 13 }}
      >
        View on skills.sh
      </a>
    </div>
  </div>
);

export const SkillsMarketplacePage = () => {
  const { fetch } = useApi(fetchApiRef);
  const { value: skills, loading } = useAsync(() => fetchSkills(fetch), [fetch]);

  return (
    <>
      <Header title="Skills Marketplace" />
      <Container>
        <p style={{ maxWidth: 720 }}>
          Browse agent skills published on backstage.io. To install one into
          this repository, run the Install Agent Skill template - it commits
          the skill to .claude/skills on the main branch. You can also
          download a skill as a zip, or copy the skills.sh CLI command to
          install it from your terminal instead.
        </p>
        <p style={{ maxWidth: 720 }}>
          <a
            href="/create/templates/default/install-backstage-skill"
            style={{
              display: 'inline-block',
              padding: '8px 16px',
              borderRadius: 4,
              background: '#0a7ea4',
              color: '#fff',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Open the Install Agent Skill template
          </a>
        </p>
        {loading ? (
          <Progress />
        ) : (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              padding: '16px 0',
            }}
          >
            {(skills ?? []).map(skill => (
              <SkillCard key={skill.name} skill={skill} />
            ))}
          </div>
        )}
      </Container>
    </>
  );
};
