// JPA on Kotlin classes, for persistence adapters and persistence-support
// only (architecture, "ORM and migrations"): no-argument constructors for
// entities and embeddables, and open entity classes for Hibernate's proxies.
// Domain classes stay final.
plugins {
    id("org.jetbrains.kotlin.plugin.jpa")
}

allOpen {
    annotation("jakarta.persistence.Entity")
    annotation("jakarta.persistence.MappedSuperclass")
    annotation("jakarta.persistence.Embeddable")
}
