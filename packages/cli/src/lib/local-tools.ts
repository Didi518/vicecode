import { existsSync, lstatSync } from 'node:fs';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import { toolInputSchemas, Mode, type ModeType } from '@nightcode/shared';

const MAX_FILE_SIZE = 10_000;
const MAX_RESULTS = 200;
const MAX_MATCHES = 50;
const MAX_OUTPUT = 20_000;
const DEFAULT_TIMEOUT = 30_000;
const PROTECTED_NAMES = new Set([
  '.git',
  'node_modules',
  '.ssh',
  '.aws',
  '.npmrc',
  '.netrc',
  'id_rsa',
  'id_ed25519'
]);

function resolveExecutable(name: 'grep' | 'bash'): string {
  const executable = Bun.which(name);

  if (executable) return executable;

  if (process.platform === 'win32') {
    const candidates = [
      join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Git', 'usr', 'bin', `${name}.exe`),
      join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Git', 'usr', 'bin', `${name}.exe`)
    ];

    for (const candidate of candidates) {
      if (isAbsolute(candidate) && existsSync(candidate)) {
        return candidate;
      }
    }
  }

  throw new Error(
    `Exécutable "${name}" introuvable. ` + 'Installez Git Bash ou ajoutez-le au PATH.'
  );
}

function isProtectedPath(path: string): boolean {
  return path.split(sep).some((part) => {
    const name = part.toLowerCase();

    return (
      PROTECTED_NAMES.has(name) ||
      name === '.env' ||
      name.startsWith('.env.') ||
      /\.(pem|key|p12|pfx)$/.test(name)
    );
  });
}

function resolveInsideCwd(path: string) {
  const cwd = process.cwd();
  const resolved = resolve(cwd, path);
  const rel = relative(cwd, resolved);

  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error(`Path ${path} est en dehors du répertoire courant`);
  }

  if (isProtectedPath(rel)) {
    throw new Error(`Accès refusé : fichier ou répertoire protégé`);
  }

  let current = cwd;

  for (const part of rel.split(sep).filter(Boolean)) {
    if (process.platform === 'win32' && (part.includes(':') || /[. ]$/.test(part))) {
      throw new Error('Chemin non autorisé');
    }

    current = join(current, part);

    try {
      const info = lstatSync(current);

      if (info.isSymbolicLink()) {
        throw new Error('Accès refusé : lien symbolique non autorisé');
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        break;
      }

      throw error;
    }
  }

  return { cwd, resolved };
}

function isAccessiblePath(path: string): boolean {
  try {
    resolveInsideCwd(path);
    return true;
  } catch {
    return false;
  }
}

async function* getSearchFiles(directory: string, include?: Bun.Glob): AsyncGenerator<string> {
  const entries = await readdir(directory, {
    withFileTypes: true
  });

  for (const entry of entries) {
    const entryPath = join(directory, entry.name);

    if (!isAccessiblePath(entryPath)) continue;

    if (entry.isDirectory()) {
      yield* getSearchFiles(entryPath, include);
    } else if (entry.isFile()) {
      if (include && !include.match(entry.name)) continue;

      yield entryPath;
    }
  }
}

function truncate(value: string, limit: number) {
  return value.length > limit
    ? `${value.slice(0, limit)}\n... (coupé, ${value.length} caractères au total)`
    : value;
}

