---
name: Existing store mail settings
description: Owner's scope for mail features across independently configured stores.
---

Use the existing store-specific mail mechanism for new transactional emails. The owner states that order emails already work for customers and administrators, and mail is configured for every store, including this workspace's store.

**Why:** The owner explicitly rejected treating password recovery as a new email-service setup.

**How to apply:** Reuse each store's current mail transport and sender settings. Do not propose replacing the provider or reconnecting mail merely to add another email type. Keep store URLs separate from SMTP settings: an email service being configured does not establish a trusted website origin.

Order-mail delivery failures must remain visible in stores without online payment, not just stores with payment providers.

**Why:** The owner chose to retain visibility of failed ordinary-order notifications while avoiding an empty panel in stores without online payment.

**How to apply:** Without an online provider, hide the panel only when the failed-mail count is known to be zero. Show failures in a collapsed panel with a highlighted count. Do not interpret an unavailable queue as an empty queue or stop checking it while the panel is hidden.

Diagnostic test delivery must use an isolated transport and must not replace
the configuration used by queued business emails.

**Why:** Order and payment emails can be sent concurrently with an administrator's
test. Short diagnostic timeouts must not become the business email retry policy.

**How to apply:** Reuse the store's saved provider settings, but keep diagnostic
connections and deadlines separate. A timeout does not prove non-delivery;
advise checking the mailbox before retrying.

The store's SMTP relay requires an authorized sender address; a successful
SMTP login alone does not authorize arbitrary From addresses.

**Why:** The owner confirmed delivery succeeded after changing the sender
following a `550 Not allowed sender for this authenticated user` rejection.

**How to apply:** For this rejection, check the configured sender against the
mail account's permitted identities before changing passwords or application
code. Keep notification recipients and the sender's display name separate;
do not automatically rewrite sender addresses in other stores.
