// Tenants, users and memberships: the local read-only copy of Clerk's
// identity data (ADR 009, ADR 028).
plugins {
    id("solarlayout.adapter-persistence")
}

dependencies {
    implementation(project(":tenancy-application"))
}
