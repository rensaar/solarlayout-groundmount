// The audit log and the transactional outbox, written in the transaction of
// each change through the EventLog port (ADR 028). No relay yet.
plugins {
    id("solarlayout.adapter-persistence")
}

dependencies {
    implementation(libs.spring.boot.starter.jackson)
}
