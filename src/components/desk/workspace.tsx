"use client";
import { useState } from "react";
import { Phone } from "@/components/page/phone";
import { Stage } from "@/components/page/stage";
import { useAddresses } from "@/components/page/urls";
import { getExample } from "@/lib/bio/examples";

export function Workspace() {
  const [doc] = useState(() => (getExample("illustrator") as NonNullable<ReturnType<typeof getExample>>).build());
  const addresses = useAddresses();
  return (
    <div className="desk">
      <h1>Page builder</h1>
      <Phone>
        <Stage doc={doc} addresses={addresses} title="Page preview" />
      </Phone>
    </div>
  );
}
