# syntax=docker/dockerfile:1
# The backend: 1 image, started as the API, or with the argument "migrate" to
# migrate the database and exit (DEVELOPMENT.md, "Container image").
# `make image` builds the jar first, then this.

# The jar in layers: the libraries change less often than our code. This stage
# runs on the machine that builds, so an x86 runner needs no emulation.
FROM --platform=$BUILDPLATFORM eclipse-temurin:25-jre-noble@sha256:e1f573688f5faf6da5726c0edc3a52bfd8b160f512532ba3aa5a37a79d5c9ffb AS layers
WORKDIR /build
COPY build/libs/solarlayout.jar .
RUN java -Djarmode=tools -jar solarlayout.jar extract --layers --destination layers

# A Java runtime with no shell and no package manager. It only copies files.
FROM gcr.io/distroless/java25-debian13:nonroot@sha256:1824306a43ade0e23658a606e8b6bd4422778a5e5d437cfc7c4035dce32396ca
WORKDIR /app
COPY src/container/rds-ap-south-1-bundle.pem /etc/ssl/rds.pem
COPY --from=layers /build/layers/dependencies/ ./
COPY --from=layers /build/layers/spring-boot-loader/ ./
COPY --from=layers /build/layers/snapshot-dependencies/ ./
COPY --from=layers /build/layers/application/ ./

# The connection to the database checks the server's certificate and name, and
# the API never migrates. A local run may set other values.
ENV POSTGRES_SSL_MODE=verify-full \
    POSTGRES_SSL_ROOT_CERT=/etc/ssl/rds.pem \
    SPRING_FLYWAY_ENABLED=false

# The load balancer ends HTTPS and says so in a header. The API believes it from
# a private address only, and then sends the HSTS header.
ENV SERVER_FORWARD_HEADERS_STRATEGY=native

USER 65532
EXPOSE 8080
# Half of the container's memory is heap: 1 GB of 2 GB (ADR 050). A process
# that runs out of memory stops, and a new one replaces it.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=50", "-XX:+ExitOnOutOfMemoryError", "-jar", "solarlayout.jar"]
