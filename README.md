# SC — Star Citizen Telemetry App Project

## Overview

SC is a planned native Android companion application for Star Citizen that extends the game's cockpit onto external tablets using the official Star Citizen telemetry API introduced in Alpha 5.0.

The primary use case is a two-tablet setup alongside a gaming PC:

- **Tablet 1 — Telemetry:** A dedicated, read-only display of live ship and player information.
- **Tablet 2 — Interactive:** A touchscreen panel that sends supported game commands and reflects the game's current state. Flight Interactive is the cockpit mode; a separate FPS Interactive mode for on-foot and EVA use is under design.

Both tablets will run the same Android application and connect independently to the Star Citizen game client over the local network.

## Functional scope

### Telemetry display

The application will provide configurable, real-time instrument panels for information exposed by the telemetry API, potentially including:

- Ship identification, velocity, flight mode, and G-force
- Shield strength, including individual shield faces where available
- Hydrogen and quantum fuel
- Thruster boost reserves
- Weapon, capacitor, and countermeasure status
- Ship power status and system warnings
- Quantum travel status and destination
- Player health, oxygen, hunger, thirst, and location
- Optional client and server performance statistics

The display may reflect the player's current situation, such as piloting a ship or being on foot, but persistent player-status fields must remain in their fixed screen positions. Unsupported or unavailable readings should be clearly indicated rather than presented as live data.

#### Persistent player-status panel

The read-only telemetry screen must continuously show the following player information whenever a local player exists, including while on foot, in EVA, or piloting a ship. Ship-specific data must not replace this panel.

| Requirement | Display | SDK 5.0 availability |
| --- | --- | --- |
| Health | Prominent health gauge | Supported — `actor.vitals.health` |
| Blood chemistry | Blood oxygen saturation prominently displayed; other chemical levels if available | Oxygen supported — `actor.vitals.oxygen`. Intoxication severity is exposed, but not a full blood-chemistry panel or drug concentrations. |
| Heart rate | Beats per minute (BPM) | Supported — `actor.vitals.heart_rate` |
| Helmet status | Prominent animated helmet illustration with an unmistakable HELMET ON / HELMET OFF / HELMET STATUS UNKNOWN label; no indication of where a removed helmet is stored | High-priority requirement; helmet wear state is not exposed by the currently documented player telemetry schema. Display UNKNOWN until a reliable source is available. |
| Hunger and thirst | Separate food and hydration gauges | Supported — `actor.vitals.hunger` and `actor.vitals.thirst` |
| Body temperature | Current core body temperature in degrees Celsius (optional Fahrenheit conversion) | Supported — `actor.vitals.body_temperature` |
| Location | Most specific available named location → planet, moon, or station as appropriate → star system | Supported where exposed — `actor.state.location.hierarchy`. Reverse the reported hierarchy for display; do not invent unavailable locations. |

Proposed landscape layout: a persistent location header, a compact vitals column, a prominent helmet-status indicator, and a tracked-mission panel. Omit sicknesses and personal weapons from the read-only display because the documented telemetry API does not expose those data. The exact allocation of screen space remains open pending the design of the remaining telemetry panels.

**Helmet status — high priority:** Use three clear states: **HELMET ON** (green; helmet worn on the illustrated head), **HELMET OFF** (red; uncovered head), and **HELMET STATUS UNKNOWN** (amber; neutral helmet/question-mark graphic). Animate the helmet being lowered onto the head when confirmed worn, and lifted off the head when confirmed removed; the helmet disappears from the frame rather than depicting its storage location. Immediately update the status label and warning color on confirmed state change, without waiting for the animation. Keep the head/indicator position and dimensions fixed, play the animation once per independently confirmed ON/OFF transition, respect reduced motion, and use an immediate static unknown graphic when data is missing/stale/disconnected. Where the removed helmet is held or stored is out of scope for now and may be reconsidered if telemetry becomes available. Do not infer helmet wear state from oxygen saturation, environmental conditions, or a previously issued helmet action. The SDK exposes `actor.environment.breathable_atmosphere`, which provides a separate atmosphere warning, but cannot establish helmet wear state. Implement the graphic/UNKNOWN state first; validate a reliable future helmet source before enabling live ON/OFF animations.

