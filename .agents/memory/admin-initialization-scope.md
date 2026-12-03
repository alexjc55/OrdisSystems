---
name: Initial administrator scope
description: Owner-approved limits on initializing access versus repairing existing store credentials.
---

Initial administrator assignment must not change or repurpose any existing account, even when a store has customers but no administrator. Repair of existing store credentials is separately scoped work, not an automatic startup migration.

**Why:** The owner explicitly required existing accounts to remain untouched and confirmed a separate first-admin command that refuses any nonempty user table.

**How to apply:** Preserve this limit when extending installation, import, deployment or recovery procedures. Do not silently turn an existing customer into an administrator or rotate an existing administrator's password while updating a store.

Environment-based super-administrator access must remain independent of first-administrator initialization. Do not repair its permissions by creating a database account or repurposing an existing user.

**Why:** The owner uses environment credentials for administrative work across existing stores; permission repair must preserve their accounts and credentials.

**How to apply:** Keep this access virtual and use the server-authenticated identity for authorization. Database lookups remain appropriate for the customer or employee being managed, not as a requirement that the environment administrator exist in the user table.
