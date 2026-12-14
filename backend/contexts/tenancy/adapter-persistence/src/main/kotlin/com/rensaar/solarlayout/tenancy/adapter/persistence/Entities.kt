package com.rensaar.solarlayout.tenancy.adapter.persistence

import com.rensaar.solarlayout.persistence.Stamp
import jakarta.persistence.Column
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import org.hibernate.annotations.TenantId
import java.util.UUID

/** A tenant. Global: found by its Clerk ID before any tenant is in scope (ADR 028). */
@Entity
@Table(name = "tenant")
class TenantEntity(
    @Id var id: UUID,
    @Column(name = "idp_ref") var idpRef: String,
    var name: String,
    @Embedded var stamp: Stamp,
)

/** A user. Global: 1 user can belong to several tenants (ADR 028). */
@Entity
@Table(name = "user_account")
class UserAccountEntity(
    @Id var id: UUID,
    @Column(name = "idp_ref") var idpRef: String,
    var email: String,
    var name: String?,
    @Embedded var stamp: Stamp,
)

/**
 * A membership, owned by its tenant. Hibernate filters every query by the
 * current tenant and refuses to insert a row for another tenant.
 */
@Entity
@Table(name = "membership")
class MembershipEntity(
    @Id var id: UUID,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
    @Column(name = "user_id") var userId: UUID,
    var role: String,
    @Embedded var stamp: Stamp,
)
