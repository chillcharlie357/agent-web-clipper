import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import YAML from 'yaml';
import { describe, expect, it } from 'vitest';

const skillDirectory = resolve('skills/web-clipper');

describe('web-clipper skill', () => {
  it('has valid trigger frontmatter and no generated placeholders', async () => {
    const source = await readFile(resolve(skillDirectory, 'SKILL.md'), 'utf8');
    const match = source.match(/^---\n([\s\S]*?)\n---\n/);
    expect(match).not.toBeNull();
    const frontmatter = YAML.parse(match?.[1] ?? '') as Record<string, unknown>;

    expect(frontmatter.name).toBe('web-clipper');
    expect(frontmatter.description).toEqual(expect.stringMatching(/URL|web page/i));
    expect(frontmatter.description).toEqual(expect.stringMatching(/Markdown/i));
    expect(frontmatter.description).toEqual(expect.stringMatching(/capture|clip|archive|convert/i));
    expect(Object.keys(frontmatter).sort()).toEqual(['description', 'name']);
    expect(source).not.toContain('TODO');
    expect(source.split('\n').length).toBeLessThan(500);
  });

  it('documents the deterministic escalation workflow and every critical CLI mode', async () => {
    const source = await readFile(resolve(skillDirectory, 'SKILL.md'), 'utf8');

    expect(source).toContain('webclip "<url>" --output "<path>.md"');
    expect(source).toContain('--strategy browser --headed --profile');
    expect(source).toMatch(/--strategy browser --headed --profile[^\n]+--wait-for[^\n]+--timeout/);
    expect(source).toContain('--cdp-url');
    expect(source).not.toContain('--browser chromium');
    expect(source).toContain('--json');
    expect(source).toContain('node dist/cli.js');
    expect(source).toContain('references/browser-access.md');
    expect(source).toMatch(/authorization|permission|consent/i);
    expect(source).toMatch(/private network|loopback/i);
    expect(source).toMatch(/frontmatter.*(?:cover|image)|(?:cover|image).*frontmatter/i);
    await expect(access(resolve(skillDirectory, 'references/browser-access.md'))).resolves.toBeUndefined();
  });

  it('documents the command-selection contract without an implicit global install', async () => {
    const source = await readFile(resolve(skillDirectory, 'SKILL.md'), 'utf8');
    const manifest = JSON.parse(await readFile(resolve('package.json'), 'utf8')) as {
      version: string;
    };
    const releasePackage = [
      'https://github.com/chillcharlie357/agent-web-clipper/releases/download',
      `v${manifest.version}/agent-web-clipper-${manifest.version}.tgz`,
    ].join('/');

    expect(source).toContain('Use `webclip` when it is already installed and available on `PATH`');
    expect(source).toContain(`npx --yes --package=${releasePackage} webclip`);
    expect(source).toContain('When explicitly developing this source checkout after `npm run build`');
    expect(source).toContain('Install globally only after the user explicitly requests or approves it');
    expect(source).not.toContain('repeated use justifies it');
    expect(source.indexOf('npx --yes --package=')).toBeLessThan(source.indexOf('npm install --global'));
  });

  it('keeps active documentation release links aligned with the package version', async () => {
    const manifest = JSON.parse(await readFile(resolve('package.json'), 'utf8')) as {
      version: string;
    };
    const releasePath = `releases/download/v${manifest.version}`;
    const packageName = `agent-web-clipper-${manifest.version}.tgz`;
    const skillName = `web-clipper-skill-v${manifest.version}.zip`;

    for (const path of ['README.md', 'README-CN.md', 'skills/web-clipper/SKILL.md']) {
      const source = await readFile(resolve(path), 'utf8');
      const documentedVersions = Array.from(
        source.matchAll(/releases\/download\/v(\d+\.\d+\.\d+)/g),
        (match) => match[1],
      );
      expect(source).toContain(releasePath);
      expect(source).toContain(packageName);
      expect(new Set(documentedVersions)).toEqual(new Set([manifest.version]));
    }

    for (const path of ['README.md', 'README-CN.md']) {
      expect(await readFile(resolve(path), 'utf8')).toContain(skillName);
    }
  });

  it('keeps both README verification descriptions independent of a fixed test count', async () => {
    const english = await readFile(resolve('README.md'), 'utf8');
    const chinese = await readFile(resolve('README-CN.md'), 'utf8');

    expect(english).not.toMatch(/\d+ behavior\/contract tests/);
    expect(chinese).not.toMatch(/\d+ 项行为\/契约测试/);
  });

  it('provides concise Codex UI metadata with an explicit skill invocation', async () => {
    const source = await readFile(resolve(skillDirectory, 'agents/openai.yaml'), 'utf8');
    const parsed = YAML.parse(source) as {
      interface: { display_name: string; short_description: string; default_prompt: string };
    };

    expect(parsed.interface.display_name).toBe('Web Clipper');
    expect(parsed.interface.short_description.length).toBeGreaterThanOrEqual(25);
    expect(parsed.interface.short_description.length).toBeLessThanOrEqual(64);
    expect(parsed.interface.default_prompt).toContain('$web-clipper');
  });
});
