// What every context's persistence adapter shares: the current tenant that
// Hibernate's @TenantId filter reads, and the Spring implementations of the
// Transactions and TenantScope ports (ADR 026, ADR 028), the columns that
// say who created and last changed each row, and the Idempotency-Key
// records with their table (ADR 031).
plugins {
    id("solarlayout.adapter")
    id("solarlayout.jpa")
}

dependencies {
    api(project(":application-support"))
    implementation(libs.spring.boot.starter.data.jpa)
    testImplementation(libs.spring.boot.starter.test)
    testImplementation(project(":test-support"))
    testImplementation(libs.spring.boot.starter.data.jpa.test)
    testImplementation(libs.spring.boot.starter.flyway)
    testRuntimeOnly(libs.flyway.postgresql)
    testRuntimeOnly(libs.postgresql)
}
