"use client";

import Link from "next/link";
import {
  Button,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@rensaar/ui";
import { Ellipsis, Eye, Pencil } from "lucide-react";
import { fill } from "@/application/projects/view";
import { messages } from "@/lib/messages";
import { editProjectPath, projectPath } from "@/lib/routes";

const m = messages.projects;

/** What a person can do with 1 project of the list, at the end of its row. */
export function ProjectMenu({ id, name }: { id: string; name: string }) {
  return (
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
        <MenuItem asChild>
          <Link href={editProjectPath(id)}>
            <Icon icon={Pencil} />
            {m.editProject}
          </Link>
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
