package com.rensaar.solarlayout.tenancy.adapter.persistence

import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.tenancy.application.MembershipRepository
import com.rensaar.solarlayout.tenancy.application.TenantRepository
import com.rensaar.solarlayout.tenancy.application.UserAccountRepository
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Membership
import com.rensaar.solarlayout.tenancy.domain.Tenant
import com.rensaar.solarlayout.tenancy.domain.UserAccount
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.util.UUID

interface TenantRows : JpaRepository<TenantEntity, UUID> {
    fun findByIdpRef(idpRef: String): TenantEntity?
}

interface UserAccountRows : JpaRepository<UserAccountEntity, UUID> {
    fun findByIdpRef(idpRef: String): UserAccountEntity?
}

interface MembershipRows : JpaRepository<MembershipEntity, UUID> {
    fun findByUserId(userId: UUID): MembershipEntity?
}

@Repository
class JpaTenantRepository(
    private val rows: TenantRows,
) : TenantRepository {
    override fun findById(id: TenantId) = rows.findById(id.uuid).orElse(null)?.toDomain()

    override fun findByIdpRef(ref: IdpOrganizationRef) = rows.findByIdpRef(ref.value)?.toDomain()

    override fun add(
        tenant: Tenant,
        createdBy: UserId,
    ) {
        rows.save(
            TenantEntity(
                id = tenant.id.uuid,
                idpRef = tenant.idpRef.value,
                name = tenant.name,
                stamp = Stamp.created(tenant.createdAt, createdBy),
            ),
        )
    }

    private fun TenantEntity.toDomain() = Tenant(TenantId(id), IdpOrganizationRef(idpRef), name, stamp.createdAt)
}

@Repository
class JpaUserAccountRepository(
    private val rows: UserAccountRows,
    private val clock: UtcClock,
) : UserAccountRepository {
    override fun findById(id: UserId) = rows.findById(id.uuid).orElse(null)?.toDomain()

    override fun findByIdpRef(ref: IdpUserRef) = rows.findByIdpRef(ref.value)?.toDomain()

    // A user's first record is created by that user.
    override fun add(user: UserAccount) {
        rows.save(
            UserAccountEntity(
                id = user.id.uuid,
                idpRef = user.idpRef.value,
                email = user.email.value,
                name = user.name,
                stamp = Stamp.created(clock.now(), user.id),
            ),
        )
    }

    private fun UserAccountEntity.toDomain() = UserAccount(UserId(id), IdpUserRef(idpRef), EmailAddress(email), name)
}

@Repository
class JpaMembershipRepository(
    private val rows: MembershipRows,
    private val ids: IdGenerator,
    private val clock: UtcClock,
) : MembershipRepository {
    override fun find(userId: UserId) = rows.findByUserId(userId.uuid)?.toDomain()

    override fun add(
        membership: Membership,
        createdBy: UserId,
    ) {
        rows.save(
            MembershipEntity(
                id = ids.next(),
                tenantId = membership.tenantId.uuid,
                userId = membership.userId.uuid,
                role = membership.role.code,
                stamp = Stamp.created(clock.now(), createdBy),
            ),
        )
    }

    private fun MembershipEntity.toDomain() =
        Membership(TenantId(tenantId), UserId(userId), checkNotNull(TenantRole.ofCode(role)) { "Unknown role $role" })
}
