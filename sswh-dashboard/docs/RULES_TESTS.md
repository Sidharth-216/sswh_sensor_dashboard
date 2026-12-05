# Realtime Database Rules Playground checks

Run these checks against a non-production Firebase project before deployment.
Set up `users/{uid}/role` and `deviceRegistry/{deviceId}` fixtures for the
viewer, admin, and device accounts.

1. Unauthenticated read of `devices/sswh-001/latest` is denied.
2. Authenticated viewer with `users/{uid}/role = "viewer"` can read the device.
3. Viewer write to `devices/sswh-001/latest` is denied.
4. Device account registered at `deviceRegistry/sswh-001` can write a valid
   `latest` object.
5. Viewer write to `devices/sswh-001/commands` is denied.
6. Admin can write a valid command containing a numeric `seq` and allowed
   fields such as `mode`, `pump1`, `sensorsEnabled.ph`, `ts`, and `updatedBy`.
7. Admin write with an unknown `commands/foo` key is denied.
8. Registered device account can write a valid
   `devices/sswh-001/commandAck` object.
9. Admin write to `devices/sswh-001/commandAck` is denied.
   These are a manual checklist; Firebase Rules Emulator tests have not been
   added or run.
