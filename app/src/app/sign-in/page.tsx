// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Sign-in page (email and password). Accounts are created in Appwrite by the operator or
// the leadership.

import { requestLocale } from "../../lib/request-locale";
import SignInForm from "./SignInForm";

export default async function SignInPage() {
  const locale = await requestLocale();
  return (
    <main className="page">
      <h1>rooted</h1>
      <SignInForm locale={locale} />
    </main>
  );
}
