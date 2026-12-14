package com.rensaar.solarlayout.tenancy.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.EventTarget
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.tenancy.domain.Invitation

/**
 * Invites a person to the actor's tenant, through Clerk. Off until the
 * product turns invitations on: while [enabled] is false the use case
 * refuses every call as if it did not exist, and no endpoint calls it.
 */
class InviteMember(
    private val enabled: Boolean,
    private val users: UserAccountRepository,
    private val tenants: TenantRepository,
    private val identityProvider: IdentityProviderPort,
    private val ports: CommonPorts,
) : UseCase<Invitation, Unit>(Access.Requires(Permission.MEMBER_INVITE)) {
    private val transactions = ports.transactions

    override fun execute(
        actor: Actor,
        command: Invitation,
    ) {
        if (!enabled) throw NotFound("invitations, which are switched off")
        val (inviter, tenant) =
            transactions.read {
                (users.findById(actor.userId) ?: throw NotFound("user ${actor.userId}")) to
                    (tenants.findById(actor.tenantId) ?: throw NotFound("tenant ${actor.tenantId}"))
            }
        identityProvider.invite(tenant.idpRef, command, inviter.idpRef)
        transactions.write {
            ports.events.record(
                RecordedEvent(
                    action = "member.invited",
                    tenantId = actor.tenantId,
                    actorId = actor.userId,
                    target = EventTarget("tenant", actor.tenantId.toString()),
                    occurredAt = ports.clock.now(),
                    details = mapOf("role" to command.role.code),
                ),
            )
        }
    }
}
