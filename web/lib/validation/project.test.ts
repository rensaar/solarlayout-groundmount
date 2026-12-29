import { expect, it } from "vitest";
import { sectionSchemas } from "./project";

it("refuses a capacity that is not a number, and takes none as no capacity", () => {
  const contract = (capacityAc: string) =>
    sectionSchemas.contract.safeParse({ kind: "", capacityAc });
  expect(contract("fifty").error?.issues[0]?.path).toEqual(["capacityAc"]);
  expect(contract("").data?.capacityAc).toBeUndefined();
  expect(contract("1,234.5").data?.capacityAc).toEqual({
    value: 1_234_500_000,
    unit: "W",
  });
});
