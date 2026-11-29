import { readdirSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';

const core = resolve('src/core');
const portableGlobals = new Set([
  'AbortSignal', 'atob', 'btoa', 'crypto', 'setTimeout', 'TextDecoder', 'TextEncoder', 'URL', 'URLSearchParams', 'WebAssembly',
]);
const hostEscapeHatches = new Set(['globalThis', 'process', 'require']);
const purePackages = new Set(['@pdf-lib/fontkit', 'bidi-js', 'fast-xml-parser', 'fflate', 'papaparse', 'pdf-lib']);

it('keeps browser and network capabilities out of core source (CORE_SCAN = 0)', () => {
  const rootNames = readdirSync(core, { recursive: true, encoding: 'utf8' })
    .filter(name => /(?<!\.d)\.(?:[cm]?[jt]s|[jt]sx)$/u.test(name))
    .map(name => resolve(core, name));
  const options: ts.CompilerOptions = {
    allowJs: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], resolveJsonModule: true,
  };
  const program = ts.createProgram(rootNames, options);
  const checker = program.getTypeChecker();
  const violations: string[] = [];

  for (const file of rootNames) {
    const source = program.getSourceFile(file)!;
    function report(node: ts.Node, detail: string) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      violations.push(`${relative(core, file)}:${line + 1} ${detail}`);
    }
    function visit(node: ts.Node) {
      const specifier = (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) ? node.moduleSpecifier
        : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword ? node.arguments[0] : undefined;
      if (specifier && ts.isStringLiteralLike(specifier)) {
        const target = ts.resolveModuleName(specifier.text, file, options, ts.sys).resolvedModule;
        const path = target && relative(core, target.resolvedFileName);
        if (specifier.text.startsWith('.') ? !path || isAbsolute(path) || path.startsWith('..') : !purePackages.has(specifier.text)) {
          report(specifier, `Nonportable import ${specifier.text}`);
        }
      } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        report(node, 'Dynamic module specifier');
      }
      if (ts.isIdentifier(node)) {
        const symbol = checker.getSymbolAtLocation(node);
        const topLevelHost = symbol?.declarations?.some(decl => {
          const hostDeclaration = ts.isVariableDeclaration(decl) ? decl.parent.parent : decl;
          return ts.isSourceFile(hostDeclaration.parent)
            && /(?:^|[/\\])lib\.dom(?:\.iterable)?\.d\.ts$/u.test(decl.getSourceFile().fileName);
        });
        if (topLevelHost && !portableGlobals.has(node.text) || !symbol?.declarations?.length && hostEscapeHatches.has(node.text)) {
          report(node, `Host identifier ${node.text}`);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }

  expect(rootNames.length).toBeGreaterThan(0);
  expect(violations).toEqual([]);
}, 30_000);
