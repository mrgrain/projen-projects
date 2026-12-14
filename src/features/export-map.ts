import { existsSync, readdirSync } from 'fs';
import { join, posix } from 'path';
import type { javascript } from 'projen';
import type { FeatureMiddleware } from '../utils';

export interface ProjectTrait {
  readonly srcdir?: string;
  readonly libdir?: string;
}

/**
 * Add an export map to package.json that only exposes the package entrypoint
 * and submodules. A submodule is any directory in `srcdir` with an `index.ts`.
 * Directories named `private` or `internal`, or starting with `_`, are skipped.
 * Submodules are not exported when `exportSubmodules` is `false`.
 * Entries in `additionalExports` are added last and win over generated ones.
 * Deep imports into the package are not allowed.
 * Nothing is added when `exportMap` is `false`.
 *
 * @param additionalExports more subpaths to expose, e.g. `{ './.jsii': './.jsii' }`
 */
export function makeMiddleware(additionalExports: Record<string, string> = {}): FeatureMiddleware<javascript.NodeProject & ProjectTrait> {
  return (project, options) => {
    const entrypoint = project.package.entrypoint;
    if (options.exportMap === false || !entrypoint) {
      return project;
    }

    project.package.addField('exports', {
      '.': {
        types: toSubpath(options.entrypointTypes ?? entrypoint.replace(/\.js$/, '.d.ts')),
        default: toSubpath(entrypoint),
      },
      ...((options.exportSubmodules ?? true) ? submoduleExports(project) : {}),
      './package.json': './package.json',
      ...additionalExports,
      ...options.additionalExports,
    });

    return project;
  };
}

function submoduleExports(project: javascript.NodeProject & ProjectTrait): Record<string, { types: string; default: string }> {
  if (!project.srcdir || !project.libdir) {
    return {};
  }

  const exports: Record<string, { types: string; default: string }> = {};
  for (const module of findSubmodules(join(project.outdir, project.srcdir))) {
    const lib = posix.join(project.libdir, module, 'index');
    exports[toSubpath(module)] = {
      types: toSubpath(`${lib}.d.ts`),
      default: toSubpath(`${lib}.js`),
    };
  }
  return exports;
}

function findSubmodules(dir: string, prefix = ''): string[] {
  if (!existsSync(dir)) {
    return [];
  }

  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !isHidden(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(entry => {
      const module = posix.join(prefix, entry.name);
      const path = join(dir, entry.name);
      const self = existsSync(join(path, 'index.ts')) ? [module] : [];
      return [...self, ...findSubmodules(path, module)];
    });
}

function isHidden(name: string): boolean {
  return name === 'private' || name === 'internal' || name.startsWith('_');
}

function toSubpath(path: string): string {
  return `./${path.replace(/^\.\//, '')}`;
}
