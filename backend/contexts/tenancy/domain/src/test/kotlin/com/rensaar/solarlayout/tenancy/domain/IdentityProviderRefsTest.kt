package com.rensaar.solarlayout.tenancy.domain

import io.kotest.assertions.throwables.shouldThrow
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource

class IdentityProviderRefsTest {
    @ParameterizedTest
    @ValueSource(strings = ["org_2abc", "usr_2abc", "user_", "", "2abc"])
    fun `a Clerk user ID must carry Clerk's user prefix and a value`(text: String) {
        shouldThrow<IllegalArgumentException> { IdpUserRef(text) }
    }

    @ParameterizedTest
    @ValueSource(strings = ["user_2abc", "ten_2abc", "org_", ""])
    fun `a Clerk organisation ID must carry Clerk's organisation prefix and a value`(text: String) {
        shouldThrow<IllegalArgumentException> { IdpOrganizationRef(text) }
    }

    @ParameterizedTest
    @ValueSource(strings = ["asha", "asha@", "@example.com", "asha@example", "as ha@example.com", "a@b@c.com"])
    fun `an email address needs 1 at sign, a local part and a dotted domain`(text: String) {
        shouldThrow<IllegalArgumentException> { EmailAddress(text) }
    }

    @Test
    fun `well-formed values are accepted`() {
        IdpUserRef("user_2abc")
        IdpOrganizationRef("org_2abc")
        EmailAddress("asha.rao@example.co.in")
    }
}
