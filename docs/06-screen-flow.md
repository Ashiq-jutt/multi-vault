# Screen Flow

```
Launch
 └─ SplashGate ─ has token? ── no ──► Onboarding (3 slides, platform-specific copy)
                                        └─► Welcome ─► SignUp / SignIn ─► MFA? ─┐
                    yes                                                          │
                     └─► AppLockGate (PIN / biometric, if enabled) ◄─────────────┘
                            └─► MainTabs
```

## Main tabs

| Tab | Screen | Purpose |
| --- | ------ | ------- |
| Vault | `DashboardScreen` | Grid/list of instances, spaces rail, recents, favourites |
| Spaces | `SpacesScreen` | Manage and reorder spaces, per-space instance counts |
| Activity | `ActivityScreen` | Filterable timeline of MultiVault events |
| Settings | `SettingsScreen` | Profile, security, devices, sync, backup, plan |

A centre FAB opens the **Create Instance** flow from any tab.

## Create Instance (bottom-sheet wizard, 5 steps)

```
1 Service      grid of catalog services + "Custom website"
               each card shows its isolation badge and limitation note
2 Identity     instance label, account label, icon, accent colour
3 Space        pick or create a space
4 Configure    privacy (private / biometric / clear-on-exit), user-agent,
               desktop mode, notifications, auto-delete
5 Review       summary + honest "what this can and cannot do" panel → Create
```

Step 1 refuses nothing silently: choosing a `HANDOFF_ONLY` service shows exactly what
will happen on launch before the user commits.

## Instance lifecycle

```
Card tap ──► lock gates ──► InstanceRuntimeScreen (isolated WebView)
                              ├─ top bar: label, connection state, reload, share
                              ├─ bottom bar: back/forward, home, quick-switch
                              └─ overflow: settings, clear session, open external

Long press / swipe ──► InstanceActionSheet
   Launch · Rename · Change icon · Move to space · Duplicate · Favourite
   Lock · Hide · Share · Archive · Clear session data · Delete (confirm)
```

## Fast switcher

Long-press the tab bar or pull down on the dashboard → `QuickSwitchSheet`:
recents rail, favourites rail, live search, one-tap launch. Target: < 300 ms from
gesture to a warm instance.

## Security Center

```
SecurityScreen
 ├─ Security score (0–100) with concrete "improve this" actions
 ├─ App lock: PIN, biometric, auto-lock timing, lock on background
 ├─ MultiVault account: password, MFA enrolment, recovery codes
 ├─ Devices → DeviceListScreen → DeviceDetailScreen (revoke)
 ├─ Sessions → recent sign-ins
 ├─ Encrypted sync (opt-in) → passphrase setup with recovery warning
 └─ Privacy: screenshot protection, analytics opt-out, data export, delete account
```

## States every screen implements

Skeleton loading · empty · error-with-retry · offline banner · optimistic mutation
with rollback · destructive confirmation. These are components in
`design-system/`, not per-screen re-implementations.
