// The site context's use cases and the ports they need.
plugins {
    id("solarlayout.application")
}

dependencies {
    api(project(":site-domain"))
    api(project(":application-support"))
    testFixturesApi(testFixtures(project(":application-support")))
}
