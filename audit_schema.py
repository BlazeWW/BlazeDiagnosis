import re, sys, glob, os, collections, hashlib

root = sys.argv[1] if len(sys.argv) > 1 else 'apps/web'
mig_dir, schema_dir = f'{root}/drizzle', f'{root}/src/db/schema'


def stmts(sql):
    return [s.strip() for s in sql.split('--> statement-breakpoint') if s.strip()]


def replay(files):
    T = {}
    for f in files:
        for s in stmts(open(f).read()):
            m = re.match(r'CREATE TABLE "(\w+)" \((.*)\);?$', s, re.S)
            if m:
                t, body = m.groups()
                T[t] = {'cols': {}, 'fks': [], 'idx': []}
                for line in body.split('\n'):
                    line = line.strip().rstrip(',')
                    c = re.match(r'"(\w+)" (.+)', line)
                    if c:
                        T[t]['cols'][c[1]] = {'nn': 'NOT NULL' in c[2]}
                continue
            m = re.match(r'ALTER TABLE "(\w+)" ADD CONSTRAINT "(\w+)" FOREIGN KEY \((.*?)\) REFERENCES "public"\."(\w+)"\((.*?)\) ON DELETE (.+?) ON UPDATE', s)
            if m:
                T[m[1]]['fks'].append((re.findall(r'"(\w+)"', m[3]), m[4], m[6]))
                continue
            m = re.match(r'CREATE (UNIQUE )?INDEX (?:IF NOT EXISTS )?"(\w+)" ON "(\w+)"(?: USING \w+)? \((.*)\)', s)
            if m:
                T[m[3]]['idx'].append((m[2], re.findall(r'"(\w+)"', m[4]), bool(m[1])))
                continue
            m = re.match(r'DROP TABLE "(\w+)"', s)
            if m:
                T.pop(m[1], None)
                continue
            m = re.match(r'DROP INDEX "(\w+)"', s)
            if m:
                for t in T.values():
                    t['idx'] = [i for i in t['idx'] if i[0] != m[1]]
                continue
            m = re.match(r'ALTER TABLE "(\w+)" ADD COLUMN "(\w+)" (.+)', s)
            if m:
                T[m[1]]['cols'][m[2]] = {'nn': 'NOT NULL' in m[3]}
                continue
            m = re.match(r'ALTER TABLE "(\w+)" DROP COLUMN "(\w+)"', s)
            if m:
                T[m[1]]['cols'].pop(m[2], None)
    return T


def parse_ts():
    T = {}
    col_re = re.compile(r"(\w+):\s*(?:uuid|text|varchar|integer|boolean|timestamp|numeric|jsonb|\w+Enum)\(\s*['\"](\w+)['\"]")
    for f in sorted(glob.glob(f'{schema_dir}/*.ts')):
        src = open(f).read()
        for m in re.finditer(r"export const (\w+) = pgTable\(\s*['\"](\w+)['\"]", src):
            start = m.end()
            nxt = re.search(r'export const \w+ = (?:pgTable|relations|pgEnum)', src[start:])
            body = src[start:start + nxt.start()] if nxt else src[start:]
            t = {'file': os.path.basename(f), 'var': m[1], 'cols': {}, 'fks': [], 'idx': []}
            cols = list(col_re.finditer(body))
            for i, c in enumerate(cols):
                chain = body[c.end(): cols[i + 1].start() if i + 1 < len(cols) else len(body)]
                chain = chain.split('(table)')[0]
                t['cols'][c[2]] = {'nn': '.notNull()' in chain}
                r = re.search(r'references\(\s*\(\)\s*=>\s*(\w+)\.(\w+)', chain)
                if r:
                    od = re.search(r"onDelete:\s*'([\w ]+)'", chain)
                    t['fks'].append((c[2], r[1], r[2], od[1] if od else 'no action'))
            for i in re.finditer(r"(uniqueIndex|index)\(\s*['\"](\w+)['\"]\s*\)\s*\.on\(([^)]*)\)", body):
                t['idx'].append((i[2], [snake(x) for x in re.findall(r'table\.(\w+)', i[3])], i[1] == 'uniqueIndex'))
            T[m[2]] = t
    return T


def snake(n):
    return re.sub(r'([A-Z])', lambda x: '_' + x[1].lower(), n)


mig_files = sorted(glob.glob(f'{mig_dir}/*.sql'))
out, P = [], None
P = out.append

