import JSZip from 'jszip';
import { downloadSkillZip } from './skills';

describe('downloadSkillZip', () => {
  it('downloads every skill file and packs them under the skill directory', async () => {
    const fetchMock = jest.fn((url: string) =>
      Promise.resolve({
        ok: true,
        text: () => Promise.resolve(`content of ${url}`),
      } as Response),
    );
    (global as { fetch: unknown }).fetch = fetchMock;

    const blob = await downloadSkillZip({
      name: 'demo-skill',
      description: '',
      files: ['SKILL.md', 'references/extra.md'],
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/proxy/backstage-skills/skills/demo-skill/SKILL.md',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/proxy/backstage-skills/skills/demo-skill/references/extra.md',
    );

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const fileNames = Object.values(zip.files)
      .filter(f => !f.dir)
      .map(f => f.name)
      .sort();
    expect(fileNames).toEqual([
      'demo-skill/SKILL.md',
      'demo-skill/references/extra.md',
    ]);
    await expect(
      zip.file('demo-skill/SKILL.md')!.async('string'),
    ).resolves.toContain('content of');
  });

  it('fails when a file cannot be downloaded', async () => {
    (global as { fetch: unknown }).fetch = jest.fn(() =>
      Promise.resolve({ ok: false, status: 404, statusText: 'Not Found' }),
    );
    await expect(
      downloadSkillZip({ name: 'missing', description: '', files: ['SKILL.md'] }),
    ).rejects.toThrow('404');
  });
});
