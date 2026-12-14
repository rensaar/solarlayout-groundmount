package com.rensaar.solarlayout.tenancy.adapter.web

import com.rensaar.solarlayout.application.invoke
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.tenancy.adapter.web.api.AdminApi
import com.rensaar.solarlayout.tenancy.adapter.web.api.AdminTenant
import com.rensaar.solarlayout.tenancy.adapter.web.api.MeApi
import com.rensaar.solarlayout.tenancy.adapter.web.api.MeTenant
import com.rensaar.solarlayout.tenancy.adapter.web.api.MeUser
import com.rensaar.solarlayout.tenancy.adapter.web.api.Role
import com.rensaar.solarlayout.tenancy.application.GetMe
import com.rensaar.solarlayout.tenancy.application.GetTenantForStaff
import com.rensaar.solarlayout.web.CurrentActor
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import java.time.ZoneOffset
import com.rensaar.solarlayout.tenancy.adapter.web.api.Me as MeResponse

/** `GET /v1/me`: the signed-in caller, their tenant, role and permissions. */
@RestController
class MeController(
    private val getMe: GetMe,
) : MeApi {
    override fun getMe(): ResponseEntity<MeResponse> {
        val me = getMe(CurrentActor.get())
        return ResponseEntity.ok(
            MeResponse(
                user = MeUser(id = me.user.id.toString(), email = me.user.email.value, name = me.user.name),
                tenant = MeTenant(id = me.tenant.id.toString(), name = me.tenant.name),
                role = Role.forValue(me.role.code),
                permissions = me.permissions.map { it.code },
                staff = me.staff,
            ),
        )
    }
}

/** The staff-only view of 1 tenant, under `/v1/admin` (ADR 013). */
@RestController
class AdminTenantController(
    private val getTenantForStaff: GetTenantForStaff,
) : AdminApi {
    override fun getTenantForStaff(tenantId: String): ResponseEntity<AdminTenant> {
        val tenant = getTenantForStaff(CurrentActor.get(), TenantId.parse(tenantId))
        return ResponseEntity.ok(
            AdminTenant(
                id = tenant.id.toString(),
                name = tenant.name,
                createdAt = tenant.createdAt.atOffset(ZoneOffset.UTC),
            ),
        )
    }
}
