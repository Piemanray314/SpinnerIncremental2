# Player Profile Contract

Player profiles are D1 account metadata, independent of GameState schema 8, save restoration, upgrade refunds and dev resets. Maintain this contract whenever identity, avatar, names, registration, validation or serialization changes. [FORMULAS.md](../FORMULAS.md) owns timing/normalization formulas; [CLOUD_SETUP.md](../CLOUD_SETUP.md) owns hosting/auth configuration.

## Persistent player_profiles row

| Parameter | Contract |
| --- | --- |
| player_id | Positive SQLite INTEGER PRIMARY KEY AUTOINCREMENT. Assigned once, monotonically increasing and not reused after deletion. Native safe-integer validation guards presentation/API precision. |
| discord_id | Unique verified Discord snowflake string, referencing cloud_profiles. Never parsed as a native number. Nullable only for the reserved, unclaimed owner row. A trigger prevents changing an assigned Discord identity. |
| name | Default `Player N`, with one space and the assigned decimal player ID. Custom names are normalized/trimmed, 1–24 Unicode code points, and unique under name_key. |
| name_key | Unique NFKC-normalized lowercase key. Preserves the displayed name's chosen case. Case/compatibility-equivalent names cannot be claimed twice. This does not claim complete visual-confusable detection or implement moderation. |
| avatar_url | Canonical Discord CDN static PNG URL derived from the verified OAuth user. Custom/animated hashes and new/legacy default-avatar rules are supported. Never accepts a user-supplied arbitrary URL. Refreshed on successful sign-in; no image blobs or Discord bearer tokens are stored. |
| name_changed_at | Server milliseconds, initially null. Successful name changes set it atomically with name/key; failures and identical-name retries leave it unchanged. |

Migration 0002 creates the table and reserves ID 1/name Player 1 before registrations. Only the account matching required OWNER_DISCORD_ID can claim that row. Other accounts receive 2, 3, etc.; repeat login/lookup does not consume IDs. Gaps are possible after deletion; they are not reused. There is no account-deletion API. Do not manually delete/reassign identity rows as a repair strategy or change OWNER_DISCORD_ID to transfer Player 1.

The reserved row must be excluded from future leaderboard listings until discord_id is non-null. Leaderboards themselves are not implemented. Existing cloud accounts receive new metadata on their next authenticated access without altering saved payloads, backups, spending, revisions or save/load cooldowns.

Names matching Player N (case/compatibility normalized) are reserved for that player's own ID, preventing another player from blocking a future registration's default. The current display name is separate from cloud_profiles.display_name, which retains the old provider label; future leaderboards must read player_profiles.name. Discord sign-in never replaces a chosen game name or resets its cooldown.

## Name change API

Authenticated same-origin POST `/api/cloud/profile`: `{ accountId, name }`. accountId must match the session; player IDs, name keys, avatar URLs and cooldown timestamps cannot be supplied. Bound SQL, the unique index and a conditional timestamp update protect concurrent requests. There is no owner exemption from the rolling 24-hour name limit. The first change is immediately available. Exact normalized same-name retry is a no-op; a casing change is a change. Validation, reserved/duplicate names and failed statements consume no cooldown. Names are rendered as plain escaped text; control characters and bidi overrides are rejected.

The response uses shared CloudInfo with playerId, displayName, avatarUrl and nextNameChangeAt, alongside existing cloud-save metadata. Only the authenticated player's metadata is exposed. Local/cloud gameplay snapshots do not contain profile fields, so restoring progress cannot change identity or unlock another rename.

## Settings presentation

Discord sign-in/out and profile controls live in Account Settings. Refresh Account and Sign Out sit beside the avatar/name in the account overview and wrap below it on narrow screens. Settings cards use the available width and content height, with scrolling owned by the main content area; General Settings contains the presentation/local-progress options. Successful/cancelled OAuth returns there; shared account state also supplies sidebar cloud controls without per-spin HTTP. Settings shows the avatar, name and Player ID, plus a blank New Name field with the exact availability placeholder. Disabled cooldown fields say “Wait a day before name changing again”; available fields say “Name change available.” Server checks remain authoritative if the client clock is wrong. A fresh Settings visit refreshes account metadata; late responses cannot undo newer profile/cooldown state. Profile request cancellation does not roll back an already committed server change; refresh reveals its actual result.

Sources: [players.ts](../../server/cloud/players.ts), [auth.ts](../../server/cloud/auth.ts), [profile migration](../../migrations/0002_player_profiles.sql), [shared rules](../../src/services/playerProfile.ts), [CloudInfo](../../src/services/cloudTypes.ts), [AccountSettings](../../src/ui/AccountSettings.tsx), [shared account provider](../../src/ui/CloudAccountProvider.tsx).

## Leaderboard publication

Discord-linked profiles with a stats report may now appear in the three public lifetime lists, using current game name/Player ID/avatar rather than cloud_profiles.display_name. The reserved unlinked row and profiles without reports are excluded. Canonical avatar URLs may contain the Discord provider ID; no separate account IDs, tokens, private payloads or cooldown fields are exposed. Reported lifetime totals live in leaderboard_stats and do not alter this profile/name contract. See LEADERBOARDS.md for the full API, ranking and refresh rules.

The explicitly confirmed pi reset erases gameplay/cloud saves and leaderboard stats while retaining Discord link/session, Player ID, name, avatar and name-change cooldown. progress_epoch belongs to progress lifecycle metadata, not player identity. No identity reallocation or profile deletion occurs. See PROGRESS_RESET.md.
