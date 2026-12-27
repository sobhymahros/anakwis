# Account + sync (first slice) — design notes

## Identity
- One account = one phone number, in E.164 (`+20...`), plus a display name the user types.
- The number is only trusted after an SMS code is confirmed. Nothing is written to the server before that.
- Firebase Authentication (phone provider) issues the uid; the phone number is the login and the uid is what every record is keyed to.

## Data model (Firestore)
- `users/{uid}` -> `{ name, phone, createdAt, updatedAt, schema: 1 }`
- `users/{uid}/state/current` -> `{ ownerUid, updatedAt, schema: 1, state: { meds[], choices{}, readings[], savedAt } }`
- One document per account, same shape as the local blob in `src/store.ts`, so the app does not need two models.
- Health fields (meds, readings, choices) are encrypted on the device before the write (AES-GCM with a key derived from the account, stored per device) so the database only holds ciphertext for the medical part. `name` and `phone` stay readable so the account can be supported.

## Rules (draft, not deployed)
```
match /users/{uid} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
  match /state/{doc} {
    allow read, write: if request.auth != null && request.auth.uid == uid;
  }
}
```
No public reads, no listing, no cross-user access. A follower role is a later slice and will be a separate collection with an explicit invite.

## Offline
- The app keeps reading and writing the local blob exactly as today.
- Writes go to a queue; the queue drains on app start, on reconnect, and after any change settles (2 s debounce).
- If the server is unreachable, nothing blocks: the screens never wait on the network.

## Merge
- Snapshot level, last write wins, by `updatedAt`/`savedAt` timestamps (`src/sync/sync.ts`).
- One patient, one phone, one web tab: this is enough. Field level merge is not worth the bugs yet.

## Migration of existing local data
- On first successful sign-in, the local blob is uploaded as the first snapshot, so nothing is lost and nothing is retyped.
- If the account already has a newer snapshot, it is adopted instead and the local one is kept as a backup copy under a separate key.

## What this changes for Play
- Data safety becomes: collects name, phone number, health info; encrypted in transit; users can request deletion in the app.
- Privacy policy must say where the data is stored (outside Egypt), who can read it (the account owner only, in this slice), and how to delete it.
- Both documents are written only after the backend is real, and their exact wording goes to the parent before it goes near the Play Console.

## Status
- Built: `src/sync/*` (client interface, mock client, merge), `src/screens/SignIn.tsx`, web-preview route `?screen=signin`.
- Blocked: real SMS codes need Firebase Blaze (billing instrument). Until then the client stays on the local mock and the shipped app has no account screen at all.
