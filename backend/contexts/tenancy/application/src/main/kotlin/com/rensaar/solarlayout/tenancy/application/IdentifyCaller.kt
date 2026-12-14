package com.rensaar.solarlayout.tenancy.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.TenantScope
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Membership
import com.rensaar.solarlayout.tenancy.domain.RolePermissions
import com.rensaar.solarlayout.tenancy.domain.Tenant
import com.rensaar.solarlayout.tenancy.domain.UserAccount

/** What a verified session token says about its caller. */
data class CallerClaims(
    val user: IdpUserRef,
    val organization: IdpOrganizationRef,
    val role: TenantRole,
    val staff: Boolean,
)

/**
 * Turns a verified session token into the request's [Actor]: the platform's
 * own user and tenant IDs, and the permissions of the token's role.
 *
 * The first request from an unknown user, organisation or membership creates
 * its record from Clerk (just-in-time provisioning), with an audit entry.
 * Each step is idempotent, so a retried or concurrent first request reads
 * what the earlier one created (ADR 028).
 *
 * Runs without an actor: it is how the actor comes to exist. The role and
 * the tenant come from the token, never from the local copy (ADR 009).
 */
class IdentifyCaller(
    private val users: UserAccountRepository,
    private val tenants: TenantRepository,
    private val memberships: MembershipRepository,
    private val identityProvider: IdentityProviderPort,
    private val tenantScope: TenantScope,
    ports: CommonPorts,
) {
    private val transactions = ports.transactions
    private val events = ports.events
    private val clock = ports.clock
    private val ids = ports.ids

    operator fun invoke(claims: CallerClaims): Actor {
        val user = userFor(claims.user)
        val tenant = tenantFor(claims.organization, user.id)
        tenantScope.runAs(tenant.id) { ensureMembership(tenant.id, user.id, claims.role) }
        return Actor(tenant.id, user.id, claims.role, RolePermissions.of(claims.role), claims.staff)
    }

    private fun userFor(ref: IdpUserRef): UserAccount =
        transactions.read { users.findByIdpRef(ref) } ?: firstOrConcurrent({ users.findByIdpRef(ref) }) {
            val profile = identityProvider.user(ref)
            val user = UserAccount(UserId.next(ids), ref, profile.email, profile.name)
            transactions.write {
                users.add(user)
                events.record(event("user.provisioned", null, user.id, EventTarget("user", user.id.toString())))
            }
            user
        }

    private fun tenantFor(
        ref: IdpOrganizationRef,
        provisionedBy: UserId,
    ): Tenant =
        transactions.read { tenants.findByIdpRef(ref) } ?: firstOrConcurrent({ tenants.findByIdpRef(ref) }) {
            val profile = identityProvider.organization(ref)
            val tenant = Tenant(TenantId.next(ids), ref, profile.name, clock.now())
            transactions.write {
                tenants.add(tenant, provisionedBy)
                events.record(
                    event("tenant.provisioned", tenant.id, provisionedBy, EventTarget("tenant", tenant.id.toString())),
                )
            }
            tenant
        }

    private fun ensureMembership(
        tenantId: TenantId,
        userId: UserId,
        role: TenantRole,
    ) {
        if (transactions.read { memberships.find(userId) } != null) return
        firstOrConcurrent({ memberships.find(userId) }) {
            transactions.write {
                memberships.add(Membership(tenantId, userId, role), userId)
                events.record(
                    event(
                        "membership.provisioned",
                        tenantId,
                        userId,
                        EventTarget("user", userId.toString()),
                        "role" to role.code,
                    ),
                )
            }
        }
    }

    /**
     * Runs [create]; if a concurrent request created the same record first,
     * reads that record instead.
     */
    private fun <T : Any> firstOrConcurrent(
        existing: () -> T?,
        create: () -> T,
    ): T =
        try {
            create()
        } catch (e: DuplicateKey) {
            transactions.read(existing) ?: throw e
        }

    private fun event(
        action: String,
        tenantId: TenantId?,
        actorId: UserId,
        target: EventTarget,
        vararg details: Pair<String, String>,
    ) = RecordedEvent(action, tenantId, actorId, target, clock.now(), details.toMap())
}
