/**
 * The scripts that measure the real database, or bring its deals out, must not be able to
 * write there. Each is read here with every module it imports, and no write of
 * firebase-admin may be named in it.
 *
 * Only one module may talk to the database, and what it hands out is plain data; the pure
 * modules of the app it leans on import no Firebase at all.
 */
import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../..')
const SCRIPTS = ['scripts/prod.measure.ts', 'scripts/journals.export.ts']
const READER = 'scripts/firestoreReads.ts'

/** Every name firebase-admin gives to a write, or to what groups or schedules writes. */
const WRITES = new Set([
  'add',
  'set',
  'create',
  'update',
  'delete',
  'batch',
  'commit',
  'bulkWriter',
  'recursiveDelete',
  'runTransaction',
  'WriteBatch',
  'BulkWriter',
  'Transaction',
  'FieldValue',
])

interface Source {
  file: string
  /** Modules imported at run time, with the names taken from each */
  imports: { from: string; names: string[] }[]
  /** The writes named in the code, as a name or as a string */
  writes: string[]
}

function read(file: string): Source {
  const text = readFileSync(resolve(ROOT, file), 'utf8')
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const source: Source = { file, imports: [], writes: [] }
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      const clause = ts.isImportDeclaration(node) ? node.importClause : undefined
      const typeOnly = ts.isExportDeclaration(node) ? node.isTypeOnly : clause?.isTypeOnly
      const bindings = clause?.namedBindings
      const named = bindings && ts.isNamedImports(bindings) ? [...bindings.elements] : null
      const values = named?.filter((e) => !e.isTypeOnly).map((e) => (e.propertyName ?? e.name).getText())
      const erased = typeOnly || (named !== null && named.length > 0 && values?.length === 0 && !clause?.name)
      if (!erased)
        source.imports.push({
          from: (node.moduleSpecifier as ts.StringLiteral).text,
          names: values ?? ['*'],
        })
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword)
      source.imports.push({ from: node.arguments[0].getText().slice(1, -1), names: ['*'] })
    if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && WRITES.has(node.text))
      source.writes.push(node.text)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return source
}

/** The script and everything it imports from the repository, at any depth. */
function closure(entry: string): Source[] {
  const seen = new Map<string, Source>()
  const follow = (file: string): void => {
    if (seen.has(file)) return
    const source = read(file)
    seen.set(file, source)
    for (const { from } of source.imports)
      if (from.startsWith('.')) follow(relative(ROOT, resolve(ROOT, dirname(file), `${from}.ts`)))
  }
  follow(entry)
  return [...seen.values()]
}

describe.each(SCRIPTS)('%s only reads the real database', (script) => {
  const sources = closure(script)
  const scripts = sources.filter((s) => s.file.startsWith('scripts/'))

  it('names no write of firebase-admin, in the script or in the module that reads for it', () => {
    expect(scripts.map((s) => s.file).sort()).toEqual([READER, script].sort())
    for (const s of scripts) expect(s.writes, s.file).toEqual([])
  })

  it('reaches the database through one module, which takes nothing but the client', () => {
    const firebase = sources.flatMap((s) =>
      s.imports
        .filter((i) => /firebase|firestore$/.test(i.from) && !i.from.startsWith('.'))
        .map((i) => ({ in: s.file, ...i })),
    )
    expect(firebase).toEqual([
      { in: READER, from: 'firebase-admin/app', names: ['initializeApp'] },
      { in: READER, from: 'firebase-admin/firestore', names: ['getFirestore'] },
    ])
  })

  it('leans on the pure modules of the app alone', () => {
    const others = sources.filter((s) => !s.file.startsWith('scripts/')).map((s) => s.file)
    expect(others.length).toBeGreaterThan(0)
    expect(others.filter((f) => !f.startsWith('src/game/'))).toEqual([])
  })
})

describe('the reading of a script', () => {
  it('would see a write: the script that rebuilds the archives has one', () => {
    expect(read('scripts/archives.rebuild.ts').writes).toContain('set')
  })
})
