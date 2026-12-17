// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The symbols of the organization by key. Tree nodes carry only the keys (issue #146), the
// components look the symbol up here.

import { createContext, useContext } from "react";
import type { SymbolView } from "../lib/types";

export const SymbolsContext = createContext<ReadonlyMap<string, SymbolView>>(new Map());

/** The symbols of a node, in the node's order; unknown keys are left out. */
export function useNodeSymbols(keys: string[]): SymbolView[] {
  const all = useContext(SymbolsContext);
  return keys.flatMap((key) => {
    const symbol = all.get(key);
    return symbol ? [symbol] : [];
  });
}
