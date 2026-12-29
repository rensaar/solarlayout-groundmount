import { redirect } from "next/navigation";
import { expect, it } from "vitest";
import { opensPage } from "./opens-page";

it("ends at a redirect, whose page is open already, and passes on any other error", async () => {
  const opens = async () => redirect("/projects");
  await expect(opensPage(opens())).resolves.toBeUndefined();
  await expect(opensPage(Promise.reject(new Error("lost")))).rejects.toThrow(
    "lost",
  );
});