function getShellEnvironment(): Record<string, string> {
  const allowed = new Set([
    'PATH',
    'HOME',
    'USER',
    'USERNAME',
    'USERPROFILE',
    'SHELL',
    'LANG',
    'LC_ALL',
    'TEMP',
    'TMP',
    'TMPDIR',
    'SYSTEMROOT',
    'WINDIR',
    'COMSPEC',
    'PATHEXT',
    'APPDATA',
    'LOCALAPPDATA'
  ]);

  const env: Record<string, string> = {};

  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && allowed.has(key.toUpperCase())) {
      env[key] = value;
    }
  }

  return { ...env, TERM: 'dumb' };
}
export async function executeLocalTool(
  toolName: string,
  input: unknown,
  mode: ModeType,
  confirmBash?: (command: string) => Promise<boolean>
) {
  if (mode !== Mode.BUILD && !['readFile', 'listDirectory', 'glob', 'grep'].includes(toolName)) {
    throw new Error(`Outil ${toolName} non autorisé hors du mode BUILD`);
  }

  switch (toolName) {
    case 'readFile': {
      const { path } = toolInputSchemas.readFile.parse(input);
      const { resolved } = resolveInsideCwd(path);
      const content = await readFile(resolved, 'utf-8');
      return content.length > MAX_FILE_SIZE
        ? { content: content.slice(0, MAX_FILE_SIZE), truncated: true, totalLength: content.length }
        : { content };
    }
    case 'listDirectory': {
      const { path } = toolInputSchemas.listDirectory.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);
      const entries = await readdir(resolved);
      const results: { name: string; type: 'file' | 'directory' }[] = [];

      for (const entry of entries) {
        if (entry.startsWith('.') || entry === 'node_modules') continue;

        const entryPath = join(resolved, entry);

        if (!isAccessiblePath(entryPath)) continue;

        const info = await stat(entryPath);

        results.push({
          name: entry,
          type: info.isDirectory() ? 'directory' : 'file'
        });
      }

      results.sort((a, b) =>
        a.type !== b.type ? (a.type === 'directory' ? -1 : 1) : a.name.localeCompare(b.name)
      );
      return { path: relative(cwd, resolved) || '.', entries: results };
    }
    case 'glob': {
      const { pattern, path } = toolInputSchemas.glob.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);
      const glob = new Bun.Glob(pattern);
      const files: string[] = [];
      let truncated = false;

      for await (const match of glob.scan({
        cwd: resolved,
        dot: false,
        onlyFiles: true,
        followSymlinks: false
      })) {
        const filePath = join(resolved, match);

        if (!isAccessiblePath(filePath)) continue;

        if (files.length >= MAX_RESULTS) {
          truncated = true;
          break;
        }

        files.push(relative(cwd, filePath));
      }

      files.sort();
      return { files, ...(truncated ? { truncated: true } : {}) };
    }
    case 'grep': {
      const { pattern, path, include } = toolInputSchemas.grep.parse(input);

      const { cwd, resolved } = resolveInsideCwd(path);
      const includeGlob = include ? new Bun.Glob(include) : undefined;

      const matches: {
        file: string;
        line: number;
        content: string;
      }[] = [];

      const searchBatch = async (files: string[]) => {
        const proc = Bun.spawn(
          [
            resolveExecutable('grep'),
            '-nH',
            '-I',
            '--color=never',
            '-E',
            '-m',
            String(MAX_MATCHES + 1),
            '--',
            pattern,
            ...files
          ],
          {
            cwd,
            stdout: 'pipe',
            stderr: 'pipe'
          }
        );

        const [stdout, stderr] = await Promise.all([
          new Response(proc.stdout).text(),
          new Response(proc.stderr).text()
        ]);

        const exitCode = await proc.exited;

        if (exitCode !== 0 && exitCode !== 1) {
          throw new Error(`grep a échoué: ${stderr.trim()}`);
        }

        for (const line of stdout.split(/\r?\n/)) {
          const match = line.match(/^(.+?):(\d+):(.*)$/);

          if (!match) continue;

          matches.push({
            file: relative(cwd, match[1]!),
            line: Number(match[2]),
            content: match[3]!
          });

          if (matches.length > MAX_MATCHES) break;
        }
      };

      const batch: string[] = [];

      for await (const file of getSearchFiles(resolved, includeGlob)) {
        batch.push(file);

        if (batch.length >= 32) {
          await searchBatch(batch);
          batch.length = 0;

          if (matches.length > MAX_MATCHES) break;
        }
      }

      if (batch.length && matches.length <= MAX_MATCHES) {
        await searchBatch(batch);
      }

      if (!matches.length) {
        return {
          matches: [],
          message: 'Aucun résultat trouvé'
        };
      }

      const truncated = matches.length > MAX_MATCHES;

      return {
        matches: matches.slice(0, MAX_MATCHES),
        ...(truncated ? { truncated: true } : {})
      };
    }
    case 'writeFile': {
      const { path, content } = toolInputSchemas.writeFile.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);
      await mkdir(dirname(resolved), { recursive: true });
      await writeFile(resolved, content, 'utf-8');
      return {
        success: true as const,
        path: relative(cwd, resolved),
        bytesWritten: Buffer.byteLength(content, 'utf-8')
      };
    }
    case 'editFile': {
      const { path, oldString, newString } = toolInputSchemas.editFile.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);
      const content = await readFile(resolved, 'utf-8');
      const occurrences = content.split(oldString).length - 1;

      if (occurrences === 0)
        throw new Error(`La chaîne "${oldString}" n'a pas été trouvée dans le fichier ${path}`);
      if (occurrences > 1)
        throw new Error(
          `La chaîne "${oldString}" apparaît ${occurrences} fois dans le fichier ${path}, édition annulée`
        );

      await writeFile(resolved, content.replace(oldString, newString), 'utf-8');
      return { success: true as const, path: relative(cwd, resolved) };
    }
    case 'bash': {
      const { command, timeout = DEFAULT_TIMEOUT } = toolInputSchemas.bash.parse(input);

      if (!confirmBash || !(await confirmBash(command))) {
        throw new Error("Exécution Bash refusée par l'utilisateur");
      }

      const proc = Bun.spawn([resolveExecutable('bash'), '-c', command], {
        cwd: resolveInsideCwd('.').resolved,
        stdout: 'pipe',
        stderr: 'pipe',
        env: getShellEnvironment()
      });
      const timer = setTimeout(() => proc.kill(), timeout);
      const [stdout, stderr] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text()
      ]);
      const exitCode = await proc.exited;
      clearTimeout(timer);
      return {
        stdout: truncate(stdout, MAX_OUTPUT),
        stderr: truncate(stderr, MAX_OUTPUT),
        exitCode
      };
    }
    default:
      throw new Error(`Outil inconnu: ${toolName}`);
  }
}
