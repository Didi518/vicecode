import { z } from 'zod';
import { tool } from 'ai';
import { resolve, relative } from 'node:path';

const MAX_RESULTS = 200;

export function createGlobTool(cwd: string) {
  return tool({
    description:
      'Find files matching a glob pattern. Returns file paths relative to the project root. Skips node_modules and hidden directories.',
    inputSchema: z.object({
      pattern: z.string().describe("Glob pattern to match (e.g. '**/*.ts', 'src/**/*.tsx'"),
      path: z
        .string()
        .describe('Relative directory to search in (default to project root')
        .default('.')
    }),
    execute: async ({ pattern, path }) => {
      const resolved = resolve(cwd, path);

      if (!resolved.startsWith(cwd)) {
        return { error: 'Path en dehors du répertoire courant' };
      }

      try {
        const glob = new Bun.Glob(pattern);
        const files: string[] = [];
        let truncated = false;

        for await (const match of glob.scan({
          cwd: resolved,
          dot: false,
          onlyFiles: true
        })) {
          if (match.includes('node_modules')) continue;
          if (files.length >= MAX_RESULTS) {
            truncated = true;
            break;
          }

          const absoluteMatch = resolve(resolved, match);
          files.push(relative(cwd, absoluteMatch));
        }

        files.sort();

        return {
          files,
          ...(truncated ? { truncated: true } : {})
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { error: `Failed to execute command: ${message}` };
      }
    }
  });
}
