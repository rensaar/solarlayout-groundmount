"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Tab, TabList, TabPanel, Tabs } from "@rensaar/ui";
import type { ProjectState } from "@/domain/project";
import { messages } from "@/lib/messages";
import { projectsPath } from "@/lib/routes";

const m = messages.projects.states;

/** The projects list by state. Each tab has its own address, and is read when it opens. */
export function ProjectTabs({
  state,
  children,
}: {
  state: ProjectState;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Tabs
      value={state}
      // An arrow key moves between the tabs, and Enter opens one.
      activationMode="manual"
      onValueChange={(to) => router.push(projectsPath(to as ProjectState))}
    >
      <TabList aria-label={m.label}>
        <Tab value="active">{m.active}</Tab>
        <Tab value="archived">{m.archived}</Tab>
      </TabList>
      {(["active", "archived"] as const).map((of) => (
        <TabPanel key={of} value={of} className="flex flex-col gap-6 pt-6">
          {of === state ? children : null}
        </TabPanel>
      ))}
    </Tabs>
  );
}
