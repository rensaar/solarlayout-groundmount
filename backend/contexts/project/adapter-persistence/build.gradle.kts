// Projects in Postgres: 1 tenant-owned table with a version column (ADR 030, ADR 031).
plugins {
    id("solarlayout.adapter-persistence")
}

dependencies {
    implementation(project(":project-application"))
}
