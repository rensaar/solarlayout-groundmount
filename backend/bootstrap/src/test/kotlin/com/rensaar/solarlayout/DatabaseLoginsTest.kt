package com.rensaar.solarlayout

import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldContain
import org.junit.jupiter.api.AfterAll
import org.junit.jupiter.api.BeforeAll
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestInstance
import org.testcontainers.postgresql.PostgreSQLContainer
import java.sql.DriverManager
import java.sql.SQLException

private const val ADMINISTRATOR = "administrator"
private const val MIGRATE = "groundmount_test_migrate"
private const val API = "groundmount_test_api"
private const val DATABASE = "groundmount_test"
private const val PASSWORD = "test"

/**
 * The logins of a deployed database, set up as `infra/aws/` does it: an
 * administrator who is not a superuser, a login that migrates and may not
 * create extensions, and the API's login, which may not change the schema.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class DatabaseLoginsTest {
    private val postgres = PostgreSQLContainer(PostgisTestDatabase.IMAGE)

    @BeforeAll
    fun setUp() {
        postgres.start()
        // What the server has before the setup: an administrator like that of RDS.
        run(
            postgres.username,
            postgres.databaseName,
            "CREATE ROLE $ADMINISTRATOR LOGIN CREATEDB CREATEROLE PASSWORD '$PASSWORD'",
        )
        run(
            ADMINISTRATOR,
            postgres.databaseName,
            "CREATE ROLE $MIGRATE LOGIN CONNECTION LIMIT 3 PASSWORD '$PASSWORD'",
            "CREATE ROLE $API LOGIN PASSWORD '$PASSWORD'",
            "CREATE DATABASE $DATABASE",
            "REVOKE ALL ON DATABASE $DATABASE FROM PUBLIC",
            "GRANT CONNECT ON DATABASE $DATABASE TO $MIGRATE, $API",
        )
    }

    @AfterAll
    fun stop() = postgres.stop()

    @Test
    fun `the migration login migrates, and the API's login only reads and writes rows`() {
        run(
            ADMINISTRATOR,
            DATABASE,
            "GRANT USAGE, CREATE ON SCHEMA public TO $MIGRATE",
            "GRANT USAGE ON SCHEMA public TO $API",
        )
        run(
            MIGRATE,
            DATABASE,
            "ALTER DEFAULT PRIVILEGES IN SCHEMA public " +
                "GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO $API",
            "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO $API",
        )

        // Without the extension, V1 needs a right that the login does not have.
        generateSequence<Throwable>(shouldThrow<Exception> { migrate() }) { it.cause }
            .last()
            .message
            .orEmpty() shouldContain "permission denied to create extension"

        // On RDS the administrator may create it, through rds_superuser.
        run(postgres.username, DATABASE, "CREATE EXTENSION postgis")

        migrate()
        migrate() // The next deployment, with nothing new to migrate.

        run(API, DATABASE, "UPDATE project SET name = name", "DELETE FROM project")
        listOf(
            "CREATE TABLE extra (id int)",
            "ALTER TABLE project ADD COLUMN extra int",
            "DROP TABLE project",
        ).forEach {
            shouldThrow<SQLException> { run(API, DATABASE, it) }.sqlState shouldBe INSUFFICIENT_PRIVILEGE
        }
    }

    private fun migrate() =
        migrateDatabase(
            "--POSTGRES_HOST=${postgres.host}",
            "--POSTGRES_PORT=${postgres.firstMappedPort}",
            "--DATABASE_NAME=$DATABASE",
            "--POSTGRES_USER=$MIGRATE",
            "--POSTGRES_PASSWORD=$PASSWORD",
        )

    private fun run(
        login: String,
        database: String,
        vararg statements: String,
    ) {
        val url = "jdbc:postgresql://${postgres.host}:${postgres.firstMappedPort}/$database"
        val password = if (login == postgres.username) postgres.password else PASSWORD
        DriverManager.getConnection(url, login, password).use { connection ->
            connection.createStatement().use { statement -> statements.forEach(statement::execute) }
        }
    }

    private companion object {
        const val INSUFFICIENT_PRIVILEGE = "42501"
    }
}
