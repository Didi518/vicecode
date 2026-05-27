import { z } from 'zod';
import { tool } from 'ai';
import { resolve, relative } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';

export function createEditFileTool(cwd: string) {
  return tool({
    description:
      'Make a targeted edit to a file by replacing an exact string match. The oldString must appear exactly once in the file (for safety). Use this for sururgical edits instead of rewriting entire files.',
    inputSchema: z.object({
      path: z.string().describe('Relative path to the file to edit'),
      oldString: z
        .string()
        .describe('The exact text to find and replace (must be unique in the file)'),
      newString: z.string().describe('The new text to replace it with')
    }),
    execute: async ({ path, oldString, newString }) => {
      const resolved = resolve(cwd, path);

      if (!resolved.startsWith(cwd)) {
        return { error: 'Path en dehors du répertoire courant' };
      }

      try {
        const content = await readFile(resolved, 'utf-8');
        const occurrences = content.split(oldString).length - 1;

        if (occurrences === 0) {
          return { error: 'oldString introuvable sur ce fichier' };
        }

        if (occurrences > 1) {
          return {
            error: `oldString ambigüe - retrouvé ${occurrences} fois. Fournissez un contexte plus spécifique pour le rendre unique`
          };
        }

        const updated = content.replace(oldString, newString);
        await writeFile(resolved, updated, 'utf-8');

        return {
          success: true as const,
          path: relative(cwd, resolved)
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { error: `Échec de l'édition du fichier : ${message}` };
      }
    }
  });
}