**Tracked mission panel:** Display the currently tracked contract's title and current visible HUD objective whenever available, with optional completed/total visible objectives, contract giver, and time remaining when a deadline is supplied. Show NO TRACKED MISSION when no contract is tracked. The SDK exposes `actor.state.tracked_contract.details` with `title`, `giver_name`, `current_objective.text`, `objectives_completed`, `objectives_total`, and optional `ends_at_unix_ms`. Contract details are sent once per revision, so retain the latest details for the current tracked contract between updates; reset when tracking changes, the contract is no longer tracked, or the session disconnects. Only the current visible objective is exposed, not the full objective list.

When data is unavailable, disconnected, or stale, explicitly indicate that state rather than displaying zero values, implying a healthy condition, or showing unverified equipment as live data.

API references: [ActorVitals](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/actorvitals/), [ActorFrame](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/actorframe/), [ActorLocation](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/actorlocation/), [ActorEnvironment](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/actorenvironment/), [ActorContract](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/actorcontract/), [ContractDetails](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/contractdetails/), and [ContractObjective](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/contractobjective/).

#### Display priority and environmental telemetry

Arrange the read-only screen by potential impact on the player, with the greatest screen space reserved for immediate survival threats. Proposed default allocation for the landscape player view is approximately 50–55% survival, 30–35% operational, and 10–15% contextual information. **Fixed-position layout:** every field retains its assigned location, dimensions, and reading order regardless of changing values, warning severity, player activity, missing data, or mission state. Empty or unavailable fields retain their space rather than collapsing. Layout changes occur only through deliberate configuration, not automatically during gameplay.

| Priority | Information | Default presentation |
| --- | --- | --- |
| 1 — Critical survival | Helmet on/off/unknown; breathable atmosphere; health; blood oxygen; core body temperature; external temperature; ambient radiation rate; atmospheric pressure | Large, high-contrast, instantly readable indicators. Give helmet state, health and oxygen the strongest emphasis. Keep environmental readings together. |
| 2 — Operational / affects the player | Heart rate; hunger; hydration; intoxication severity; CrimeStat; armistice-zone status; tracked mission title, current objective, objective progress and countdown when applicable | Medium-sized gauges and a dedicated mission panel. |
| 3 — Context / nice to know | Named location hierarchy; estimated local daylight/night state and remaining duration; local gravity; server FPS | Compact persistent header or footer. |

A metric in a lower tier may become urgent: for example, near-depleted food or hydration or an overdose must be highlighted in its existing location when validated game-state thresholds are available. Change color, icon, severity label, or border within the fixed field; do not automatically move, resize, hide, reorder, or duplicate fields. Use explicit labels and symbols in addition to color. Do not guess danger thresholds from real-world medicine or physics; validate against Star Citizen behavior and the target SDK.

Additional supported fields:

- External temperature: `actor.environment.external_temperature` (°C).
- Ambient radiation rate: `actor.environment.ambient_radiation_rate`; validate the game's units and scale before labeling or applying thresholds.
- Atmospheric pressure: `actor.vitals.pressure` (atm).
- Local gravity: `actor.vitals.gravity` (G).
- **Estimated local light:** When the player is within a planet or moon atmosphere and the required inputs are available, estimate DAY/NIGHT and the approximate time remaining until the next transition from the server-synchronized game clock, celestial-body rotation/day-cycle data, and the player's surface position. Label the result **ESTIMATED**; never present it as direct telemetry. The current documented SDK does not provide a day/night flag, solar angle, daylight duration, or player coordinates, so show UNKNOWN until those inputs are available or a validated position source is added. Do not display a countdown when its uncertainty is too large.
- CrimeStat: `actor.state.crime_stat`.
- Armistice-zone status: `actor.state.location.armistice_zone`.
- Server FPS: `game.debug.server.fps` (only when telemetry debug information is enabled and the server reports the statistic).

Latency and aUEC balance are explicitly outside the read-only display scope. The unavailable sickness and personal-weapons fields remain omitted. The high-priority helmet indicator remains a design requirement but must indicate UNKNOWN unless a reliable helmet status source becomes available.

References: [ServerPerformance](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/serverperformance/) and [GameDebugInfo](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/gamedebuginfo/).

### Flight Interactive

The application will provide configurable touchscreen buttons for game actions exposed by the official telemetry API. Potential categories include:

- Ship power and systems
- Flight modes and flight assistance
- Landing gear and landing-related controls
- Combat systems
- Doors and lights
- Quantum travel

Where corresponding telemetry is available, buttons will visually reflect the actual in-game state, including changes made using the keyboard, joystick, or other controls. Each button will invoke an explicitly selected, supported game action or one deliberately configured ordinary keyboard binding; the application will not automate gameplay.

