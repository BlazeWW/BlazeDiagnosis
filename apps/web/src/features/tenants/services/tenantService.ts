import { and, count, desc, eq, gte, inArray } from 'drizzle-orm';
import { users } from '@/db/schema/users';
import { db } from '@/db/client';
import { jobCards } from '@/db/schema/jobs';
import { quotes } from '@/db/schema/quotes';
import {
  auditLogs,
  tenantBranding,
  tenantFeatureFlags,
  tenantMembers,
  tenantSettings,
  tenants,
} from '@/db/schema';
import { writeAuditLog } from '@/features/audit/services/auditService';
import {
  requirePermission,
  requireTenantPermission,
} from '@/lib/authorization/guards';
import { ApiRequestError } from '@/lib/api/response';
import {
  enforceTenantFeature,
  enforceTenantLimit,
} from './subscriptionService';



async function getPersistedAuditActorId(
  actorId: string,
): Promise<string | null> {
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(actorId)) {
    return null;
  }

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, actorId))
    .limit(1);

  return user?.id ?? null;
}



export async function listTenants() {
  await requirePermission('platform.tenants.manage');

  return db
    .select()
    .from(tenants)
    .orderBy(desc(tenants.createdAt));
}

export async function createTenant(input: {
  name: string;
  slug: string;
  legalName?: string;
}) {
  const actor = await requirePermission('platform.tenants.manage');
  const name = input.name.trim();
  const slug = input.slug.trim().toLowerCase();
  const legalName = input.legalName?.trim() || undefined;

  if (!name || !slug) {
    throw new ApiRequestError(
      'BAD_REQUEST',
      400,
      'Tenant name and slug are required.',
    );
  }

  const auditActorId = await getPersistedAuditActorId(actor.id);

return db.transaction(async (tx) => {
    const [tenant] = await tx
      .insert(tenants)
      .values({
        name,
        slug,
        legalName,
        // The database default creates the tenant as trial.
      })
      .returning();

    if (!tenant) {
      throw new Error('Tenant creation failed.');
    }

    await tx.insert(tenantBranding).values({
      tenantId: tenant.id,
    });

    await tx.insert(auditLogs).values({
  tenantId: tenant.id,
  actorUserId: auditActorId,
  action: 'CREATE',
  entityType: 'tenant',
  entityId: tenant.id,
  previousValue: null,
  newValue: {
    name: tenant.name,
    slug: tenant.slug,
    status: tenant.status,
  },
});

    return tenant;
  });
}


type TenantLifecycleAction = 'activate' | 'suspend';

const MAX_SUSPENSION_REASON_LENGTH = 500;

function validateSuspensionReason(reason?: string): string | undefined {
  if (reason === undefined) {
    return undefined;
  }

  const trimmedReason = reason.trim();

  if (!trimmedReason) {
    throw new ApiRequestError(
      'BAD_REQUEST',
      400,
      'A suspension reason cannot be empty.',
    );
  }

  if (trimmedReason.length > MAX_SUSPENSION_REASON_LENGTH) {
    throw new ApiRequestError(
      'BAD_REQUEST',
      400,
      'Suspension reason must not exceed 500 characters.',
    );
  }

  return trimmedReason;
}

