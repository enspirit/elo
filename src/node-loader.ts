/**
 * Finding and reading modules on a filesystem.
 *
 * Kept apart from `src/modules.ts` so that the linker stays free of `fs`: the
 * web playground bundles the compiler for a browser, where there are no files
 * to read and an import is simply refused.
 */

import { readFileSync, realpathSync, statSync } from 'fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'path';
import { ModuleLoader } from './modules';

/** The extension a module path is spelled without. */
const EXTENSION = '.elo';

/**
 * Reads modules from the filesystem, each path resolved against the file that
 * imported it.
 *
 * A path must be relative (`./types`, `../shared/types`) or absolute. A bare
 * `'types'` is refused: that spelling reads as a package name, and Elo has no
 * packages — leaving it free is cheaper than taking it back later.
 *
 * With a `base`, the loader reads the modules of that folder and nothing else:
 * a path that leaves it is refused, by `..`, from the root or through a link.
 * Without one, it reads any module the process can, and paths of a source that
 * has no file are resolved against the working directory.
 */
export function nodeLoader(base?: string): ModuleLoader {
  return (path, from) => {
    if (!path.startsWith('./') && !path.startsWith('../') && !isAbsolute(path)) {
      throw new Error(
        `Cannot import '${path}': a module path must be relative ('./${path}') or absolute`
      );
    }

    const file = path.endsWith(EXTENSION) ? path : path + EXTENSION;
    const id = identify(resolve(from ? dirname(from) : base ?? '.', file));

    const real = realPath(id);
    if (base !== undefined && !(real ? isUnder(realPath(base), real) : isUnder(resolve(base), resolve(id)))) {
      throw new Error(`Cannot import '${path}': it is outside of the folder of this loader`);
    }

    try {
      // A pipe or a device would be waited for, or never end.
      if (real && statSync(real).isFile()) return { id, source: readFileSync(real, 'utf-8') };
    } catch {
      // Not readable: said below.
    }
    throw new Error(
      `Cannot import '${path}': no module at ${id}${from ? `, imported from ${from}` : ''}`
    );
  };
}

/** Where a path leads once its links are followed, or nothing when it leads nowhere. */
function realPath(path: string): string | undefined {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
}

/** Whether an absolute path is in a folder, at any depth. */
function isUnder(folder: string | undefined, path: string): boolean {
  if (folder === undefined) return false;
  const inside = relative(folder, path);
  return inside !== '..' && !inside.startsWith('..' + sep) && !isAbsolute(inside);
}

/**
 * How a module is named in a diagnostic, and how two imports of it are told to
 * be the same module: its path from the working directory when it is under it,
 * and its absolute path otherwise.
 */
function identify(absolute: string): string {
  const fromHere = relative(process.cwd(), absolute);
  return fromHere.startsWith('..') || isAbsolute(fromHere) ? absolute : fromHere;
}
