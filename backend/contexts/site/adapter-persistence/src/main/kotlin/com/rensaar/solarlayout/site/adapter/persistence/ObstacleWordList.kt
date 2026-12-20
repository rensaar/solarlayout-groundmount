package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.site.application.WordList
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.ObstacleWord
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import org.hibernate.annotations.Immutable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository

/** A word of the published list. Global: the same for every tenant, and changed only by a migration. */
@Entity
@Immutable
@Table(name = "obstacle_word")
class ObstacleWordEntity(
    @Id var word: String,
    @Enumerated(EnumType.STRING) @Column(name = "obstacle_kind") var kind: ObstacleKind,
)

interface ObstacleWordRows : JpaRepository<ObstacleWordEntity, String>

/** The word list in Postgres. */
@Repository
class JpaWordList(
    private val rows: ObstacleWordRows,
) : WordList {
    override fun all(): List<ObstacleWord> = rows.findAll().map { ObstacleWord(it.word, it.kind) }
}
