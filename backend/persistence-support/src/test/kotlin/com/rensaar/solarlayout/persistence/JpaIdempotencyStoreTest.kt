package com.rensaar.solarlayout.persistence

import com.rensaar.solarlayout.application.IdempotencyClaim
import com.rensaar.solarlayout.application.IdempotencyStore
import com.rensaar.solarlayout.application.StoredResponse
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.testing.AdapterDatabase
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.assertions.throwables.shouldThrowAny
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase
import org.springframework.context.annotation.Import
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

/** Idempotency-Key records on real Postgres: replay, reuse, expiry, and isolation by user and tenant (ADR 031). */
@DataJpaTest(properties = ["spring.flyway.schemas=persistence", "spring.datasource.hikari.schema=persistence"])
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import(
    PostgisTestDatabase::class,
    AdapterDatabase::class,
    CurrentTenant::class,
    TenantFilterConfiguration::class,
    SpringTransactions::class,
    JpaIdempotencyStore::class,
)
class JpaIdempotencyStoreTest {
    @Autowired private lateinit var store: JpaIdempotencyStore

    @Autowired private lateinit var scope: CurrentTenant

    @Autowired private lateinit var transactions: SpringTransactions

    private val user = UserId(UUID.randomUUID())
    private val tenant = TenantId(UUID.randomUUID())
    private val created = StoredResponse(201, "application/json", "/v1/projects/prj_1", "\"0\"", """{"id":"prj_1"}""")

    @Test
    fun `a new key is claimed, is in use until complete, and then replays its response`() {
        val key = newKey()

        claim(key, "a") shouldBe IdempotencyClaim.Claimed
        claim(key, "a") shouldBe IdempotencyClaim.InUse
        complete(key)
        claim(key, "a") shouldBe IdempotencyClaim.Replay(created)
    }

    @Test
    fun `a key sent again with another request is reused, whether or not the first finished`() {
        val key = newKey()
        claim(key, "a")

        claim(key, "b") shouldBe IdempotencyClaim.Reused
        complete(key)
        claim(key, "b") shouldBe IdempotencyClaim.Reused
    }

    @Test
    fun `an expired key is claimed again, and a released one at once`() {
        val (expiring, released) = newKey() to newKey()
        claim(expiring, "a")
        complete(expiring)
        claim(released, "a")
        scope.runAs(tenant) { transactions.write { store.release(released, user) } }

        claim(expiring, "b", at = NOW.plus(IdempotencyStore.TTL)) shouldBe IdempotencyClaim.Claimed
        claim(released, "b") shouldBe IdempotencyClaim.Claimed
    }

    @Test
    fun `2 users may use the same key, and neither sees the other's response`() {
        val key = newKey()
        claim(key, "a")
        complete(key)

        claim(key, "a", by = UserId(UUID.randomUUID())) shouldBe IdempotencyClaim.Claimed
    }

    @Test
    fun `2 tenants may use the same key, and no tenant claims nothing`() {
        val key = newKey()
        claim(key, "a")

        claim(key, "b", tenant = TenantId(UUID.randomUUID())) shouldBe IdempotencyClaim.Claimed
        shouldThrowAny { transactions.write { store.claim(newKey(), "a", user, NOW) } }
    }

    private fun claim(
        key: String,
        fingerprint: String,
        at: Instant = NOW,
        tenant: TenantId = this.tenant,
        by: UserId = user,
    ) = scope.runAs(tenant) { transactions.write { store.claim(key, fingerprint, by, at) } }

    private fun complete(key: String) =
        scope.runAs(tenant) { transactions.write { store.complete(key, user, created) } }

    private fun newKey() = UUID.randomUUID().toString()

    private companion object {
        val NOW: Instant = Instant.parse("2026-12-14T09:30:00Z")
    }

    @SpringBootApplication
    class TestApplication
}
