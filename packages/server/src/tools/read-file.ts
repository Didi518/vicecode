import { z } from 'zod';
import { tool } from 'ai';
import { readFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';

const MAX_FILE_SIZE = 10_000;

export function createReadFileTool(cwd: string) {
  return tool({
    description:
      'Read the content of a file in the project. Returns the file text, truncated if very large.',
    inputSchema: z.object({
      path: z.string().describe('Relative path to the file to read')
    }),
    execute: async ({ path }) => {
      const resolved = resolve(cwd, path);
      const rel = relative(cwd, resolved);

      if (rel.startsWith('..') || (resolve(resolved) !== resolved && rel.startsWith('..'))) {
        return { error: 'Path est hors du répertoire courant' };
      }

      if (!resolved.startsWith(cwd)) {
        return { error: 'Path est hors du répertoire courant' };
      }

      try {
        const content = await readFile(resolved, 'utf-8');
        if (content.length > MAX_FILE_SIZE) {
          return {
            content: content.slice(0, MAX_FILE_SIZE),
            truncated: true,
            totalLength: content.length
          };
        }

        return { content };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { error: `Lecture du fichier échouée: ${message}` };
      }
    }
  });
}
