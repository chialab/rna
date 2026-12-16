import { compile } from '@mdx-js/mdx';
import { describe, expect, it } from 'vitest';
import remarkDocs from '../../lib/markdown/remark-docs.js';

const run = async (source) => String(await compile(source, { remarkPlugins: [remarkDocs], jsxImportSource: 'react' }));

describe('remarkDocs', () => {
    it('turns a code group into a CodeGroup block', async () => {
        const code = await run(
            '::: code-group\n\n```sh [npm]\nnpm install foo\n```\n\n```sh [pnpm]\npnpm add foo\n```\n\n:::\n'
        );
        // Not imported: the renderers pass it as an MDX component.
        expect(code).toMatch(/\{CodeGroup\} = (_components|props\.components)/);
        expect(code).not.toContain('import {CodeGroup}');
        expect(code).toContain('npm install foo');
        expect(code).toMatch(/label.{1,6}pnpm/);
        expect(code).not.toContain(':::');
    });

    it('turns a GitHub alert into an Alert block, without the marker', async () => {
        const code = await run('> [!WARNING]\n> Careful **here**.\n');
        expect(code).toContain('Alert');
        expect(code).toContain('type: "warning"');
        expect(code).not.toContain('[!WARNING]');
        expect(code).toContain('Careful');
    });

    it('leaves plain blockquotes and unknown alerts alone', async () => {
        const code = await run('> quote\n\n> [!UNKNOWN]\n> text\n');
        expect(code).not.toContain('Alert');
        expect(code).toContain('[!UNKNOWN]');
    });

    it('turns a custom container into a Container block, with its type and its title', async () => {
        const code = await run('::: tip A *title*\nUse it **well**.\n:::\n');
        expect(code).toMatch(/\{Container\} = (_components|props\.components)/);
        expect(code).toContain('type: "tip"');
        expect(code).toContain('title: "A title"');
        expect(code).toContain('well');
        expect(code).not.toContain(':::');
    });

    it('turns a custom container with blank lines and blocks into a Container block, with its alerts', async () => {
        const code = await run('::: danger\n\nFirst.\n\n> [!NOTE]\n> Inner.\n\n- an item\n\n:::\n');
        expect(code).toContain('type: "danger"');
        expect(code).not.toContain('title:');
        expect(code).toMatch(/Container[\s\S]*Alert/);
        expect(code).toContain('an item');
        expect(code).not.toContain(':::');
    });

    it('leaves an unclosed or unknown custom container alone', async () => {
        expect(await run('::: tip\n\nText.\n')).not.toContain('Container');
        expect(await run('::: unknown\nText.\n:::\n')).not.toContain('Container');
    });

    it('leaves an unclosed code group alone', async () => {
        expect(await run('::: code-group\n\n```sh [npm]\nx\n```\n')).not.toContain('CodeGroup');
    });
});
