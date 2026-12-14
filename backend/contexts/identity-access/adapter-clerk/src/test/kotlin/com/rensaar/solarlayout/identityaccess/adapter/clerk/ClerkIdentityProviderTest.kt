package com.rensaar.solarlayout.identityaccess.adapter.clerk

import com.github.tomakehurst.wiremock.WireMockServer
import com.github.tomakehurst.wiremock.client.WireMock.aResponse
import com.github.tomakehurst.wiremock.client.WireMock.equalTo
import com.github.tomakehurst.wiremock.client.WireMock.equalToJson
import com.github.tomakehurst.wiremock.client.WireMock.get
import com.github.tomakehurst.wiremock.client.WireMock.post
import com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor
import com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo
import com.github.tomakehurst.wiremock.core.WireMockConfiguration.wireMockConfig
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Invitation
import io.kotest.assertions.throwables.shouldThrowAny
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Test

/**
 * The adapter against recorded Clerk Backend API responses served by
 * WireMock: the right request goes out, and Clerk's shapes turn into the
 * tenancy context's types.
 */
class ClerkIdentityProviderTest {
    private val clerkApi = WireMockServer(wireMockConfig().dynamicPort()).apply { start() }
    private val provider =
        ClerkIdentityProvider(
            ClerkBackendApiConfiguration().clerk(ClerkBackendApiProperties(SECRET, clerkApi.baseUrl() + "/v1")),
        )

    @AfterEach
    fun stop() = clerkApi.stop()

    @Test
    fun `a user's profile is their primary email address and their full name`() {
        clerkApi.stubFor(
            get(urlEqualTo("/v1/users/user_2asha")).willReturn(json(fixture("user.json"))),
        )

        val user = provider.user(IdpUserRef("user_2asha"))

        user.email shouldBe EmailAddress("asha@example.com")
        user.name shouldBe "Asha Rao"
    }

    @Test
    fun `a user with no name in Clerk has no name`() {
        val nameless =
            fixture("user.json")
                .replace("\"Asha\"", "null")
                .replace("\"Rao\"", "null")
        clerkApi.stubFor(get(urlEqualTo("/v1/users/user_2asha")).willReturn(json(nameless)))

        provider.user(IdpUserRef("user_2asha")).name.shouldBeNull()
    }

    @Test
    fun `an organisation's profile is its name, and the request carries the secret key`() {
        clerkApi.stubFor(
            get(urlEqualTo("/v1/organizations/org_2rao"))
                .withHeader("Authorization", equalTo("Bearer $SECRET"))
                .willReturn(json(fixture("organization.json"))),
        )

        provider.organization(IdpOrganizationRef("org_2rao")).name shouldBe "Rao Solar"
    }

    @Test
    fun `an invitation asks Clerk for the organisation role of the platform role`() {
        clerkApi.stubFor(
            post(urlEqualTo("/v1/organizations/org_2rao/invitations"))
                .willReturn(json(fixture("organization-invitation.json"))),
        )

        provider.invite(
            IdpOrganizationRef("org_2rao"),
            Invitation(EmailAddress("vikram@example.com"), TenantRole.MEMBER),
            IdpUserRef("user_2asha"),
        )

        clerkApi.verify(
            postRequestedFor(urlEqualTo("/v1/organizations/org_2rao/invitations")).withRequestBody(
                equalToJson(
                    """{"email_address":"vikram@example.com","role":"org:member","inviter_user_id":"user_2asha"}""",
                    true,
                    true,
                ),
            ),
        )
    }

    @Test
    fun `an error from Clerk fails the call instead of inventing a profile`() {
        clerkApi.stubFor(
            get(urlEqualTo("/v1/users/user_2gone")).willReturn(
                json(NOT_FOUND_BODY).withStatus(NOT_FOUND),
            ),
        )

        shouldThrowAny { provider.user(IdpUserRef("user_2gone")) }
    }

    private fun json(body: String) =
        aResponse().withStatus(OK).withHeader("Content-Type", "application/json").withBody(body)

    private fun fixture(name: String) = checkNotNull(javaClass.getResource("/clerk/$name")).readText()

    private companion object {
        // Not a real key: WireMock checks only that the adapter sends it.
        const val SECRET = "sk_test_wiremock"
        const val OK = 200
        const val NOT_FOUND = 404
        const val NOT_FOUND_BODY =
            """{"errors":[{"message":"not found","long_message":"Not found","code":"resource_not_found"}]}"""
    }
}