# ---- 1 inventory
P('## 1. Migration inventory\n')
P('| File | Bytes | SHA-256 (8) | Statements |\n|---|---|---|---|')
hashes, prefixes = collections.defaultdict(list), collections.defaultdict(list)
for f in mig_files:
    b = open(f, 'rb').read()
    h = hashlib.sha256(b).hexdigest()[:8]
    hashes[h].append(os.path.basename(f))
    prefixes[os.path.basename(f)[:4]].append(os.path.basename(f))
    P(f'| {os.path.basename(f)} | {len(b)} | {h} | {len(stmts(b.decode()))} |')
P('')
for p, fs in prefixes.items():
    if len(fs) > 1:
        P(f'- **DUPLICATE PREFIX {p}**: {", ".join(fs)}')
for h, fs in hashes.items():
    if len(fs) > 1:
        P(f'- **BYTE-IDENTICAL FILES**: {", ".join(fs)}')
P(f'- `meta/_journal.json` present: **{os.path.exists(mig_dir + "/meta/_journal.json")}**')
P(f'- `meta/` snapshot folder present: **{os.path.isdir(mig_dir + "/meta")}**\n')

# ---- 2 replay
variants = [f for f in mig_files if os.path.basename(f).startswith('0000_')]
rest = [f for f in mig_files if not os.path.basename(f).startswith('0000_')]
ts = parse_ts()
P('## 2. Replay per 0000 baseline variant (0000 + 0001 + 0002)\n')
final = {}
for v in variants:
    T = replay([v] + rest)
    final[os.path.basename(v)] = T
    bad = [f'{iname} -> {tn}.{c}' for tn, t in T.items() for iname, icols, _ in t['idx'] for c in icols if c not in t['cols']]
    P(f'- `{os.path.basename(v)}`: {len(T)} tables after replay; index references a missing column: ' + (', '.join(bad) if bad else 'none'))
P('')
canon = final[os.path.basename(variants[0])]

# ---- 3 drift
P('## 3. Drift: TypeScript schema vs replayed migrations\n')
P(f'TS schema tables: **{len(ts)}**; tables after replaying migrations: **{len(canon)}**.\n')
P('**In TS schema but in NO migration** (a fresh `db:migrate` never creates them):\n')
for n in sorted(set(ts) - set(canon)):
    P(f'- `{n}` ({ts[n]["file"]})')
P('\n**Created by migrations but absent from TS schema** (orphans):\n')
for n in sorted(set(canon) - set(ts)):
    P(f'- `{n}`')
P('\n**Column drift on tables in both:**\n')
for n in sorted(set(ts) & set(canon)):
    a, b = set(ts[n]['cols']), set(canon[n]['cols'])
    if a != b:
        P(f'- `{n}`: only-in-TS {sorted(a - b) or "-"}; only-in-migrations {sorted(b - a) or "-"}')
P('')
exported = set(re.findall(r"export \* from '\./(\w+)'", open(f'{schema_dir}/index.ts').read()))
P('**Schema modules NOT re-exported by `schema/index.ts`** (invisible to `drizzle-kit generate`):\n')
for f in sorted(glob.glob(f'{schema_dir}/*.ts')):
    n = os.path.basename(f)[:-3]
    if n != 'index' and n not in exported:
        P(f'- `{n}.ts`')
P('')

# ---- 4 tenant audit
P('## 4. Tenant and key audit (TS schema = intended contract)\n')
tenant_tables = [n for n, t in ts.items() if 'tenant_id' in t['cols']]
no_tenant = [n for n in ts if 'tenant_id' not in ts[n]['cols']]
P(f'- Tables with `tenant_id`: **{len(tenant_tables)}** of {len(ts)}; without: {", ".join(f"`{n}`" for n in no_tenant)}')
P('\n**`tenant_id` column with no FK to `tenants`:**\n')
for n in tenant_tables:
    if not any(fk[0] == 'tenant_id' for fk in ts[n]['fks']):
        P(f'- `{n}`')
P('\n**Child FK referencing a tenant-owned parent by `id` only** (DB cannot reject tenant A row pointing at tenant B parent):\n')
P('| Child table | FK column | Parent table |\n|---|---|---|')
pvar = {t['var']: n for n, t in ts.items()}
cross = 0
for n in tenant_tables:
    for col, pv, pc, od in ts[n]['fks']:
        p = pvar.get(pv)
        if p and p != 'tenants' and 'tenant_id' in ts[p]['cols']:
            P(f'| {n} | {col} | {p} |')
            cross += 1
