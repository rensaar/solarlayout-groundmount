package com.rensaar.solarlayout.tenancy.adapter.web

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.Transactions
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UuidV7Generator
import com.rensaar.solarlayout.tenancy.application.GetMe
import com.rensaar.solarlayout.tenancy.application.GetTenantForStaff
import com.rensaar.solarlayout.tenancy.application.TenantRepository
import com.rensaar.solarlayout.tenancy.application.UserAccountRepository
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Tenant
import com.rensaar.solarlayout.tenancy.domain.UserAccount
import com.rensaar.solarlayout.testing.ApiContract
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.GenericProblems
import com.rensaar.solarlayout.web.ProblemDetailsAdvice
import com.rensaar.solarlayout.web.ProblemFactory
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.request.RequestPostProcessor
import java.time.Instant

/**
 * The tenancy endpoints with the real use cases over in-memory rows: each
 * answer matches the contract, and each use case's access rule turns into
 * the contract's problem. Verifying the token is identity-access's part.
 */
@WebMvcTest(MeController::class, AdminTenantController::class)
@Import(ProblemDetailsAdvice::class, ProblemFactory::class, GenericProblems::class)
class TenancyControllersTest {
    @Autowired private lateinit var mvc: MockMvc

    private val contract = ApiContract("tenancy")

    @Test
    fun `a member sees their user, tenant, role and permissions`() {
        mvc.get("/v1/me") { with(signedIn(member)) }.andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.user.id") { value(USER.toString()) }
            jsonPath("$.user.email") { value("asha@example.com") }
            jsonPath("$.tenant.id") { value(TENANT.toString()) }
            jsonPath("$.tenant.name") { value("Rao Solar") }
            jsonPath("$.role") { value("member") }
            jsonPath("$.staff") { value(false) }
        }
    }

    @Test
    fun `an admin's permissions are listed by name`() {
        mvc.get("/v1/me") { with(signedIn(admin)) }.andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.permissions[0]") { value(Permission.MEMBER_INVITE.code) }
        }
    }

    @Test
    fun `staff read any tenant by its ID`() {
        mvc.get("/v1/admin/tenants/$TENANT") { with(signedIn(staff)) }.andExpect {
            status { isOk() }
            match(contract.matches())
            jsonPath("$.name") { value("Rao Solar") }
            jsonPath("$.createdAt") { value("2026-12-14T09:30:00Z") }
        }
    }

    @Test
    fun `a tenant that does not exist is a problem, not an empty body`() {
        mvc.get("/v1/admin/tenants/${TenantId.next(ids)}") { with(signedIn(staff)) }.andExpect {
            status { isNotFound() }
            match(contract.matches())
        }
    }

    @Test
    fun `the staff use case refuses an actor who is not staff, even past the URL rule`() {
        mvc.get("/v1/admin/tenants/$TENANT") { with(signedIn(admin)) }.andExpect {
            status { isForbidden() }
            match(contract.matches())
            jsonPath("$.type") { value("urn:solarlayout:problem:access-denied") }
        }
    }

    private fun signedIn(actor: Actor) =
        RequestPostProcessor { it.also { request -> CurrentActor.bind(request, actor) } }

    @SpringBootApplication
    class TestApplication {
        private val transactions =
            object : Transactions {
                override fun <T> write(block: () -> T) = block()

                override fun <T> read(block: () -> T) = block()
            }

        @Bean
        fun getMe() = GetMe(Users, Tenants, transactions)

        @Bean
        fun getTenantForStaff() = GetTenantForStaff(Tenants, transactions)
    }

    private object Users : UserAccountRepository {
        private val asha = UserAccount(USER, IdpUserRef("user_2asha"), EmailAddress("asha@example.com"), "Asha Rao")

        override fun findById(id: UserId) = asha.takeIf { it.id == id }

        override fun findByIdpRef(ref: IdpUserRef) = asha.takeIf { it.idpRef == ref }

        override fun add(user: UserAccount) = error("Read-only in this test")
    }

    private object Tenants : TenantRepository {
        private val raoSolar = Tenant(TENANT, IdpOrganizationRef("org_2rao"), "Rao Solar", CREATED)

        override fun findById(id: TenantId) = raoSolar.takeIf { it.id == id }

        override fun findByIdpRef(ref: IdpOrganizationRef) = raoSolar.takeIf { it.idpRef == ref }

        override fun add(
            tenant: Tenant,
            createdBy: UserId,
        ) = error("Read-only in this test")
    }

    private companion object {
        val ids = UuidV7Generator()
        val TENANT = TenantId.next(ids)
        val USER = UserId.next(ids)
        val CREATED: Instant = Instant.parse("2026-12-14T09:30:00Z")

        val member = Actor(TENANT, USER, TenantRole.MEMBER, emptySet(), staff = false)
        val admin = Actor(TENANT, USER, TenantRole.ADMIN, setOf(Permission.MEMBER_INVITE), staff = false)
        val staff = Actor(TENANT, USER, TenantRole.MEMBER, emptySet(), staff = true)
    }
}
