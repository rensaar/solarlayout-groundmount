// The equipment catalog context's tables, tenant-owned (ADR 030).
plugins {
    id("solarlayout.adapter-persistence")
}

dependencies {
    implementation(project(":equipment-catalog-application"))
}
