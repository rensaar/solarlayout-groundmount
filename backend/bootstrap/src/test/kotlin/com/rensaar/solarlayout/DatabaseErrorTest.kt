package com.rensaar.solarlayout

import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.string.shouldContain
import io.kotest.matchers.string.shouldNotContain
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import
import java.sql.PreparedStatement
import java.sql.SQLException
import javax.sql.DataSource

/**
 * A database error is logged with its whole trace, so it must not hold the
 * row that failed: a plot's name and shape are the customer's (issue 232).
 */
@SpringBootTest
@Import(PostgisTestDatabase::class)
class DatabaseErrorTest {
    @Autowired
    private lateinit var database: DataSource

    @Test
    fun `a row that the database refuses is not in the error, in a batch or alone`() {
        val alone = refused { executeUpdate() }
        val inBatch =
            refused {
                repeat(2) { addBatch() }
                executeBatch()
            }

        for (error in listOf(alone, inBatch)) {
            error shouldContain "site_plot_place_check"
            error shouldNotContain NAME
            error shouldNotContain CORNER
        }
    }

    /** What the log would say of a plot that breaks a rule of its table. */
    private fun refused(send: PreparedStatement.() -> Unit): String =
        database.connection.use { connection ->
            connection.prepareStatement(INSERT).use { plot ->
                plot.setString(1, NAME)
                plot.setString(2, "POLYGON(($CORNER 25, 75.1 25, 75.1 25.1, $CORNER 25))")
                shouldThrow<SQLException> { plot.send() }.stackTraceToString()
            }
        }

    private companion object {
        const val NAME = "Confidential field"
        const val CORNER = "75.0123456"
        const val INSERT =
            "INSERT INTO site_plot (tenant_id, site_id, revision, id, place, name, shape, area_m2, perimeter_m) " +
                "VALUES (gen_random_uuid(), gen_random_uuid(), 1, gen_random_uuid(), 0, ?, " +
                "ST_GeomFromText(?, 4326), 1, 1)"
    }
}