#### Flight Interactive cockpit layout

Combine read-only ship information with clickable controls. Use three visual element types: read-only instruments, momentary command buttons, and state-aware buttons/toggles. Preserve consistent positions and color conventions, with visually distinct controls and instruments. The primary cockpit page should prioritize frequently used ship controls; additional specialized pages may be designed later.

- **Ship context:** controlled vehicle's name/type, current seat/role where reported, hydrogen and quantum fuel, and other selected flight readings. The current SDK reports vehicle data while controlling a vehicle, not necessarily merely while physically aboard.
- **Landing and access controls:** hail ATC; landing gear; VTOL; exterior doors and lights; door locking and Port Lock (lock/unlock vehicle item ports, separate from door locks). Validate the availability of each action in the running game's `ListTriggerableActions` response. Door state is exposed; Port Lock state and ATC clearance state are not documented as live fields. Port Lock is a known game control, but its availability and effectiveness through the current live telemetry action API must be tested. Keep it without a purported live lock state; if the telemetry action cannot be verified, offer a configured keyboard binding only when a supported input transport is available. Never treat a sent hail request as confirmed clearance.
- **Flight controls:** coupled mode, cruise, G-Safe, ESP, speed limiter, quantum drive, and other supported actions. Master Mode is excluded from both the controls and status indicators because the player controls it with the joystick and monitors it on the game HUD.
- **Power controls:** supported system on/off toggles only; no power-pip allocation panel. Commands must be explicitly user-triggered, not automated, and state indicators must follow independently reported telemetry.

#### Hull and shield status — high priority

A prominent, permanently positioned defensive-status panel must display hull/vehicle health, overall shield health, and each available shield facing using readily distinguishable state-dependent colors and explicit values.

- The current SDK provides normalized aggregate vehicle health (`vehicle.state.health`) and overall shield strength (`vehicle.state.shields.level`), not exact current/max hull or shield hit points. Display live percentages; expose accurate absolute hit-point values only if the game later supplies reliable current and maximum values. Do not derive exact points from static ship specifications or pretend nominal values reflect the actual loadout.
- Display each available shield face (`vehicle.state.shields.faces`) with directional labels and a graphical representation. Published layouts can contain one bubble, front/back, or four quadrants in Front, Back, Left, Right order. Preserve an identifiable defensive-panel footprint and never invent faces that are not present.
- Replace the central ship silhouette with three stacked numeric readouts: hull/vehicle health, hydrogen fuel (`vehicle.state.flight.instruments.hydrogen_fuel`), and quantum fuel (`vehicle.state.flight.instruments.quantum_fuel`). The documented fields are normalized values; render percentages and use absolute hull points only if authoritative current/max points become available. Display overall shield strength above or adjacent to the facing graphic.
- Update colors and values in place based on verified game-state data; explicitly distinguish stale, unavailable, and unsupported data.

#### Adjacent cockpit controls

Use the space formerly proposed for power allocation to display the fixed-position clickable command buttons and state-aware toggles described above. Since the SDK does not expose actual current power-pip allocations and adjustment actions are unconfirmed, omit the pip panel entirely from this design. The supported system power on/off toggles may remain. Do not simulate or infer allocation values.

##### Graphical button states

Use distinctive, purpose-specific icons to make controls visually distinguishable at a glance. Icons must change shape or orientation to depict actual telemetry-confirmed state when appropriate, with color reinforcing the state rather than being the sole signal. Graphical buttons must be icon-only; do not include visible button text or state labels. Text-based buttons may retain labels where no suitable graphical metaphor has been selected. Button positions and footprints stay fixed.

| Control | Graphical treatment |
| --- | --- |
| Hail ATC | Radio icon at rest; change to an illuminated transmitting-radio icon with broadcast waves while the user's finger is pressing it, and restore the resting icon on release/cancel. Issue a single supported ATC command per completed tap, not repeated commands while held. This is local press feedback, not confirmation of transmission or ATC clearance. |
| Landing gear | Depict a recognizable landing gear assembly, not just a circle: a fixed airframe mounting plate and hinge, an articulated support brace, telescoping shock strut, axle fork, and tire with a visible hub and tread. Rotate the assembly horizontally into the gear bay for [UP (retracted)](assets/icons/landing-gear-up.svg), or vertically downward for [DOWN (deployed)](assets/icons/landing-gear-down.svg). Keep the button icon-only, and show a distinct graphical transition when deploying/retracting. |
| VTOL | Engine/nozzle with exhaust directed horizontally in normal flight and vertically downward in VTOL mode; show an explicit graphical transitioning state when moving between orientations. |
| Exterior doors | A pair of exterior doors visibly closed together or opened apart. |
| Door locks | Closed-shackle padlock for LOCKED; visibly open shackle for UNLOCKED. |
| Exterior lights | Flashlight icon without rays for OFF; illuminated flashlight with visible outward rays for ON. |

