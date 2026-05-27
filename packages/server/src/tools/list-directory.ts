import { z } from 'zod';
import { tool } from 'ai';
import { readdir, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

export function createListDirectoryTool(cwd: string) {
  return tool({
    description:
      'List files and directories in a project directory. Returns names with type indicators.',
    inputSchema: z.object({
      path: z
        .string()
        .describe('Relative path to the directory to list (defaults to project root')
        .default('.')
    }),
    execute: async ({ path }) => {
      const resolved = resolve(cwd, path);

      if (!resolved.startsWith(cwd)) {
        return { error: 'Path est hors du répertoire courant' };
      }

      try {
        const entries = await readdir(resolved);
        const results: { name: string; type: 'file' | 'directory' }[] = [];

        for (const entry of entries) {
          if (entry.startsWith('.') || entry === 'node_modules') continue;

          try {
            const entryPath = join(resolved, entry);
            const info = await stat(entryPath);
            results.push({
              name: entry,
              type: info.isDirectory() ? 'directory' : 'file'
            });
          } catch {
            // Skip entries that can't stat
          }
        }

        results.sort((a, b) => {
          if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
          return a.name.localeCompare(b.name);
        });

        return { path: relative(cwd, resolved) || '.', entries: results };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { error: `Lecture du répertoire échouée: ${message}` };
      }
    }
  });
}
