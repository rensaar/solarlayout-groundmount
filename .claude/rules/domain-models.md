---
paths:
  - "docs/domain/**"
  - "docs/learn/model-a-domain.md"
  - "backend/contexts/**"
  - "contracts/**"
  - "web/domain/**"
  - "web/messages/**"
  - "design-review.yaml"
---

# Domain models

- **How we build.** Work follows [How we build](../../docs/learn/how-we-build.md):
  model, then contract, then code, then screens, each stage ending at its
  gate. Domain questions go to the design lead with a suggested answer;
  only the domain expert decides and agrees.
- **Model first.** A new context, or a change to an aggregate, an invariant
  or a relationship, changes `docs/domain/<context>/` before the code, in the
  same pull request, as contract first does for the API. Follow
  [Model a domain](../../docs/learn/model-a-domain.md)
  ([ADR 036](../../docs/adr/036-domain-models-as-mermaid-in-markdown.md)).
- **Read the model before the code.** Before building or changing a
  context's `domain` or `application` module, read its `model.md`,
  `glossary.md` and the ADRs its `README.md` lists. If the code and the model
  differ, stop and say so.
- **The glossary names the code.** Classes, methods, fields, API properties
  and catalog keys use the context's glossary terms.
- **Never invent a domain fact.** Record what the domain expert says in
  `interview.md` as a Working statement; label anything else an Assumption,
  with what would prove it wrong. Never mark anything Agreed: only the domain
  expert, Arun Patra, agrees a model.
- **Diagrams are Mermaid,** with the stereotypes and the status line that
  [Model a domain](../../docs/learn/model-a-domain.md#conventions) sets. Render
  each changed diagram with the Mermaid CLI before committing
  ([how](../../docs/learn/model-a-domain.md#check-that-every-diagram-renders)).
- **The repository is the record.** A whiteboard is a draft sketch. Work in
  your own context's folder only; record a question for another context in
  your own `interview.md` and in the pull request.
- **Domain experts read the docs in Design Review.** `design-review.yaml`
  lists the folders it shows. Keep to its
  [convention](https://github.com/rensaar/design-review-tool/blob/main/docs/convention/design-docs-convention.md).
