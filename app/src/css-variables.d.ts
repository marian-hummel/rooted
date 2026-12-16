// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Allows own CSS variables (e.g. style={{ "--ring": color }}) in React styles.
// Without these lines TypeScript would treat such names as typos.

import "react";

declare module "react" {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}
