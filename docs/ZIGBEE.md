# Zigbee

## Device

| | |
|---|---|
| Role | Router (DC powered, strengthens the mesh) |
| Endpoint | 1, Home Automation profile, *Dimmable Light* (0x0101) |
| Manufacturer / model | `DOMCOM` / `DOMCOM-Dimmer` (Basic 0x0004 / 0x0005) |
| Power source | DC source (0x04) |
| Firmware version | Basic `swBuildId` (0x4000) and `dateCode` (0x0006) |
| Channels | 11–26 |
| Stack | Espressif esp-zigbee-lib 1.6.8 / esp-zboss-lib 1.6.4 |

### Server clusters

| Cluster | Attributes beyond the mandatory ones |
|---|---|
| Basic (0x0000) | manufacturer, model, `swBuildId`, `dateCode` |
| Identify (0x0003) | Trigger Effect, see [Effects](#effects) |
| Groups (0x0004) | |
| Scenes (0x0005) | not handled by the application yet |
| On/Off (0x0006) | `StartUpOnOff` (0x4003) |
| Level Control (0x0008) | `MinLevel` 1, `MaxLevel` 254, `Options`, `OnOffTransitionTime` (0x0010), `StartUpCurrentLevel` (0x4000) |
| DOMCOM settings (0xFC00) | see [Settings cluster](#settings-cluster-0xfc00) |

Client cluster: OTA Upgrade (0x0019), manufacturer code 0x131B, image type
0x4443; see [OTA.md](OTA.md).

## Zigbee2MQTT

Without anything extra, Zigbee2MQTT generates a definition from the
clusters ("Generated support") and exposes state, brightness, *power-on
behaviour*, identify, effects and link quality.

The external converter in [`extras/z2m/domcom_dimmer.js`](../extras/z2m/domcom_dimmer.js)
adds the device description and the [settings](#settings-cluster-0xfc00)
as configuration entities, which Home Assistant shows under the device's
*Configuration*:

| Entity | Unit | Range | Attribute |
|---|---|---|---|
| `minimum_output` | % | 0–25, step 0.01 | 0xFC00 / 0x0000 |
| `gamma` | | 1.0–4.0, step 0.1 | 0xFC00 / 0x0001 |
| `button_ramp_time` | s | 1–20, step 0.1 | 0xFC00 / 0x0002 |

### Installing the converter

1. Copy `extras/z2m/domcom_dimmer.js` into the `external_converters` folder
   of the Zigbee2MQTT data directory (next to `configuration.yaml`; create
   the folder if it does not exist).
2. Restart Zigbee2MQTT. The log lists the converter as loaded.
3. On the device page, *Reconfigure* (the yellow button). The device does
   not need to be paired again. *Reconfigure* reads the current settings so
   that they show up, and sets up the periodic reports (below). Do it again
   whenever the converter changes.

### Availability and periodic reports

Zigbee2MQTT considers a router alive while it hears from it; after 10
minutes of silence it pings it (one read, with no retry), and a ping that
does not get through marks it *offline* until the device talks again.
Without reports of its own the dimmer only talks when something changes,
so on a busy network one lost ping left it "offline" for hours while it
still answered commands (seen on 2026-12-19: a ping failed with
`Delivery failed` after more than 9 hours without a message from the
dimmer).

The converter therefore configures on/off and level to be reported at
least **every 5 minutes** (and at once on every change). That keeps the
device visibly alive, makes pings rarely needed and keeps the route to it
fresh; two small reports every 5 minutes are negligible traffic. Without
the converter, Zigbee2MQTT's generated definition sets up no periodic
reports.

Checked on the board (2026-12-19), after *Reconfigure*: with nobody
touching it, the dimmer reported on its own at 13:09:16 and 13:14:16
(`elapsed` ≈ 296 s), on/off and level a few seconds apart, and no ping
failed.

### Large networks: the stack's table sizes

The same afternoon the dimmer went unreachable for about 50 minutes and
then came back by itself, without restarting: first its own reports
stopped arriving, then even pings with route recovery failed. Espressif's
Zigbee SDK sizes a router's neighbor and routing tables from an expected
network size of **64** by default, and that network had 66 devices, 44 of
them routers.

Since 0.5.2 the firmware sizes them for **256** devices
(`DIMMER_ZB_NETWORK_SIZE`). ZBOSS keeps those tables in `zb_storage` and
does not migrate them to a different size, so the first boot of 0.5.2
(or of any version that changes the layout) **erases the stored network
once and the dimmer has to join again**: *Permit join* in Zigbee2MQTT.
It keeps its IEEE address, so Zigbee2MQTT keeps its name and settings;
the dimmer's own settings and state are not affected. With the new
diagnostics, a recurrence will show whether the dimmer restarted or the
network could not reach it.

Checked on the board (2026-12-19): 0.5.1 → 0.5.2 over the air with the
42.8 KB patch (7.6 minutes, 856 blocks); the dimmer restarted, erased its
stored network as intended and joined again under *Permit join* within
seconds, keeping its Zigbee2MQTT name. Zigbee2MQTT interviewed and
configured it by itself; the diagnostics read boot count 1, reset reason
`software`. Periodic reports resumed every ~5 minutes with no failed pings.
Two commands sent about 30 s after it rejoined failed with
`Delivery failed` while the new routes formed.

The uptime is read on demand (refresh it in Zigbee2MQTT or Home
Assistant); it is not reported periodically, to keep traffic down.

Written for Zigbee2MQTT 2.x and checked against zigbee-herdsman-converters
26.90.0 (the version in Zigbee2MQTT 2.13).

After flashing a new firmware, Zigbee2MQTT keeps showing the version it
read when the device was paired: it reads the Basic cluster only during the
interview. Use *Interview* on the device page (the cyan "i" button) to read
it again. It does not unpair the device. Checked: after *Interview* the
device page went from 0.1.0 to 0.2.1.

## Home Assistant (ZHA)

**Not tested on a real ZHA installation** (the author uses Zigbee2MQTT). It
was simulated with ZHA's own code (zha 2.4.3, zigpy 2.4.1): its entity
discovery, run on an endpoint shaped like the dimmer's, picks the **light**
entity, plus an identify button, firmware update, power-on behaviour
(select), start-up level and transition times (numbers). Some of those
numbers (on level, on/off transition times, default move rate) map to
attributes the firmware does not implement; ZHA normally hides them after
reading them as unsupported.

What ZHA does not get: the [settings cluster](#settings-cluster-0xfc00)
(minimum output, gamma, ramp). That needs a ZHA quirk, which does not exist
yet; the defaults work, and the values can still be set with Zigbee2MQTT
before moving the device, or with ZHA's *Manage Zigbee device* (cluster
0xFC00, attributes 0–2).

OTA from ZHA: see [OTA.md](OTA.md#home-assistant-zha).

If you use it with ZHA, please report how it went in an
[issue](https://github.com/charliejgallo/DOMCOM-Dimmer/issues).

## Behaviour

- **Pairing:** a device with no network searches on its own, with retries
  backing off up to 30 s. Use *Permit join* on the coordinator. The strip
  blinks twice when it joins.
- **On/off** uses the fade in `OnOffTransitionTime` (default 0.4 s).
- **Brightness:** transitions (`transition` in Zigbee2MQTT, the transition
  time of Move to Level) are run by the Zigbee stack, which steps
  `CurrentLevel` over the requested time; the firmware smooths each step over
  150 ms. Checked on the board: a 5 s transition fades smoothly.
- **Power-on behaviour** (`StartUpOnOff`): off, on, toggle or previous
  (default). `StartUpCurrentLevel`: minimum, previous (default) or a fixed
  level. Both are stored in flash; the state is saved 3 s after the last
  change.
- **Local buttons** update the attributes, so reports go out: Home Assistant
  follows changes made at the wall.

## Effects

Identify > *Trigger Effect* (ZCL 3.5.2.3.3), the variants for a non-colour
light:

| Effect | Id | What it does |
|---|---|---|
| `blink` | 0x00 | on 0.5 s, off 0.5 s, back to the state |
| `breathe` | 0x01 | up and down in 1 s, 15 times |
| `okay` | 0x02 | two flashes |
| `channel_change` | 0x0b | maximum 0.5 s, then minimum 7.5 s |
| `finish_effect` | 0xfe | ends breathe at the end of the current cycle; stops identify |
| `stop_effect` | 0xff | stops right away |

*Identify* (IdentifyTime) blinks the strip once a second while it lasts.
Effects never change the stored state: the output returns to it when they
end.

## Settings cluster (0xFC00)

A custom cluster, in the manufacturer-specific range, for settings that
have no standard attribute. Values are clamped to the range and stored in
flash.

| Attribute | Type | Meaning | Range | Default |
|---|---|---|---|---|
| 0x0000 | uint16 | Output at level 1, in units of 0.01 % (500 = 5 %) | 0–2500 | 500 |
| 0x0001 | uint8 | Gamma × 10 | 10–40 | 28 |
| 0x0002 | uint16 | Full ramp time while holding a button, ms | 1000–20000 | 4000 |

Read-only diagnostics (firmware 0.5.2 and later; the converter shows them
as *Boot count*, *Last reset reason* and *Uptime*):

| Attribute | Type | Meaning |
|---|---|---|
| 0x0010 | uint16 | power-ups since the first boot |
| 0x0011 | uint8 | reason of the last start, `esp_reset_reason()` (1 power-on, 3 software, 4 panic, 5–7 watchdogs, 9 brownout…) |
| 0x0012 | uint32 | seconds since the last start, updated every minute |

Output curve:

```
output = min + (1 − min) · ((level − 1) / 253) ^ gamma
```

With the [external converter](#installing-the-converter) they are regular
settings in Zigbee2MQTT and Home Assistant. Without it, write them from
Zigbee2MQTT: device page → *Dev console* → endpoint `1`, cluster `64512`
(0xFC00), the attribute id, the raw value, *Write*. No manufacturer code is
needed.

How to pick the minimum: set brightness to 1 (the lowest the slider allows)
and raise the minimum until the strip just glows. On the legacy board that
is ~500; see [HARDWARE.md](HARDWARE.md#dead-zone-below-5--duty).

## Leaving the network

- **Hold the board's BOOT button for 10 s.** The strip blinks three times,
  the device erases its Zigbee storage, restarts and searches for a network.
- **Remove it from Zigbee2MQTT** (*Remove*, without *force*): the
  coordinator sends a leave and the device resets itself the same way.

The external button never resets the device: anyone holding it to dim must
not take the light off the network. The power-cycle reset that existed up to
v0.2.0 was removed for the same reason.