export async function changeTenantLifecycle(
  tenantId: string,
  action: TenantLifecycleAction,
  suspensionReason?: string,
) {
  
  const actor = await requirePermission('platform.tenants.manage');

  if (!tenantId.trim()) {
    throw new ApiRequestError(
      'BAD_REQUEST',
      400,
      'A tenant ID is required.',
    );
  }

  const reason =
    action === 'suspend'
      ? validateSuspensionReason(suspensionReason)
      : undefined;
const auditActorId = await getPersistedAuditActorId(actor.id);


  return db.transaction(async (tx) => {
    const [existingTenant] = await tx
      .select()
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);

    if (!existingTenant) {
      throw new ApiRequestError(
        'NOT_FOUND',
        404,
        'Tenant not found.',
      );
    }

    const allowedTransitions = {
      trial: ['active', 'suspended'],
      active: ['suspended'],
      suspended: ['active'],
      archived: [],
    } as const;

    const nextStatus =
      action === 'activate' ? 'active' : 'suspended';

    const allowed = (
      allowedTransitions[existingTenant.status] as readonly string[]
    ).includes(nextStatus);

    if (!allowed) {
      throw new ApiRequestError(
        'BAD_REQUEST',
        400,
        `Cannot ${action} a tenant with status ${existingTenant.status}.`,
      );
    }

    const [updatedTenant] = await tx
      .update(tenants)
      .set({
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(tenants.id, tenantId),
          eq(tenants.status, existingTenant.status),
        ),
      )
      .returning();

    if (!updatedTenant) {
      throw new ApiRequestError(
        'CONFLICT',
        409,
        'Tenant status changed before this action could be completed.',
      );
    }

   await tx.insert(auditLogs).values({
  tenantId: updatedTenant.id,
  actorUserId: auditActorId,
  action: action === 'activate' ? 'ACTIVATE' : 'SUSPEND',
  entityType: 'tenant',
  entityId: updatedTenant.id,
  previousValue: {
    status: existingTenant.status,
  },
  newValue: {
    status: updatedTenant.status,
    ...(action === 'suspend' && reason
      ? { reason }
      : {}),
  },
});

    return updatedTenant;
  });
}


export async function activateTenant(tenantId: string) {
  return changeTenantLifecycle(tenantId, 'activate');
}

export async function suspendTenant(
  tenantId: string,
  reason?: string,
) {
  return changeTenantLifecycle(tenantId, 'suspend', reason);
}


export async function getTenantBySlug(slug: string) {
  const [tenant] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);
  return tenant ?? null;
}

export async function setTenantSetting(
  tenantId: string,
  settingKey: string,
  settingValue: Record<string, unknown>,
) {
  await requireTenantPermission(tenantId, 'tenant.settings.update');

  const [setting] = await db
    .insert(tenantSettings)
    .values({ tenantId, settingKey, settingValue })
    .onConflictDoUpdate({
      target: [tenantSettings.tenantId, tenantSettings.settingKey],
      set: { settingValue, updatedAt: new Date() },
    })
    .returning();

  return setting;
}

export async function isFeatureEnabled(tenantId: string, flagKey: string) {
  const [flag] = await db
    .select()
    .from(tenantFeatureFlags)
    .where(
      and(
        eq(tenantFeatureFlags.tenantId, tenantId),
        eq(tenantFeatureFlags.flagKey, flagKey),
      ),
    )
    .limit(1);

  return Boolean(flag?.enabled);
}

export async function getTenantBrandingConfig(tenantId: string) {
  await requireTenantPermission(tenantId, 'tenant.settings.update');

  const [branding] = await db
    .select()
    .from(tenantBranding)
    .where(eq(tenantBranding.tenantId, tenantId))
    .limit(1);

  const [documentSettings] = await db
    .select()
    .from(tenantSettings)
    .where(
      and(
        eq(tenantSettings.tenantId, tenantId),
        eq(tenantSettings.settingKey, 'branding.document'),
      ),
    )
    .limit(1);

  return {
    branding,
    documentSettings: documentSettings?.settingValue ?? {},
  };
}

