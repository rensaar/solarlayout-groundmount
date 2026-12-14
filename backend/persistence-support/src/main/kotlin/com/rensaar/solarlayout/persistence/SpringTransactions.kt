package com.rensaar.solarlayout.persistence

import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.Transactions
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.orm.ObjectOptimisticLockingFailureException
import org.springframework.stereotype.Component
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionSynchronizationManager
import org.springframework.transaction.support.TransactionTemplate
import java.sql.SQLException

/**
 * The Transactions port on Spring's transaction manager. A write inside a
 * read fails at once: a read-only transaction would otherwise drop it
 * without an error. A unique key violation becomes [DuplicateKey], and a
 * version column that changed under the write becomes [StaleVersion].
 */
@Component
class SpringTransactions(
    transactionManager: PlatformTransactionManager,
) : Transactions {
    private val writing = TransactionTemplate(transactionManager)
    private val reading = TransactionTemplate(transactionManager).apply { isReadOnly = true }

    override fun <T> write(block: () -> T): T {
        check(!TransactionSynchronizationManager.isCurrentTransactionReadOnly()) { "A write inside a read" }
        return try {
            writing.execute { block() }
        } catch (e: DataIntegrityViolationException) {
            throw if (e.isUniqueViolation()) DuplicateKey(e) else e
        } catch (e: ObjectOptimisticLockingFailureException) {
            throw StaleVersion("${e.persistentClassName} ${e.identifier}", e)
        }
    }

    override fun <T> read(block: () -> T): T = reading.execute { block() }

    private fun Throwable.isUniqueViolation(): Boolean =
        generateSequence(this) { it.cause }
            .filterIsInstance<SQLException>()
            .any { it.sqlState == UNIQUE_VIOLATION }

    private companion object {
        // PostgreSQL's SQLSTATE for a unique constraint violation.
        const val UNIQUE_VIOLATION = "23505"
    }
}
