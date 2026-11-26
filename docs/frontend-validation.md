# Frontend Validation

Validated on 2026-11-26 using Node.js 22.23.5 on Windows.

## Results

| Check             | Result            | Evidence                                                                                                               |
| ----------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Production build  | PASS, exit code 0 | Angular strict TypeScript/template compilation; no warnings                                                            |
| Preview startup   | PASS              | Angular dev server at http://127.0.0.1:4200                                                                            |
| Browser workflows | PASS, exit code 0 | 22 passed, 0 failed, 0 skipped; desktop and iPhone-sized Chromium                                                      |
| Rendering         | PASS              | Canvas pixel checks, direct node selection, overview screenshots, rendered icons, no document-wide horizontal overflow |

## Workflow Coverage

1. Plan a network; reject overlaps, unaligned CIDRs, and out-of-pool ranges; search and read back its planned status and `none` egress; verify refresh resets the change.
2. Combine search, status, and provider filters; recover from an empty result.
3. Export JSON containing networks from the selected Fabric only.
4. Approve a single-policy firewall request without applying rules; prevent a second approval.
5. Reject a firewall request and verify its tracked state.
6. Switch Fabrics and verify isolated network inventories and notifications.
7. Navigate using the desktop/mobile sidebar; open private DNS and profile views; verify icons and absence of page errors.
8. Trap keyboard focus in the create dialog; close with Escape and restore focus to its trigger.
9. Open contextual actions for networks and tunnels, review drift details, and navigate to the correct resource list.
10. Zoom, fit the map, highlight relationships, verify popup viewport bounds, and isolate diagram objects when switching Fabrics.
11. Verify that graph pixels are painted and clicking a rendered network node opens its own action popup and details.

## Scope and Gaps

- This validates an in-memory frontend mock, not a migrated application or a live quark-core integration.
- Authentication failures are not applicable: there is no authentication implementation or credential entry.
- Database persistence, provider calls, and rule application are deliberately absent. Refresh resetting fixture state is tested instead of durable storage.
- No server-side integration tier or Docker infrastructure is needed for this mock.
- Mobile coverage uses Chromium device emulation, not physical devices or Safari/WebKit.
- The mobile read-back workflow uses search to find the newly created network; direct tapping of a newly appended off-screen row is not covered.
- The map includes all objects represented in the selected Fabric's fixtures; subnet and DNS record details remain aggregate counts. Graph relationships come from mock fixtures, not live infrastructure.
- Automated checks do not constitute a complete accessibility audit or exhaustive domain validation.

Run the checks again with `npm run build` and `npm test`. Playwright saves failure traces/screenshots and overview screenshots under the ignored `test-results/` directory.