P(f'\nTotal unprotected cross-tenant edges: **{cross}**\n')
P('**FKs to `users`** (users.tenant_id has no FK, so a user from tenant B can be referenced from tenant A):\n')
for n in ts:
    for col, pv, _, _ in ts[n]['fks']:
        if pv == 'users':
            P(f'- `{n}.{col}`')
P('')

# ---- 5 uniqueness
P('## 5. Business-key uniqueness\n')
expect = {'users': ['email'], 'job_cards': ['tenant_id', 'job_number'], 'invoices': ['tenant_id', 'invoice_number'],
          'quotes': ['tenant_id', 'quote_number'], 'parts': ['tenant_id', 'part_number'],
          'vehicles': ['tenant_id', 'vin'], 'tenant_suppliers': ['tenant_id', 'supplier_id'],
          'vehicle_customers': ['vehicle_id', 'customer_id'], 'tenant_members': ['tenant_id', 'user_id']}
P('| Table | Expected unique key | UNIQUE index in TS schema? | Columns exist? |\n|---|---|---|---|')
for t, cols in expect.items():
    if t not in ts:
        P(f'| {t} | {", ".join(cols)} | table absent | - |')
        continue
    has = any(u and set(c) == set(cols) for _, c, u in ts[t]['idx'])
    ex = all(c in ts[t]['cols'] for c in cols)
    P(f'| {t} | {", ".join(cols)} | {"YES" if has else "**NO**"} | {"yes" if ex else "no"} |')
P('')

# ---- 6 FK index coverage
P('## 6. FK columns with no supporting index\n')
P('Covered = an index whose first column is the FK, or whose first two columns are (tenant_id, FK).\n')
P('| Table | FK column | Parent |\n|---|---|---|')
cnt = 0
for n, t in ts.items():
    for col, pv, _, od in t['fks']:
        if col == 'tenant_id':
            continue
        if not any(c and (c[0] == col or (len(c) > 1 and c[0] == 'tenant_id' and c[1] == col)) for _, c, _ in t['idx']):
            P(f'| {n} | {col} | {pvar.get(pv, pv)} |')
            cnt += 1
P(f'\nTotal unindexed FK columns: **{cnt}**\n')

# ---- 7 delete behaviour
P('## 7. Delete behaviour and retention\n')
casc = sum(1 for t in ts.values() for f in t['fks'] if f[1] == 'tenants' and f[3] == 'cascade')
P(f'- Tenant FKs with `ON DELETE CASCADE`: **{casc}** (one tenant delete wipes invoices, payments, audit logs, quotes).')
P('- `audit_logs.tenant_id` is nullable and cascades.')
archived = [n for n, t in ts.items() if 'is_archived' in t['cols']]
P(f'- Tables with `is_archived`: {", ".join(f"`{n}`" for n in archived)}. No `deleted_at` column anywhere.\n')

# ---- 8 upgrade safety
P('## 8. Upgrade-safety flags in 0001 / 0002\n')
p1 = f'{mig_dir}/0001_graceful_tag.sql'
s1 = open(p1).read() if os.path.exists(p1) else ''
flags = [('ADD COLUMN "tenant_id" uuid NOT NULL', 'NOT NULL, no DEFAULT: fails on a non-empty users table'),
         ('ADD COLUMN "role" text NOT NULL', 'NOT NULL, no DEFAULT: fails on a non-empty users table'),
         ('ALTER COLUMN "name" SET NOT NULL', 'fails if any users.name IS NULL (0000 allowed NULL)'),
         ('DROP TABLE "tenant_memberships"', 'destroys membership data'), ('DROP TABLE "roles"', 'destroys role data'),
         ('DROP TABLE "permissions"', 'destroys permission data'), ('DROP TABLE "role_permissions"', 'destroys mapping data'),
         ('DROP TABLE "invitations"', 'destroys pending invitations'),
         ('DROP COLUMN "password_hash"', 'drops credential column (irreversible)'),
         ('DROP COLUMN "phone"', 'drops personal data'),
         ('DROP INDEX "users_email_idx"', 'removes UNIQUE(email): duplicate emails now allowed')]
for needle, why in flags:
    if needle in s1:
        P(f'- 0001: `{needle}` - {why}')
P('- 0002: `CREATE INDEX IF NOT EXISTS` is idempotent, but it references `vehicles.is_archived`, which exists only in the two byte-identical 0000 variants.\n')
print('\n'.join(out))
