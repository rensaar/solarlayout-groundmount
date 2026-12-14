package com.rensaar.solarlayout.sharedkernel

import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.shouldBe
import io.kotest.property.Arb
import io.kotest.property.arbitrary.bind
import io.kotest.property.arbitrary.long
import io.kotest.property.checkAll
import kotlinx.coroutines.runBlocking
import org.junit.jupiter.api.Test
import java.util.UUID

class TypeIdTest {
    // Every 128-bit value, not only well-formed v4 or v7 UUIDs.
    private val anyUuid = Arb.bind(Arb.long(), Arb.long()) { high, low -> UUID(high, low) }

    @Test
    fun `decodes and encodes every valid example of the specification`() {
        for (example in vectors("valid.tsv")) {
            val (text, prefix, uuid) = example.drop(1)
            TypeId.parse(text) shouldBe (prefix to UUID.fromString(uuid))
            if (prefix.isNotEmpty()) TypeId.encode(prefix, UUID.fromString(uuid)) shouldBe text
        }
    }

    @Test
    fun `rejects every invalid example of the specification`() {
        for ((_, text) in vectors("invalid.tsv")) {
            shouldThrow<InvalidTypeIdException> { TypeId.parse(text) }
        }
    }

    @Test
    fun `decoding an encoded ID gives back the UUID`() {
        runBlocking {
            checkAll(anyUuid) { uuid ->
                TypeId.decode("prj", TypeId.encode("prj", uuid)) shouldBe uuid
            }
        }
    }

    @Test
    fun `IDs sort as text in the order of their UUIDs`() {
        runBlocking {
            // UUIDs compare as unsigned 128-bit numbers here; UUID.compareTo is signed.
            checkAll(anyUuid, anyUuid) { a, b ->
                val order =
                    compareValuesBy(a, b, { it.mostSignificantBits.toULong() }, { it.leastSignificantBits.toULong() })
                val textOrder = TypeId.encode("prj", a).compareTo(TypeId.encode("prj", b))

                Integer.signum(textOrder) shouldBe Integer.signum(order)
            }
        }
    }

    @Test
    fun `an ID of another type is rejected`() {
        val user = UserId(UUID.randomUUID()).toString()

        shouldThrow<InvalidTypeIdException> { TenantId.parse(user) }.reason shouldBe
            InvalidTypeIdException.Reason.WRONG_PREFIX
    }

    private fun vectors(file: String): List<List<String>> =
        checkNotNull(javaClass.getResource("/typeid-spec/$file"))
            .readText()
            .lines()
            .filter { it.isNotEmpty() && !it.startsWith("#") }
            .map { it.split('\t') }
}
