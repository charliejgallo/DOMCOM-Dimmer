# Changelog

## 0.5.2 — 2026-12-19

- **Zigbee tables sized for 256 devices** (`DIMMER_ZB_NETWORK_SIZE`; the
  SDK default was 64). In a 66-device network with 44 routers the dimmer
  lost its routes and stayed unreachable for about 50 minutes without
  restarting. **Updating to 0.5.2 erases the stored network once: the
  dimmer has to join again** (*Permit join*; Zigbee2MQTT keeps its name and
  settings, the dimmer keeps its own).
- Diagnostics in the settings cluster, read-only: boot count, last reset
  reason and uptime; the converter shows them.
- Installed on the board from the release's 42.8 KB patch; it rejoined
  after *Permit join*, kept its name, and reports every ~5 minutes again.
- Zigbee2MQTT converter: on/off and level reported at least every 5
  minutes. Without periodic reports the dimmer only talked on changes, so
  one ping that did not get through left it "offline" in Zigbee2MQTT and
  Home Assistant for hours while it still answered commands. Copy the
  converter and *Reconfigure* the device. No firmware change. Checked on
  the board: unattended reports every ~296 s, no failed pings.
- Wi-Fi firmware: `esphome/domcom-dimmer.yaml` (ESPHome 2026.11, ESP32-C6,
  esp-idf) with the same pins and behaviour as the Zigbee firmware: 19.5 kHz
  PWM with LEDC dithering, gamma 2.8 and a 5 % floor adjustable from Home
  Assistant, press to toggle and hold to dim on both buttons, BOOT held 10 s
  for a factory reset, encrypted API and OTA. See docs/WIFI.md.

## 0.5.1 — 2026-11-19

- No functional change: the first release to reach a device through the
  public index URL (`releases/latest/download/index.json`) with nothing
  copied by hand, and the first patch between two CI builds (10.8 KB).
  Installed that way on the board on 2026-11-19: Zigbee2MQTT downloaded
  the patch from the public release, about a minute, no re-pairing.

## 0.5.0 — 2026-11-19

First release built and published by the release workflow. No firmware
change from 0.4.1: devices on 0.4.1 get it as a small delta patch (31 KB,
larger than usual because 0.4.1 was built on a computer and 0.5.0 in CI).
Installed that way on the board on 2026-11-19, from the release's OTA
folder copied into Zigbee2MQTT.

- ZHA: simulated with ZHA's and zigpy's own code (light entity; OTA index
  read by zigpy's `z2m_local` provider). The index entries carry `path` for
  zigpy besides `url` for Zigbee2MQTT. Not tested on a real ZHA yet.
- Photos of the ESP32-C6 test setup in the README and docs/HARDWARE.md.
- Release workflow (`.github/workflows/release.yml`): a `v*` tag builds the
  firmware in the ESP-IDF container and publishes a release with the OTA
  index and files (patches from the last five releases), the build folder,
  the factory image and the patch base; a manual run is a dry run.
  `tools/fetch_bases.sh` and `tools/release_assets.sh`; `tools/package.sh`
  now in bash and passes its arguments to `make_ota.py`. See
  docs/RELEASES.md. Dry runs pass on GitHub; release v0.4.1 published by
  hand with the binary the first device runs, as the first patch base.

## 0.4.1 — 2026-11-18

- No functional change: the first image meant to arrive as a delta patch
  (10.8 KB from 0.4.0, instead of the 678 KB full image). Installed that
  way on the board on 2026-11-18: about a minute, no re-pairing.

## 0.4.0 — 2026-11-18

- **Delta OTA:** an OTA file can carry an esp_delta_ota patch (element tag
  0xF000) instead of the whole app. The device checks that the patch was
  made from its running firmware before writing anything, rebuilds the new
  app from it into the other slot and verifies it like a full image.
- `tools/make_ota.py` archives every packaged version in `archive/`, makes
  patches from the archived versions (0.4.0 on), checks each by applying
  it, and lists them in the index before the full image; `--base-url` for
  web hosting. Needs `detools` (`tools/requirements.txt`).
- File version in the ZCL layout: Zigbee2MQTT shows "App 0.4 build 0 |
  Stack 1.6 build 8" instead of "Stack 0.3". Higher than every 0.3.x
  number, so updates from 0.3.x still work.

## 0.3.1 — 2026-11-18

- Each level step from the stack is logged at debug level only (a 5 s
  transition used to print ~50 lines). First version meant to be installed
  over the air, to try OTA on the board. Installed over the air from
  0.3.0 on 2026-11-18: about an hour with 50-byte blocks, no re-pairing.

## 0.3.0 — 2026-11-18

- Firmware updates over Zigbee (OTA Upgrade client, manufacturer 0x131B,
  image type 0x4443): the image goes to the inactive app slot, is verified
  and booted; the device asks for updates once a day.
- Rollback: a new firmware is confirmed when the Zigbee stack starts; if it
  fails before that, the bootloader returns to the previous one. Needs this
  version's bootloader, so v0.3.0 is flashed by cable once.
- `tools/make_ota.py` builds the Zigbee OTA file and a Zigbee2MQTT index;
  `tools/package.sh` runs it. The external converter enables OTA.
- Zigbee2MQTT external converter (`extras/z2m/domcom_dimmer.js`): device
  description, and the minimum output, gamma and button ramp time as
  configuration entities in Home Assistant. Firmware unchanged. Installed
  and working on Zigbee2MQTT.
- Checked: level transitions are run by the Zigbee stack and fade smoothly.
- Checked: *Interview* in Zigbee2MQTT refreshes the firmware version shown
  (0.1.0 → 0.2.1); *Reconfigure* does not.

## 0.2.1 — 2026-11-17

Tested on the legacy board with Zigbee2MQTT on 2026-11-18.

- The external button never resets the device: a long press only dims.
  Only the board's BOOT button, held 10 s, leaves the network.
- Removed the reset by five quick power cycles. Its leftover NVS key is
  erased at boot.
- Code, configuration and documentation in English.

## 0.2.0 — 2026-11-17

- Minimum output 5 % (was 0.1 %): on the legacy board the strip did not glow
  below ~5 % duty, so the bottom third of the slider was dark.
- Settings cluster 0xFC00: minimum output, gamma and button ramp time,
  writable over Zigbee and stored in flash.
- Identify effects: blink, breathe, okay, channel change, finish, stop.
- The board's BOOT button (GPIO9) works as a second button.

## 0.1.1 — 2026-11-16

- PWM at 19.5 kHz (was 4 kHz, audible hum at mid brightness), using the 4
  dithered fractional bits of the LEDC duty register.

## 0.1.0 — 2026-11-16

- First version: Zigbee router, Dimmable Light, local button, persistent
  state with power-on behaviour, identify, reset by holding the button 10 s
  or by five quick power cycles.
