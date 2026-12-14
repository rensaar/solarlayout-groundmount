// What every context's persistence adapter shares: the current tenant that
// Hibernate's @TenantId filter reads, and the Spring implementations of the
// Transactions and TenantScope ports (ADR 026, ADR 028), and the columns
// that say who created and last changed each row.
plugins {
    id("solarlayout.adapter")
    id("solarlayout.jpa")
}

dependencies {
    api(project(":application-support"))
    implementation(libs.spring.boot.starter.data.jpa)
    testImplementation(libs.spring.boot.starter.test)
}