export async function updateTenantBrandingConfig(
  tenantId: string,
  input: {
    accentColor: string;
    businessEmail?: string;
    businessName: string;
    businessPhone?: string;
    invoicePrefix: string;
    legalName?: string;
    logoUrl?: string;
    primaryColor: string;
    quotePrefix: string;
    secondaryColor: string;
    taxNumber?: string;
    tradingAddress?: string;
  },
) {
  await requireTenantPermission(tenantId, 'tenant.settings.update');
  await enforceTenantFeature(tenantId, 'custom_branding');

  const [existingBranding] = await db
    .select()
    .from(tenantBranding)
    .where(eq(tenantBranding.tenantId, tenantId))
    .limit(1);

  const brandingValues = {
    accentColor: input.accentColor,
    logoUrl: input.logoUrl || null,
    primaryColor: input.primaryColor,
    secondaryColor: input.secondaryColor,
    updatedAt: new Date(),
  };

  const [branding] = existingBranding
    ? await db
        .update(tenantBranding)
        .set(brandingValues)
        .where(eq(tenantBranding.tenantId, tenantId))
        .returning()
    : await db
        .insert(tenantBranding)
        .values({ ...brandingValues, tenantId })
        .returning();

  const documentSettings = await setTenantSetting(tenantId, 'branding.document', {
    businessEmail: input.businessEmail,
    businessName: input.businessName,
    businessPhone: input.businessPhone,
    invoicePrefix: input.invoicePrefix,
    legalName: input.legalName,
    quotePrefix: input.quotePrefix,
    taxNumber: input.taxNumber,
    tradingAddress: input.tradingAddress,
  });

  return { branding, documentSettings };
}

export async function assertCanProvisionStaffSeat(
  tenantId: string,
): Promise<void> {
  await requireTenantPermission(tenantId, 'platform.tenants.manage');

  const [row] = await db
    .select({ total: count() })
    .from(tenantMembers)
    .where(
      and(
        eq(tenantMembers.tenantId, tenantId),
        eq(tenantMembers.status, 'active'),
      ),
    );

  const projectedSeats = Number(row?.total ?? 0) + 1;
  await enforceTenantLimit(tenantId, 'max_staff_seats', projectedSeats);
}

export async function setTenantFeatureFlag(
  tenantId: string,
  flagKey: string,
  enabled: boolean,
  actorUserId: string,
) {
  await requireTenantPermission(tenantId, 'platform.tenants.manage');

  // Read previous value for audit
  const [existing] = await db
    .select()
    .from(tenantFeatureFlags)
    .where(
      and(
        eq(tenantFeatureFlags.tenantId, tenantId),
        eq(tenantFeatureFlags.flagKey, flagKey),
      ),
    )
    .limit(1);

  const previousValue = existing ? { enabled: existing.enabled } : null;

  const [flag] = await db
    .insert(tenantFeatureFlags)
    .values({ tenantId, flagKey, enabled })
    .onConflictDoUpdate({
      target: [tenantFeatureFlags.tenantId, tenantFeatureFlags.flagKey],
      set: { enabled, updatedAt: new Date() },
    })
    .returning();

  await writeAuditLog({
    tenantId,
    actorUserId,
    action: 'UPDATE',
    entityType: 'tenant_feature_flag',
    entityId: flag.id,
    previousValue,
    newValue: { flagKey, enabled: flag.enabled },
  });

  return flag;
}

export async function getTenantUsageMetrics(tenantId: string, days = 30) {
  if (!Number.isFinite(days) || days <= 0) {
    throw new Error('days must be a positive integer');
  }

  await requireTenantPermission(tenantId, 'platform.tenants.manage');

  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [jobCardRow] = await db
    .select({ total: count() })
    .from(jobCards)
    .where(
      and(
        eq(jobCards.tenantId, tenantId),
        gte(jobCards.createdAt, since),
      ),
    );

  const [quoteRow] = await db
    .select({ total: count() })
    .from(quotes)
    .where(
      and(
        eq(quotes.tenantId, tenantId),
        gte(quotes.createdAt, since),
        inArray(quotes.status, ['sent', 'approved', 'locked']),
      ),
    );

  return {
    tenantId,
    days,
    jobsCreated: Number(jobCardRow?.total ?? 0),
    quotesSent: Number(quoteRow?.total ?? 0),
  };
}
