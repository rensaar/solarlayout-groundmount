"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Button,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@rensaar/ui";
import {
  Archive,
  ArchiveRestore,
  Ellipsis,
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";
import { fill, type ProjectRights } from "@/application/projects/view";
import type { Project } from "@/domain/project";
import { messages } from "@/lib/messages";
import { editProjectPath, projectPath } from "@/lib/routes";
import { AskToMove, useMove } from "./project-moves";

const m = messages.projects;

/** What a person can do with 1 project of the list, at the end of its row or record. */
export function ProjectMenu({
  project,
  can,
}: {
  project: Project;
  can: ProjectRights;
}) {
  const [asking, setAsking] = useState(false);
  const { id, name } = project;
  const restore = useMove(project, "restore", projectPath(id));
  const archived = project.state === "archived";
  const move = archived ? "delete" : "archive";
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={fill(m.actionsFor, { name })}
          >
            <Icon icon={Ellipsis} />
          </Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem asChild>
            <Link href={projectPath(id)}>
              <Icon icon={Eye} />
              {m.viewProject}
            </Link>
          </MenuItem>
          {archived ? null : (
            <MenuItem asChild>
              <Link href={editProjectPath(id)}>
                <Icon icon={Pencil} />
                {m.editProject}
              </Link>
            </MenuItem>
          )}
          {archived && can.restore ? (
            <MenuItem disabled={restore.pending} onSelect={() => restore.run()}>
              <Icon icon={ArchiveRestore} />
              {m.restoreProject}
            </MenuItem>
          ) : null}
          {can[move] ? (
            <>
              <MenuSeparator />
              <MenuItem danger={archived} onSelect={() => setAsking(true)}>
                <Icon icon={archived ? Trash2 : Archive} />
                {archived ? m.deleteProject : m.archiveProject}
              </MenuItem>
            </>
          ) : null}
        </MenuContent>
      </Menu>
      <AskToMove
        move={move}
        project={project}
        open={asking}
        onOpenChange={setAsking}
      />
    </>
  );
}
