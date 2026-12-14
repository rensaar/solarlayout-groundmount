// What every context's web adapter shares: RFC 9457 Problem Details for every
// error, with the title and detail from the problem catalog (ADR 025), and
// the actor of the current request (ADR 026), and the API's shared mechanics:
// ETags, cursors, 422 field errors and Idempotency-Key replays (ADR 031).
plugins {
    id("solarlayout.adapter")
}

dependencies {
    api(project(":application-support"))
    implementation(libs.spring.boot.starter.webmvc)
    implementation(libs.spring.boot.starter.validation)
    testImplementation(libs.spring.boot.starter.test)
    testImplementation(libs.spring.boot.starter.webmvc.test)
}
