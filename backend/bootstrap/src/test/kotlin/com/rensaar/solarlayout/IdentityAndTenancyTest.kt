package com.rensaar.solarlayout

import com.jayway.jsonpath.JsonPath
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.matchers.shouldBe
import io.kotest.matchers.shouldNotBe
import io.kotest.matchers.string.shouldStartWith
import org.hamcrest.Matchers.hasItem
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get

/**
 * Identity and tenancy through every layer, on the real database: a verified
 * session token becomes a provisioned user and tenant, `GET /v1/me` shows
 * each caller only their own tenant, and the admin API is kept to staff.
 * Only Clerk is replaced, by [Caller] and [FakeClerk].
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgisTestDatabase::class, FakeClerk::class)
class IdentityAndTenancyTest {
    @Autowired private lateinit var mvc: MockMvc

    @Test
    fun `a request without a session token is refused`() {
        mvc.get("/v1/me").andExpect {
            status { isUnauthorized() }
            jsonPath("$.type") { value("urn:solarlayout:problem:authentication-required") }
        }
    }

    @Test
    fun `a new sign-up's first request provisions their user and tenant, and later requests find them`() {
        val caller = Caller.new("admin")

        val first = me(caller)
        val again = me(caller)

        first.userId shouldStartWith "usr_"
        first.tenantId shouldStartWith "ten_"
        again shouldBe first
        mvc.get("/v1/me") { with(caller.token()) }.andExpect {
            jsonPath("$.tenant.name") { value(caller.organizationName) }
            jsonPath("$.role") { value("admin") }
            jsonPath("$.permissions") { value(hasItem("member:invite")) }
        }
    }

    @Test
    fun `callers in 2 organisations each see only their own tenant`() {
        val asha = Caller.new("admin")
        val vikram = Caller.new("member")

        val ashas = me(asha)
        val vikrams = me(vikram)

        ashas.tenantId shouldNotBe vikrams.tenantId
        ashas.userId shouldNotBe vikrams.userId
    }

    @Test
    fun `a member of the same organisation joins the existing tenant`() {
        val admin = Caller.new("admin")
        val member = admin.colleague("member")

        me(member).tenantId shouldBe me(admin).tenantId
    }

    @Test
    fun `the admin API is kept to staff, whatever their tenant role`() {
        val tenantId = me(Caller.new("admin")).tenantId
        val tenantAdmin = Caller.new("admin")
        val staff = Caller.new("member", staff = true)

        mvc.get("/v1/admin/tenants/$tenantId") { with(tenantAdmin.token()) }.andExpect {
            status { isForbidden() }
            jsonPath("$.type") { value("urn:solarlayout:problem:access-denied") }
        }
        mvc.get("/v1/admin/tenants/$tenantId") { with(staff.token()) }.andExpect {
            status { isOk() }
            jsonPath("$.id") { value(tenantId) }
        }
    }

    private data class Ids(
        val userId: String,
        val tenantId: String,
    )

    private fun me(caller: Caller): Ids {
        val body =
            mvc
                .get("/v1/me") { with(caller.token()) }
                .andExpect { status { isOk() } }
                .andReturn()
                .response.contentAsString
        return Ids(JsonPath.read(body, "$.user.id"), JsonPath.read(body, "$.tenant.id"))
    }
}
