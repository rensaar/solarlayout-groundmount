package com.rensaar.solarlayout.tenancy.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.Transactions
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.tenancy.domain.Tenant
import com.rensaar.solarlayout.tenancy.domain.UserAccount

/** The signed-in caller, as `GET /v1/me` shows them. */
data class Me(
    val user: UserAccount,
    val tenant: Tenant,
    val role: TenantRole,
    val permissions: List<Permission>,
    val staff: Boolean,
)

/** The caller's user and tenant, with the role and permissions their token gives. */
class GetMe(
    private val users: UserAccountRepository,
    private val tenants: TenantRepository,
    private val transactions: Transactions,
) : UseCase<Unit, Me>(Access.AnyMember) {
    override fun execute(
        actor: Actor,
        command: Unit,
    ): Me =
        transactions.read {
            Me(
                user = users.findById(actor.userId) ?: throw NotFound("user ${actor.userId}"),
                tenant = tenants.findById(actor.tenantId) ?: throw NotFound("tenant ${actor.tenantId}"),
                role = actor.role,
                permissions = actor.permissions.sortedBy { it.code },
                staff = actor.staff,
            )
        }
}

/** Any tenant, for platform staff (ADR 013). */
class GetTenantForStaff(
    private val tenants: TenantRepository,
    private val transactions: Transactions,
) : UseCase<TenantId, Tenant>(Access.Staff) {
    override fun execute(
        actor: Actor,
        command: TenantId,
    ): Tenant = transactions.read { tenants.findById(command) } ?: throw NotFound("tenant $command")
}
