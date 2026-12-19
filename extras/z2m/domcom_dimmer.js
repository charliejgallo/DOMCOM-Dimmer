// ============================================================================
//  Zigbee2MQTT external converter - DOMCOM Dimmer
// ============================================================================
//  Without it Zigbee2MQTT already works through a generated definition
//  (light, brightness, power-on behaviour, effects). The converter adds:
//    - the device name and description;
//    - the settings in the custom cluster 0xFC00 as configuration entities
//      (minimum output, gamma, button ramp time), also in Home Assistant;
//    - firmware updates over Zigbee (OTA), from the images built by
//      tools/make_ota.py (see docs/OTA.md).
//
//  Installation: see docs/ZIGBEE.md. In short, copy this file into the
//  external_converters folder of your Zigbee2MQTT data directory and restart
//  Zigbee2MQTT.
//
//  Written for Zigbee2MQTT 2.x (zigbee-herdsman-converters 26.x).

const {Zcl} = require('zigbee-herdsman');
const m = require('zigbee-herdsman-converters/lib/modernExtend');

// Must match CFG_CLUSTER_ID and CFG_ATTR_* in firmware/main/zb_dimmer.c
const CONFIG_CLUSTER = 'domcomDimmerConfig';

// Longest silence between reports of on/off and level (seconds).
const REPORT_MAX_S = 300;

module.exports = {
    zigbeeModel: ['DOMCOM-Dimmer'],
    model: 'DOMCOM-Dimmer',
    vendor: 'DOMCOM',
    description: 'Zigbee dimmer for single-colour LED strips (ESP32-C6)',
    ota: true,
    extend: [
        m.deviceAddCustomCluster(CONFIG_CLUSTER, {
            name: CONFIG_CLUSTER,
            ID: 0xfc00,
            attributes: {
                minOutput: {name: 'minOutput', ID: 0x0000, type: Zcl.DataType.UINT16, write: true, max: 2500},
                gamma: {name: 'gamma', ID: 0x0001, type: Zcl.DataType.UINT8, write: true, max: 40},
                holdRampMs: {name: 'holdRampMs', ID: 0x0002, type: Zcl.DataType.UINT16, write: true, max: 20000},
                // Read-only diagnostics (firmware 0.5.2 and later)
                bootCount: {name: 'bootCount', ID: 0x0010, type: Zcl.DataType.UINT16},
                resetReason: {name: 'resetReason', ID: 0x0011, type: Zcl.DataType.UINT8},
                uptime: {name: 'uptime', ID: 0x0012, type: Zcl.DataType.UINT32},
            },
            commands: {},
            commandsResponse: {},
        }),
        m.light({effect: true, powerOnBehavior: true}),
        m.numeric({
            name: 'minimum_output',
            label: 'Minimum output',
            cluster: CONFIG_CLUSTER,
            attribute: 'minOutput',
            description:
                'PWM duty at brightness 1, where the strip should just glow. ' +
                'Raise it if the lowest brightness is dark, lower it if it is too bright.',
            unit: '%',
            scale: 100,
            valueMin: 0,
            valueMax: 25,
            valueStep: 0.01,
            reporting: false,
            entityCategory: 'config',
        }),
        m.numeric({
            name: 'gamma',
            label: 'Gamma',
            cluster: CONFIG_CLUSTER,
            attribute: 'gamma',
            description: 'Brightness curve. 2.8 matches ESPHome; lower values brighten the low end.',
            scale: 10,
            valueMin: 1,
            valueMax: 4,
            valueStep: 0.1,
            reporting: false,
            entityCategory: 'config',
        }),
        m.numeric({
            name: 'button_ramp_time',
            label: 'Button ramp time',
            cluster: CONFIG_CLUSTER,
            attribute: 'holdRampMs',
            description: 'Time to go from minimum to maximum while a button is held.',
            unit: 's',
            scale: 1000,
            valueMin: 1,
            valueMax: 20,
            valueStep: 0.1,
            reporting: false,
            entityCategory: 'config',
        }),
        // Diagnostics: they tell a dimmer that restarted (boot count up,
        // reset reason, short uptime) from one the network could not reach.
        m.numeric({
            name: 'boot_count',
            label: 'Boot count',
            cluster: CONFIG_CLUSTER,
            attribute: 'bootCount',
            description: 'Power-ups since the first boot.',
            access: 'STATE_GET',
            reporting: false,
            entityCategory: 'diagnostic',
        }),
        m.enumLookup({
            name: 'reset_reason',
            label: 'Last reset reason',
            cluster: CONFIG_CLUSTER,
            attribute: 'resetReason',
            description: 'Why the dimmer last started (ESP-IDF esp_reset_reason).',
            lookup: {
                unknown: 0, power_on: 1, external: 2, software: 3, panic: 4,
                interrupt_watchdog: 5, task_watchdog: 6, other_watchdog: 7, deep_sleep: 8,
                brownout: 9, sdio: 10, usb: 11, jtag: 12, efuse: 13, power_glitch: 14, cpu_lockup: 15,
            },
            access: 'STATE_GET',
            reporting: false,
            entityCategory: 'diagnostic',
        }),
        m.numeric({
            name: 'uptime',
            label: 'Uptime',
            cluster: CONFIG_CLUSTER,
            attribute: 'uptime',
            description: 'Time since the dimmer last started (updated every minute).',
            unit: 'h',
            scale: 3600,
            precision: 2,
            access: 'STATE_GET',
            reporting: false,
            entityCategory: 'diagnostic',
        }),
        // Read the settings once on configure, so Home Assistant shows the
        // current values instead of empty fields.
        {
            isModernExtend: true,
            configure: [
                m.setupConfigureForReading(CONFIG_CLUSTER, ['minOutput', 'gamma', 'holdRampMs']),
                m.setupConfigureForReading(CONFIG_CLUSTER, ['bootCount', 'resetReason', 'uptime']),
            ],
        },
        // Periodic reports. m.light() configures no reporting by default (and
        // 18 h at most when asked to), so the dimmer never talked on its own:
        // Zigbee2MQTT only knew it was alive through pings, and one ping that
        // failed to get through (busy mesh, "Delivery failed") left it
        // "offline" for hours. Reporting on/off and level every 5 minutes
        // keeps it visibly alive, so pings are rarely needed, and keeps the
        // route to it fresh. Changes are still reported at once.
        {
            isModernExtend: true,
            configure: [
                m.setupConfigureForReporting('genOnOff', 'onOff', {
                    config: {min: 0, max: REPORT_MAX_S, change: 1},
                }),
                m.setupConfigureForReporting('genLevelCtrl', 'currentLevel', {
                    config: {min: 1, max: REPORT_MAX_S, change: 1},
                }),
            ],
        },
    ],
};
