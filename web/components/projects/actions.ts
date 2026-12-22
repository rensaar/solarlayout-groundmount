import * as actions from "@/app/(app)/projects/actions";
import { sent } from "@/lib/send";

export type { ProjectFormErrors } from "@/app/(app)/projects/actions";
export type { NotSaved } from "@/app/(app)/projects/actions";
export type { Refused } from "@/app/(app)/projects/actions";

// Every action a component calls, sent with a session that has time left
// (lib/send.ts). ESLint keeps components from the actions themselves.

export const createProject = sent(actions.createProject);
export const updateDetails = sent(actions.updateDetails);
export const updateContract = sent(actions.updateContract);
export const archiveProject = sent(actions.archiveProject);
export const restoreProject = sent(actions.restoreProject);
export const deleteProject = sent(actions.deleteProject);
