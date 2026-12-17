# Hexagonal architecture

Hexagonal architecture, also called ports and adapters, keeps the domain model at the centre of the code and every technology (HTTP, the database, Clerk, file formats) at the edge. The centre depends on nothing outside it; the edge depends on the centre. This guide explains the idea, how this repository builds it, and where each part of a domain model goes in the code. It takes about 30 minutes. The rules themselves are in [ADR 002](../adr/002-hexagonal-architecture-with-ddd.md) and the [architecture document](../architecture/software-architecture.md#module-and-code-structure).

## Contents

- [The idea](#the-idea)
- [The layers here](#the-layers-here)
- [A request, end to end](#a-request-end-to-end)
- [From model to code](#from-model-to-code)
- [What keeps it honest](#what-keeps-it-honest)
- [Mistakes to avoid](#mistakes-to-avoid)
- [Read more](#read-more)

## The idea

The domain model is what the business pays for, and it changes for business reasons. The database, the web framework and the identity provider change for technical reasons. Hexagonal architecture keeps the 2 kinds of change apart:

- **The inside** holds the domain (aggregates, value objects, rules) and the application (use cases: 1 thing a user can do, with its permission and transaction).
- **Ports** are interfaces that the inside defines in its own terms: "store this project", "find that project", "record this event".
- **Adapters** are on the outside. An **inbound** (driving) adapter calls the inside: a REST controller. An **outbound** (driven) adapter implements a port: a JPA repository, a Clerk client, a file store.

```mermaid
flowchart LR
  subgraph outside_in["Inbound adapters"]
    web["adapter-web<br/>REST controllers"]
  end
  subgraph inside["Inside: no frameworks"]
    app["application<br/>use cases, ports"]
    dom["domain<br/>aggregates, value objects, rules"]
    app --> dom
  end
  subgraph outside_out["Outbound adapters"]
    db["adapter-persistence<br/>JPA, Postgres"]
    other["adapter-pvsyst, Clerk,<br/>object storage"]
  end
  web --> app
  db -. "implements a port" .-> app
  other -. "implements a port" .-> app
```

Every arrow points inward. Because the inside knows nothing of Spring or Postgres, its rules are tested in milliseconds without either, and a technology can be replaced without touching a rule.

DDD says what the model is; hexagonal architecture says where it lives and what it may depend on. They are used together here.

## The layers here

Each bounded context is a folder in `backend/contexts/` with 1 Gradle module per layer. Gradle refuses to compile a wrong dependency.

| Module                | Holds                                                                      | May depend on                          | Project example                          |
| --------------------- | -------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------- |
| `domain`              | Aggregates, entities, value objects, domain services and policies, events  | `shared-kernel`, Kotlin, JTS only      | `Project`, `ProjectDetails`, `ProjectId` |
| `application`         | Use cases, and the ports they need (repositories, other outbound ports)    | `domain`, `application-support`        | `CreateProject`, `ProjectRepository`     |
| `adapter-web`         | REST controllers that implement the interfaces generated from the contract | `application`, `domain`, `web-support` | `ProjectsController`                     |
| `adapter-persistence` | JPA entities and the repository implementations                            | `application`, `domain`                | `ProjectEntity`, `JpaProjectRepository`  |
| `adapter-<other>`     | Other outbound adapters, such as a file format                             | `application`, `domain`                | `equipment-catalog/adapter-pvsyst`       |

Shared by every context:

- `shared-kernel`: TypeIDs, SI quantities (`Power`), `TenantId`, `Permission`, `Violations`. Small on purpose: a type enters it only when 3 or more contexts need it.
- `application-support`: `UseCase`, `Access`, `Actor` and the common ports (`transactions`, `clock`, `ids`, `events`).
- `bootstrap`: the Spring Boot application, which wires each context's use cases as beans (`ProjectWiring`). Nothing depends on it.

## A request, end to end

Creating a project, as the code does it today:

```mermaid
sequenceDiagram
  autonumber
  actor Engineer
  participant C as ProjectsController<br/>(adapter-web)
  participant UC as CreateProject<br/>(application)
  participant D as ProjectDetails, Project<br/>(domain)
  participant R as ProjectRepository<br/>(port)
  participant J as JpaProjectRepository<br/>(adapter-persistence)
  Engineer->>C: POST /v1/projects
  C->>D: ProjectDetails.of(...)
  alt a value breaks a rule
    D-->>C: InvalidInput, every broken rule
    C-->>Engineer: 422 validation-failed
  else the values hold
    C->>UC: invoke(actor, details)
    UC->>UC: check project:create
    UC->>D: Project.create(id, tenant, details, now)
    UC->>R: add(project, user)
    R->>J: (implemented by)
    J-->>UC: stored
    UC->>UC: events.record(project.created)
    UC-->>C: project
    C-->>Engineer: 201 with ETag
  end
```

The rules (name length, positive capacity) are in the domain. The permission and the transaction are in the use case. The controller only translates between HTTP and the use case. The database is behind a port.

## From model to code

Each stereotype in a context's `model.md` has 1 place in the code.

| In the model                              | In the code                                                                                            | Module                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------- |
| `<<aggregate root>>`                      | A class with the aggregate's behaviour as methods (`revise`), and a factory (`create`)                 | `domain`                |
| Its ID                                    | A `value class` implementing `TypedId`, with its TypeID prefix (`ProjectId`, `prj_`)                   | `domain`                |
| `<<entity>>`                              | A class inside the aggregate, reached only through the root                                            | `domain`                |
| `<<value object>>`                        | An immutable class that checks its rules when built (`ProjectDetails.of`), or a shared-kernel quantity | `domain`                |
| An invariant                              | A check in the root's methods or a value object's factory, reported through `Violations`, with a test  | `domain`                |
| `<<domain event>>`                        | A class named in the past tense, recorded through the events port                                      | `domain`, `application` |
| `<<domain service>>`, `<<domain policy>>` | A stateless class or interface                                                                         | `domain`                |
| `<<repository>>`                          | An interface in the domain's terms (`ProjectRepository`), and a fake in `testFixtures`                 | `application`           |
| Its implementation                        | A JPA repository and entity, with `@TenantId` and `@Version`                                           | `adapter-persistence`   |
| A command in a sequence                   | 1 use case class with its permission: `UseCase<Command, Result>(Access.Requires(...))`                 | `application`           |
| `<<read model>>`                          | A query use case and the read adapter                                                                  | `application`, adapter  |
| `<<external>>` and `by id`                | The other context's ID type, called through its published application API                              | `application`           |
| An anti-corruption layer                  | An adapter that parses the outside format into domain values (`adapter-pvsyst`)                        | `adapter-<format>`      |
| A glossary term                           | The name of the class, method or field                                                                 | everywhere              |

[Add a context](../how-to/add-a-context.md) walks through building each of these.

## What keeps it honest

The build, not memory, keeps the layers apart (`make verify`):

| Check                      | Catches                                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------------------------- |
| Gradle module dependencies | A module that imports a layer it may not                                                                 |
| Konsist                    | Spring, JPA or Jackson in a domain; a use case without a permission check; an entity without `@TenantId` |
| ArchUnit, Spring Modulith  | The same rules on compiled classes; cycles; a context reaching into another's internals                  |

When a rule fails, move the code to the right layer. Never move code only to silence a rule (root `CLAUDE.md`).

## Mistakes to avoid

| Mistake                                                   | Instead                                                                             |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A rule in the controller or the JPA entity                | Put it on the aggregate or value object, and test it there without Spring           |
| JPA annotations on a domain class                         | A separate entity in `adapter-persistence`, mapped to and from the domain (ADR 006) |
| A use case that only calls the repository and returns     | Fine for a read; for a write, the decision belongs to the aggregate                 |
| A port named after the technology (`JpaPort`, `S3Client`) | Name it in the domain's terms: `ProjectRepository`, `SpecFileReader`                |
| 1 context reading another's tables                        | Call its published application API, or react to its event                           |

## Read more

1. [Hexagonal architecture](https://alistair.cockburn.us/hexagonal-architecture/), Alistair Cockburn: the original article.
2. "Get Your Hands Dirty on Clean Architecture", Tom Hombergs: a short, practical book on ports and adapters in a JVM code base.
3. [Domain-driven design](domain-driven-design.md): the model that sits at the centre.
