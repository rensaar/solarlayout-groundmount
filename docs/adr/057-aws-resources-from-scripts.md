# 057. AWS resources come from small scripts, not from Terraform or CDK

- Status: Accepted
- Date: 29 Dec 2026
- Deciders: Arun Patra, with the DDD session
- Supersedes: none
- Amends: [020](020-local-first-build-in-10-phases.md) (infrastructure as code in phase 9), and [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment) in the architecture document

## Context and problem statement

The architecture says that every AWS resource is defined in code, and leaves the tool open: Terraform or AWS CDK. The platform needs few resources, and Claude makes them after Arun Patra's yes. This ADR answers how they are made, so that production can be made the same way as staging, and a new engineer can see what exists and why.

## Decision drivers

- The resources can be made again, the same way, for another environment.
- An engineer who is new finds every resource, its purpose and how to run it.
- As few tools to learn and to keep as possible.

## Considered options

1. Small scripts that call the AWS CLI, kept in this repository, with documents beside them.
2. Terraform or AWS CDK.
3. The AWS console, or commands typed 1 by 1.

## Decision outcome

Chosen option: "small scripts that call the AWS CLI". Option 2 gives more, a plan before each change and a warning when AWS differs from the code, but it is a tool and a stored state to keep for a few resources. Option 3 lost because nobody could do it again.

- **The scripts are in `infra/aws/`.** Each makes 1 group of resources, takes the environment's name, and can run twice without harm.
- **Every resource has the tags** `product=groundmount` and `environment`, so that it can be found and its cost can be seen.
- **Nothing on AWS is made or changed without Arun Patra's yes.** What he does by hand, such as a DNS entry, is written in the documents too.
- **The documents are in `docs/infrastructure/`:** an overview, an inventory with each resource's purpose and cost, and runbooks.
- **A change to AWS changes its script and its document in the same pull request.**
- **No secret is in a script or a document.** They name where it is kept.

### Consequences

Good:

- Production is made with the scripts that made staging.
- Anyone who can read a shell script can read the setup.

Bad:

- Nothing warns by itself when someone changes AWS by hand. A read-only check compares AWS with the inventory, and has to be run.
- A script does not remove what it no longer names. A runbook says how to remove a resource.

We choose a tool again when the scripts become hard to change, or when more people change the infrastructure.

### Confirmation

The read-only check finds no difference after each change.

## More information

- [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment)
- [055](055-staging-before-terrain-deployed-by-a-person.md) and [056](056-1-aws-account-1-database-server-web-on-vercel.md)
- [Issue 118](https://github.com/rensaar/solarlayout-groundmount/issues/118)
