// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Sign-in page (email and password). Accounts are created in Appwrite by the operator or
// the leadership.

import SignInForm from "./SignInForm";

export default function SignInPage() {
  return (
    <main className="page">
      <h1>rooted</h1>
      <SignInForm />
    </main>
  );
}
