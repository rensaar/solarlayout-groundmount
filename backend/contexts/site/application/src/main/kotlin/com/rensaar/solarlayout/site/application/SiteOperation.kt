package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImportId

/** Whether an operation reads a project's site or changes it, and the permission each needs. */
enum class Effect(
    val permission: Permission,
) {
    READS(Permission.SITE_READ),
    CHANGES(Permission.SITE_MANAGE),
}

/** What a command names: the project itself, or an import or a site of it. */
sealed interface Subject {
    data class OfProject(
        val id: ProjectId,
    ) : Subject

    data class OfImport(
        val id: SiteImportId,
    ) : Subject

    data class OfSite(
        val id: SiteId,
    ) : Subject
}

/** The project is archived, so its site does not change until it is restored (A76). The API answers 409. */
class ProjectReadOnly(
    subject: Subject,
) : RuntimeException("The project of $subject is archived")

/** The 1 place where Site asks Project whether the site can be read, and whether it can change (ADR 046). */
class ProjectGate(
    private val projects: Projects,
    private val stores: SiteStores,
    private val ports: CommonPorts,
) {
    internal fun pass(
        actor: Actor,
        subject: Subject,
        effect: Effect,
    ) {
        val standing = projectOf(subject)?.let { projects.standingOf(actor, it) } ?: ProjectStanding.NOT_FOUND
        if (standing == ProjectStanding.NOT_FOUND) throw NotFound("$subject")
        if (standing == ProjectStanding.READ_ONLY && effect == Effect.CHANGES) throw ProjectReadOnly(subject)
    }

    private fun projectOf(subject: Subject): ProjectId? =
        when (subject) {
            is Subject.OfProject -> subject.id
            is Subject.OfImport -> ports.transactions.read { stores.imports.overview(subject.id) }?.projectId
            is Subject.OfSite -> ports.transactions.read { stores.sites.find(subject.id) }?.projectId
        }
}

/**
 * A use case on a project's site or on its imports. It says what it does
 * ([effect]) and what its command names ([subject]); the [gate] then asks
 * Project before [run], so no operation can skip the question.
 */
abstract class SiteOperation<in C, out R>(
    private val gate: ProjectGate,
    val effect: Effect,
    private val subject: (C) -> Subject,
) : UseCase<C, R>(Access.Requires(effect.permission)) {
    final override fun execute(
        actor: Actor,
        command: C,
    ): R {
        gate.pass(actor, subject(command), effect)
        return run(actor, command)
    }

    protected abstract fun run(
        actor: Actor,
        command: C,
    ): R
}
