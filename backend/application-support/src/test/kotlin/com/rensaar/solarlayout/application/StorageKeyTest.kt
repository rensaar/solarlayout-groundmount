package com.rensaar.solarlayout.application

import com.rensaar.solarlayout.sharedkernel.TenantId
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import java.util.UUID

class StorageKeyTest {
    private val tenant = StoragePrefix.Tenant(TenantId(UUID.randomUUID()))
    private val other = StoragePrefix.Tenant(TenantId(UUID.randomUUID()))

    @Test
    fun `a new file's key sits under its owner's prefix, whatever its name`() {
        val key = StorageKey.under(tenant, "equipment", "u1", "../../tenants/x/Module 1 (v2).PAN")

        key.isUnder(tenant) shouldBe true
        key.isUnder(other) shouldBe false
        key.isUnder(StoragePrefix.Global) shouldBe false
        key.value shouldBe "${tenant.value}equipment/u1/tenants_x_Module_1_v2_.PAN"
    }

    @Test
    fun `a key that climbs out of its folder is refused, so a prefix check holds`() {
        listOf("${tenant.value}../${other.value}f.PAN", "${tenant.value}./f", "/abs", "a//b", "a/b/").forEach {
            shouldThrow<IllegalArgumentException> { StorageKey(it) }
        }
    }
}
