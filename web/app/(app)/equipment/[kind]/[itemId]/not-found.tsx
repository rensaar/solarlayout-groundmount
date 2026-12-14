import { Suspense } from "react";
import { ItemNotFound } from "@/components/equipment/item-not-found";

export default function NotFound() {
  return (
    <Suspense>
      <ItemNotFound scope="tenant" />
    </Suspense>
  );
}