Provide distinct unknown or unavailable icon variants (for example, a gray icon with a question mark or disabled symbol) when the current state is not reliably reported or the control is not supported. Maintain accessible descriptions for assistive technology without displaying button text. Use independently received telemetry for state-aware icons, not optimistic changes based solely on the last button press.

References: [VehicleState](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/vehiclestate/), [VehicleShields](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/vehicleshields/), [VehiclePowerState](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/vehiclepowerstate/), and [Telemetry service](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/telemetry/).

### Animated graphical controls

Use short, purposeful animations without changing the size or position of any control. Deliver the requested action immediately upon a completed deliberate tap; do not wait for an animation. Animate sustained state changes only from independently confirmed incoming telemetry, regardless of whether the change originated on the tablet, keyboard or joystick. For reported deployment/retraction transitions, a distinct intermediate icon pose denotes an in-progress state; it is not a measurement of percentage deployed unless the game provides actual progress. Settle at the reported final state. Where state is unknown or unavailable (including stale/disconnected telemetry), stop state animation, remove confirmed-state styling, and show the unknown/disabled variant. Do not optimistically flip a state after sending a command.

| Control | Animation |
| --- | --- |
| Landing gear | Rotate the detailed gear assembly around its hinge from horizontally retracted to vertically deployed or vice versa; animate to a distinct intermediate orientation while deployment/retraction is reported. |
| VTOL | Rotate the engine and exhaust direction 90 degrees between horizontal thrust and downward thrust; distinguish reported transitions. |
| Exterior doors | Slide the two door panels apart/together when the reported door state changes. |
| Door locks | Move the padlock shackle between closed and open based on reported lock state. |
| Exterior lights | Gradually fade flashlight rays in/out based on independently confirmed vehicle lights state. |
| Hail ATC | Illuminate the radio and animate outward transmission waves only while pressed; restore immediately on release/cancel. This is press feedback only; send at most one action per completed tap, not while held. |
| Personal flashlight (FPS) | Illuminate/fade the rays during local press feedback, return to resting graphic on release/cancel, and retain an explicit unknown state; personal flashlight state is not documented. |
| Wipe visor (FPS) | One gloved-hand sweep across the visor after a completed deliberate tap; return to rest automatically. It acknowledges the requested wipe, not confirmed visor state. |

Honor reduced-motion accessibility preferences by substituting immediate final poses/press illumination for motion. Do not run continuous decorative animations or repeat game commands while held. Cancellation, loss of connection or unavailable actions must stop local animation appropriately and never queue/replay commands. Preserve a visible state cue independent of color, including in reduced-motion mode.

