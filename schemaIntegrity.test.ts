import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { is } from 'drizzle-orm';

import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import * as schema from '../schema';

const migrationsUrl = new URL('../../../drizzle', import.meta.url);
const migrationsDir = decodeURIComponent(migrationsUrl.pathname).replace(/^\/([A-Za-z]:)/, '$1');
const tables = Object.values(schema).filter((v): v is PgTable => is(v, PgTable));
const configs = tables.map((t) => getTableConfig(t));
const sqlFiles = readdirSync(migrationsDir).filter((f: string) => f.endsWith('.sql')).sort();
const allSql = sqlFiles.map((f: any) => readFileSync(`${migrationsDir}/${f}`, 'utf8')).join('\n');

describe('schema contract (passing today)', () => {
  it('exports a non-trivial set of tables', () => {
    expect(configs.length).toBeGreaterThan(30);
  });

  it('every tenant-owned table has a NOT NULL tenant_id, except audit_logs', () => {
    for (const c of configs) {
      const col = c.columns.find((x: { name: string; }) => x.name === 'tenant_id');
      if (!col || c.name === 'audit_logs') continue;
      expect(col.notNull, `${c.name}.tenant_id must be NOT NULL`).toBe(true);
    }
  });

  it('tenant slug and domain are unique', () => {
    const cfg = (n: string) => configs.find((c) => c.name === n)!;
    expect(cfg('tenants').indexes.some((i: { config: { unique: any; }; }) => i.config.unique)).toBe(true);
    expect(cfg('tenant_domains').indexes.some((i: { config: { unique: any; }; }) => i.config.unique)).toBe(true);
  });
});

describe('known defects (it.fails = defect still present)', () => {
  it.fails('BD-005-F1: migration number prefixes are unique', () => {
    const prefixes = sqlFiles.map((f: string | any[]) => f.slice(0, 4));
    expect(new Set(prefixes).size).toBe(prefixes.length);
  });

  it.fails('BD-005-F2: drizzle meta/_journal.json exists', () => {
    expect(existsSync(`${migrationsDir}/meta/_journal.json`)).toBe(true);
  });

  it.fails('BD-005-F3: every schema table is created by some migration', () => {
    const missing = configs.map((c) => c.name).filter((n) => !allSql.includes(`CREATE TABLE "${n}"`));
    expect(missing).toEqual([]);
  });

  it.fails('BD-005-F4: users.tenant_id has a foreign key to tenants', () => {
    const users = configs.find((c) => c.name === 'users')!;
    expect(users.foreignKeys.some((fk: { reference: () => { (): any; new(): any; columns: any[]; }; }) => fk.reference().columns.some((c: { name: string; }) => c.name === 'tenant_id'))).toBe(true);
  });

  it.fails('BD-005-F5: tenant-owned parent->child references are composite (tenant_id, id)', () => {
    const single: string[] = [];
    for (const c of configs) {
      if (!c.columns.some((x: { name: string; }) => x.name === 'tenant_id')) continue;
      for (const fk of c.foreignKeys) {
        const ref = fk.reference();
        const parent = getTableConfig(ref.foreignTable);
        const parentTenantOwned = parent.columns.some((x: { name: string; }) => x.name === 'tenant_id');
        if (parent.name !== 'tenants' && parentTenantOwned && ref.columns.length < 2) {
          single.push(`${c.name}.${ref.columns.map((x: { name: any; }) => x.name).join(',')} -> ${parent.name}`);
        }
      }
    }
    expect(single).toEqual([]);
  });

  it.fails('BD-005-F6: job_cards, invoices and quotes have a per-tenant unique number', () => {
    for (const n of ['job_cards', 'invoices', 'quotes']) {
      const c = configs.find((x) => x.name === n)!;
      const ok = c.indexes.some((i: { config: { unique: any; columns: string | any[]; }; }) => i.config.unique && i.config.columns.length === 2) ||
        c.uniqueConstraints.some((u: { columns: unknown[] }) => u.columns.length === 2);
      expect(ok, `${n} needs UNIQUE(tenant_id, <number>)`).toBe(true);
    }
  });
});
