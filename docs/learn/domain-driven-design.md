# Domain-driven design

Domain-driven design (DDD) is a way to build software for a complex business by putting the business's own concepts and rules at the centre of the code, in the words the business uses. This guide explains the parts of DDD this repository uses, with examples from this platform. It takes about an hour. [Model a domain](../how-to/model-a-domain.md) is the process; this guide is the background.

## Contents

- [Why DDD here](#why-ddd-here)
- [Strategic design: the big picture](#strategic-design-the-big-picture)
- [Tactical design: inside a context](#tactical-design-inside-a-context)
- [Designing aggregates](#designing-aggregates)
- [Mistakes to avoid](#mistakes-to-avoid)
- [DDD words](#ddd-words)
- [Read more](#read-more)

## Why DDD here

Utility-scale solar design is full of rules that engineers know and software usually gets wrong: what counts as buildable land, which equipment specification a design was calculated with, what a design revision freezes. When those rules live in the words of the domain expert and in 1 place in the code, an engineer can read the code and say "that is wrong", and a change to a rule is a change in 1 place.

The platform will grow from solar into wind, BESS and EMS. DDD gives each new area its own model and a clear border, so that growth does not turn into 1 tangled model ([ADR 002](../adr/002-hexagonal-architecture-with-ddd.md)).

DDD has 2 halves. **Strategic design** splits the business into parts and decides how they relate. **Tactical design** gives the building blocks for the model inside 1 part.

## Strategic design: the big picture

### Domain and subdomains

The **domain** is the business the software serves: here, the design of renewable energy plants. It splits into **subdomains**, areas that a domain expert would name: project management, land, terrain, equipment, estimation, detailed design, and the platform's identity and tenancy.

### Subdomains: core, supporting, generic

Not every subdomain deserves the same effort. Classifying them decides where we spend our best design work.

| Type       | What it is                                                        | Effort                                         | Here, for example                                            |
| ---------- | ----------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------ |
| Core       | Where the product wins: why a customer picks us over a competitor | The richest model, the best people, built here | Layout and design calculations (to be confirmed per context) |
| Supporting | Needed and specific to us, but not why customers buy              | Correct, but as simple as it can be            | Site is proposed as supporting (Site B1, issue 17)           |
| Generic    | A solved problem that every business has                          | Buy it, or copy a known solution               | Identity (Clerk), tenancy, audit                             |

The class is a business judgement made with the domain expert, written in each context's `README.md`.

### Bounded context

A **bounded context** is a border inside which 1 model and 1 language apply, without ambiguity. The same word can mean different things in 2 contexts, and that is fine: each context's model is right for its own job.

On this platform, a bounded context is also a unit of code: a folder under `backend/contexts/`, 4 Gradle modules, its own tables, its own OpenAPI contract and its own screens ([Add a context](../how-to/add-a-context.md)). Contexts talk only through published application APIs or domain events, and never read each other's tables (root `CLAUDE.md`).

### Ubiquitous language

The **ubiquitous language** is the set of words that the domain expert, the engineers, the code, the API and the screens all use for the same things. If the expert says "plot" and the code says `Parcel`, every conversation needs a translation, and translations hide mistakes.

Each context keeps its language in `docs/domain/<context>/glossary.md`. The rule: pick 1 term, list the others as synonyms, and use that term in the code. A disagreement about a word is often a disagreement about the model, so resolve it with the domain expert, not by picking one quietly.

### Context map

The **context map** shows the contexts and how each depends on the others: [docs/domain/context-map.md](../domain/context-map.md). The direction matters. The **upstream** context publishes a model; the **downstream** context consumes it, and a change upstream can break downstream.

### Context map relationships

Each relationship has a pattern that says who adapts to whom.

| Pattern                                  | Means                                                                                                    | Example here                                                                                                                        |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Customer and supplier                    | The downstream team's needs shape what the upstream context publishes                                    | Pre-bid Estimation (customer) and Equipment Catalog (supplier). A pattern between teams; with 1 team it only says whose needs lead. |
| Conformist                               | The downstream takes the upstream model as it is, with no translation                                    | Core contexts take the tenant and permissions from the platform as given                                                            |
| Anti-corruption layer (ACL)              | The downstream translates an outside model into its own at the edge, so the outside model cannot leak in | PAN and OND files into Equipment Catalog; KML, KMZ and DXF into Site                                                                |
| Open host service and published language | The upstream publishes 1 well-documented API or event format for every consumer                          | A context's published application API; the event formats carried between contexts once the outbox relay exists (phase 6)            |
| Shared kernel                            | A small model that several contexts share on purpose, changed only with all of them in mind              | `backend/shared-kernel`: TypeIDs, SI quantities, `TenantId`                                                                         |
| Separate ways                            | 2 contexts deliberately do not integrate                                                                 | Pre-bid Estimation and Detailed Design (ADR 016; questioned by Site B15)                                                            |

The examples show the shape of each pattern; the context map records which apply.

## Tactical design: inside a context

These building blocks are how a model is drawn in `model.md` and written in a context's `domain` module. Each has a stereotype in the diagrams ([Model a domain](../how-to/model-a-domain.md#stereotypes)).

### Entity

An **entity** has an identity that stays the same while its values change. 2 projects with the same name are still 2 projects. Here every entity that other things refer to has a TypeID: `ProjectId` (`prj_`).

### Value object

A **value object** is defined only by its values and never changes: to change it, replace it. 2 values of 100 kW are the same value. Value objects carry most of the rules, and they make the model precise: `Power` in watts instead of a bare `Double`, `ProjectDetails` instead of 4 loose strings.

```kotlin
// A value object that checks its own rules when it is built
// (backend/contexts/project/domain/.../Project.kt).
val details = ProjectDetails.of(name = "Bhadla 300", contractedCapacityAc = Power(300e6))
```

The example is today's code: ADR 030 put the contracted capacity on Project, and the Site interview questions where it belongs (Site B2, B3). It shows the pattern, not a settled model.

Prefer a value object whenever identity does not matter. Most models have far more value objects than entities.

### Aggregate and aggregate root

An **aggregate** is a group of entities and value objects that change together and keep their rules together, in 1 transaction. The **aggregate root** is the 1 entity through which everything outside reaches the aggregate. Nothing outside holds a reference to an entity inside; it holds the root's ID.

The aggregate is the most important design decision in a model: it is the **consistency boundary**. Everything inside is always consistent; things in different aggregates become consistent eventually, through events or a later step.

### Domain event

A **domain event** is a fact that happened, named in the past tense: `ItemArchived` in Equipment Catalog. Another aggregate or context reacts to it without the publisher knowing who listens.

Do not confuse it with an audit record. Today the use cases record what a person did (`project.created`) through the events port into the outbox, and the audit log is built from it (ADR 028): that is a record for people to read later. A domain event is a fact that other parts of the model act on; between contexts, it travels by the outbox relay that phase 6 adds.

### Domain service and domain policy

A **domain service** holds a rule that belongs to no single aggregate, such as a calculation over 2 aggregates. A **domain policy** is a rule or a default that can be replaced, such as default setback distances by obstacle type (Site Q1). Both are stateless and live in the `domain` module. Domain policy is not one of Evans' original building blocks: it is a named strategy, a kind of domain service, that this repository draws with its own stereotype so that a replaceable rule is easy to spot.

### Repository

A **repository** stores and finds whole aggregates, by their root. In the model it is an interface in the domain's terms: `ProjectRepository`. Here the interface lives in the `application` module (a port) and its JPA implementation in `adapter-persistence` (an adapter): see [Hexagonal architecture](hexagonal-architecture.md).

### Factory

A **factory** builds a valid aggregate or value object, or reports why it cannot: `ProjectDetails.of(...)` reports every broken rule together through `Violations`.

### Read model

A **read model** is a view built for a screen or a report, shaped for reading and never used to change anything. It can join data that 2 aggregates hold, without bending either aggregate to fit the screen.

### Anti-corruption layer

An **anti-corruption layer** translates an outside model (a file format, another system's API) into the context's own model, at the edge. The PAN and OND parser in `equipment-catalog/adapter-pvsyst` is one: PVsyst's format never reaches the domain.

## Designing aggregates

These rules, from Vaughn Vernon's "Effective aggregate design", prevent most aggregate mistakes:

1. **Protect true invariants inside the boundary.** Put things in 1 aggregate only when a rule must hold across them at every moment. "An order line's total matches the order" is a true invariant; "a project's sites exist" is not.
2. **Keep aggregates small.** A root and its value objects is the usual size. A large aggregate locks too much in 1 transaction and loads too much in 1 read.
3. **Reference other aggregates by ID only.** `ProjectId`, never a `Project` object. This keeps the boundary and lets each aggregate be loaded alone.
4. **Change 1 aggregate per transaction.** Other aggregates are updated afterwards, by a domain event.

2 patterns this platform uses:

- **Pinned versions.** A design keeps the ID of 1 fixed version of something it depends on, so that a later change does not change the design. Equipment spec revisions work this way (ADR 017); the Site model may too (Site B4, B5).
- **Optimistic concurrency.** An aggregate carries a `version`; a change names the version it was made from, and a stale change is refused (ADR 031).

## Mistakes to avoid

| Mistake                         | Looks like                                                           | Instead                                                           |
| ------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Anaemic model                   | Classes with only fields; the rules live in services and controllers | Put each rule on the aggregate or value object that owns the data |
| Model of the database           | A diagram of tables and foreign keys                                 | Model what the domain expert would recognise; tables come later   |
| 1 model for everything          | `Site` means the same to layout, terrain and estimation              | A model per context, translated at the edges                      |
| Large aggregates                | A project that contains its sites, designs and equipment             | Small aggregates, referenced by ID                                |
| Primitive obsession             | `Double` for a capacity, `String` for an ID                          | Value objects: `Power`, `ProjectId`                               |
| Invented facts                  | A model that answers questions nobody asked the domain expert        | An assumption, labelled, with what would prove it wrong           |
| Future flexibility              | Generic structures "in case we need wind later"                      | The smallest model that is correct today; flag anything extra     |
| Technical words in the language | `SiteDTO`, `SiteManager`, `processSite()`                            | The domain's words: `Site`, `revise()`                            |

## DDD words

| Word                  | In 1 line                                                                     |
| --------------------- | ----------------------------------------------------------------------------- |
| Domain                | The business the software serves                                              |
| Subdomain             | An area of the domain: core, supporting or generic                            |
| Domain expert         | The person who knows the rules; here Arun Patra                               |
| Bounded context       | A border inside which 1 model and 1 language apply                            |
| Ubiquitous language   | The shared words, used the same way in talk, code and screens                 |
| Context map           | The contexts and the relationships between them                               |
| Upstream, downstream  | Who publishes a model, and who consumes it                                    |
| Entity                | Has an identity that outlives changes to its values                           |
| Value object          | Defined by its values; replaced, never changed                                |
| Aggregate             | Entities and value objects that change together and keep their rules together |
| Aggregate root        | The 1 entry point to an aggregate                                             |
| Invariant             | A rule that must always be true                                               |
| Domain event          | A fact that happened, in the past tense                                       |
| Domain service        | A rule that belongs to no single aggregate                                    |
| Repository            | Stores and finds whole aggregates                                             |
| Factory               | Builds a valid object, or says why it cannot                                  |
| Anti-corruption layer | Translates an outside model at the edge                                       |
| Read model            | A view for reading, never for changing                                        |

## Read more

In the order to read them:

1. [Domain-Driven Design Reference](https://www.domainlanguage.com/ddd/reference/), Eric Evans: every pattern on 1 or 2 pages, free.
2. [Bounded context](https://martinfowler.com/bliki/BoundedContext.html), [ubiquitous language](https://martinfowler.com/bliki/UbiquitousLanguage.html), [value object](https://martinfowler.com/bliki/ValueObject.html) and [aggregate](https://martinfowler.com/bliki/DDD_Aggregate.html), Martin Fowler: short articles.
3. [Effective aggregate design](https://www.dddcommunity.org/library/vernon_2011/), Vaughn Vernon: the 4 aggregate rules above, in 3 parts.
4. [The DDD starter modelling process](https://github.com/ddd-crew/ddd-starter-modelling-process) and [context mapping](https://github.com/ddd-crew/context-mapping), DDD Crew: free, practical guides and templates.
5. Books, when you want depth: "Domain-Driven Design Distilled" (Vaughn Vernon, short), "Learning Domain-Driven Design" (Vlad Khononov, modern and practical), "Domain-Driven Design" (Eric Evans, the original).
