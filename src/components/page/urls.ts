"use client";
import { useEffect, useState } from "react";
import type { Asset } from "@/lib/bio/types";

/** Pictures under short addresses, each made once. They are taken back when the page closes, once the last of them has been loaded. */
export class Addresses {
  private made = new Map<Asset, string>();

  /** An address for the picture. Small ones stay what they are. */
  of = (asset: Asset): string => {
    if (asset.dataUrl.length < 6000) return asset.dataUrl;
    const known = this.made.get(asset);
    if (known) return known;
    const comma = asset.dataUrl.indexOf(",");
    try {
      const bytes = Uint8Array.from(atob(asset.dataUrl.slice(comma + 1)), (sign) => sign.charCodeAt(0));
      const address = URL.createObjectURL(new Blob([bytes], { type: asset.mime }));
      this.made.set(asset, address);
      return address;
    } catch {
      return asset.dataUrl;
    }
  };

  free() {
    for (const address of this.made.values()) URL.revokeObjectURL(address);
    this.made.clear();
  }
}

export function useAddresses(): Addresses {
  const [addresses] = useState(() => new Addresses());
  // A window that closes may still be loading its pictures.
  useEffect(() => () => void setTimeout(() => addresses.free(), 10_000), [addresses]);
  return addresses;
}