An executable, self-contained [animation prototype](https://github.com/JeffStallard/SC/blob/main/assets/previews/animated-controls.html) with **simulated telemetry only** and an accompanying [interaction test](https://github.com/JeffStallard/SC/blob/main/assets/previews/test-animated-controls.cjs) are checked into the repository. The prototype includes a mock incoming-state renderer, simulated external changes and disconnection, and demonstrates the agreed graphics without contacting the game. The initial motion durations are prototype choices (roughly 220–360 ms for confirmed icon transitions and a 650 ms visor sweep), not promises of the real game's component transition duration. The native Android app scaffold is still pending issue #5; these animations must be integrated into the actual UI when implementing #3 and #4, and validated on both tablets.

### FPS Interactive — design in progress

Provide the following five requested actions for on-foot and EVA gameplay, in fixed, individually accessible button positions. The read-only player dashboard remains independent. These are requested design requirements, subject to verification in the live game; do not imply that all five commands are currently usable.

| Requested action | Current API evidence and behavior |
| --- | --- |
| Toggle Helmet | `toggleEquipHelmet` is reported in a community-captured 5.0 LIVE action catalog. Validate that the official action RPC accepts it in applicable contexts. The actor telemetry schema does not establish helmet placement; do not infer ON/OFF from issuing the command. |
| Change Fire Mode (Select Fire / Cycle Fire Mode) | Cycle the currently equipped FPS weapon between its available firing modes (e.g., semi-automatic, burst, and full automatic). This is the in-game Change Fire Mode binding, not the ship master mode or staggered-fire setting. No matching command was identified in the captured 5.0 LIVE action catalog; CIG limits the official action catalog to non-combat actions. No personal weapon fire-mode state is documented. Validate runtime availability; offer a configured ordinary keyboard binding as a fallback if permitted and compatible. No state is inferred from the keystroke. |
| Activate Flashlight | `toggle_flashlight` appears in the captured action catalog. Treat as an on/off command; validate in the live game. No confirmed personal flashlight state is exposed by the documented actor schema. |
| Equip MedPen | The player requests the action normally bound to keyboard **4**, which equips a MedPen without administering it. The precise internal key-binding name is unverified; searches of the captured LIVE API action catalog for medical, MedPen, consumable/selection and gadget terms did not identify a matching player action (mining consumables are unrelated). Verify against the target client's action list and key bindings; provide the configurable ordinary keyboard mapping as a fallback if permitted and compatible. |
| Wipe Visor | `visor_wipe` appears in the captured action catalog. Momentary, one command per completed tap. |

Discover supported commands using `ListTriggerableActions`; verify identifiers, availability and effectiveness with the target build. Offer a configurable keyboard fallback for unavailable action API commands; keep the buttons disabled in their assigned positions when neither input method is usable. For actions without independently confirmed resulting state, use momentary press feedback rather than claiming an ON/OFF state. Keep the manual Flight Interactive switch in the common header. Detailed graphical layout and implementation remain pending; requirements and acceptance criteria are tracked in [enhancement issue #4](https://github.com/JeffStallard/SC/issues/4).

References: [Official telemetry action documentation](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/telemetry/), [community-captured LIVE action catalog (build 13468618)](https://github.com/Sokren/sc-telemetry-deck/blob/main/schema/actions.json), and [project telemetry inventory](https://github.com/JeffStallard/SC/issues/2).

### Configurable keyboard fallback for interactive buttons

For any requested button in Flight Interactive or FPS Interactive whose game action is not exposed or supported by the official action API, provide an optional **user-configurable key binding**. Allow a single key or simultaneous key combination (for example B, 4, or Alt+H) matching the player's existing Star Citizen bindings. The user can edit or clear the mapping per button in a settings/configuration screen. Store the mapping independently of the fixed cockpit layout.

- Prefer a verified, supported native telemetry action where available. For a button without one, offer Keyboard mapping as a separately configured input method. If neither method is usable, keep its button disabled in its assigned location.
- A completed deliberate tap sends exactly one bound key/chord through normal supported keyboard input; release the keys and provide local press feedback. Do not automate responses, send sequences/macros, repeat while held, simulate combat input beyond a user's single mapped keypress, or send both the RPC and a keystroke for one tap. Do not automatically fall back after a failed RPC, filtered/rate-limited action, or ambiguous result, which could duplicate the action or defeat game restrictions.
- A mapped keyboard action is separate from the telemetry API; it does not create new telemetry. For example, FPS Change Fire Mode (commonly B) and Equip MedPen (commonly 4) can be assigned if the game accepts ordinary keyboard input; do not display an unverified fire mode, item state, or other game state. Confirm current bindings in the player's game settings.
- Prefer a normal paired Bluetooth HID keyboard-device connection from the tablet to the PC, if the Fire HD 10 (11th gen) and Windows support it. Android exposes a Bluetooth HID Device API, but actual Fire OS device/profile support must be tested. If that approach is unavailable, assess an optional authenticated local Windows keyboard-input receiver using only supported, ordinary OS input mechanisms; require compatibility and authorization review with the game's rules and anti-cheat before use. Do not bypass game protections, inject into the game process, or attempt to evade input filtering. If an input transport is not allowed or fails compatibility testing, leave affected controls unavailable.
- Restrict the input connection to the user's paired/trusted PC; require deliberate configuration, avoid remote internet access, and never queue or replay old actions. If disconnected, unpaired, or otherwise unusable, visibly disable mapped controls while preserving their places. Keep the read-only tablet unaffected.

References: [Android Bluetooth HID Device API](https://developer.android.com/reference/android/bluetooth/BluetoothHidDevice), [Windows standard input API](https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-sendinput), [CIG Easy Anti-Cheat guidance](https://support.robertsspaceindustries.com/hc/en-us/articles/4412282759191-Easy-Anti-Cheat). Keyboard-input compatibility is not yet verified on the target devices or game build.

### Application modes

A single installable APK will support independently configurable display modes. Flight Interactive is the cockpit-control mode; FPS Interactive is a proposed separate mode whose design is not yet finalized:

| Mode | Purpose |
| --- | --- |
| Telemetry | Read-only instrument dashboard |
| Flight Interactive | Interactive ship cockpit panel: defensive status, fuel, and supported flight/system controls |
| FPS Interactive (proposed) | Interactive panel for on-foot and EVA actions; initial requested control set defined above, pending live validation and layout design |
| Combined | Live instruments and controls on one device |

**Manual mode switch:** Both Flight Interactive and FPS Interactive must include a persistent, clearly labeled mode-switch button in the same fixed location in the header. Label the button with the destination mode (FPS Interactive on the Flight screen; Flight Interactive on the FPS screen). A tap changes only the tablet's display mode, never triggers a game action. The player can manually choose either screen regardless of current locomotion or seat state. The manually selected mode must remain selected until the player switches again or explicitly re-enables an optional automatic mode-selection setting, if implemented. Maintain each mode's fixed layout and disable unavailable game controls in the current context. This switch does not affect the independent read-only tablet.

The interface will prioritize landscape tablets, legibility at a glance, large touch targets, and customizable layouts. Ship-specific profiles may be added for different cockpit configurations.

## Proposed architecture

```mermaid
flowchart TD
    PC["Gaming PC — Star Citizen"]
    API["Official local telemetry service<br/>gRPC · TCP port 2942"]
    T1["Android tablet 1<br/>Live telemetry dashboard"]
    T2["Android tablet 2<br/>Flight Interactive / future FPS Interactive"]
    PC <--> API
    API --> T1
    API <--> T2
```

- **Platform:** Native Android application, with Kotlin as the proposed implementation language.
- **Integration:** CIG's official Star Citizen SDK, Protocol Buffers definitions, and gRPC telemetry service.
- **Connection:** The gaming PC's local network address, telemetry port, and game-generated passphrase.
- **Communication:** Direct connections from each tablet to the game client for telemetry and supported actions. A separate optional keyboard-input connection is required for mapped commands (prefer Bluetooth HID; an optional local PC receiver may be assessed if necessary). No cloud service is planned.
- **Configuration:** Each tablet maintains its own display mode, layout, and connection settings.
- **Security:** Restrict the unencrypted telemetry connection to trusted local networks, do not expose the port to the internet, and keep passphrases out of source control and logs. Game Telemetry Actions must be enabled in-game to use supported controls.

The precise data fields and available actions will be validated against the SDK for the target Star Citizen release. Compatibility may require updates following game patches.

## Development roadmap

| Milestone | Scope |
| --- | --- |
| 1. Foundation | Establish the Android project, SDK integration, connection settings, authentication, and basic telemetry streaming. Validate using the SDK mock server and a running game client. |
| 2. Telemetry dashboard | Implement live ship and player instruments, connection status, and unavailable-data handling. |
| 3. Flight Interactive | Implement supported cockpit actions, state-aware buttons, action-result handling, defensive-status instruments and the shared manual keyboard-mapping fallback (subject to input compatibility validation). FPS Interactive is tracked separately in [issue #4](https://github.com/JeffStallard/SC/issues/4). |
| 4. Customization | Add configurable layouts, device modes, and ship-specific profiles. |
| 5. Release | Build and test the APK, provide setup documentation, and publish installable releases. |

## Project management

Development will be managed through this GitHub repository using:

- **Issues** for requirements, enhancements, defects, and development tasks.
- **Milestones and Projects** for roadmap and progress tracking.
- **Branches and pull requests** for reviewed, incremental changes.
- **GitHub Actions** for planned automated builds and tests.
- **GitHub Releases** for distributing Android APKs and release notes.

## Project resources

- [Official Star Citizen SDK documentation](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/)
- [Official Star Citizen telemetry API](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/telemetry/)
- [CIG open-source SDK repository](https://github.com/cig-oss/starcitizen-sdk)

## Status

**Planning and requirements.** Application development and device testing have not yet begun.

This is an unofficial companion application project. It is not affiliated with or endorsed by Cloud Imperium Games.
