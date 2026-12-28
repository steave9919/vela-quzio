# VELA hardware protocol support

Source: company Bluetooth protocol workbook supplied on 2026-12-18.

## Web Bluetooth support

Implemented in `src/lib/toyProtocols.ts` and `src/lib/toyBluetooth.ts`.

| Brand | Model | BLE | VELA status |
|---|---|---|---|
| Svakom | Hannes NEO | GATT FFE0 / FFE1 | Stroke intensity implemented |
| Svakom | SF414A | GATT FFE0 / FFE1 | Vibration + stroke implemented |
| JoyHub | J-mirage3 | GATT FFA0 / FFA1 | Vibration implemented |
| JoyHub | J-Mace2 | GATT FFA0 / FFA1 | Vibration implemented |
| COC | COC | GATT 6000 / 600A | Vibration implemented |
| Svakom | SL278B | GATT FFE0 / FFE1 | Vibration implemented |
| HANDYCUM | Zero | BLE advertising | Native adapter required |
| Love Spouse | sustory | BLE advertising | Native adapter required |
| TINGON | XiYu | GATT EE01 / EE02 | Command mapping needs hardware validation |

## Important constraints

- The MAC addresses in the workbook are test-unit examples. Production matching uses service UUID, not hardcoded MAC.
- Web Bluetooth works on Chrome/Edge Android and desktop. It does not work in iPhone Safari.
- iPhone support requires a native iOS BLE layer.
- Advertising-controlled devices cannot be driven reliably by Web Bluetooth. They require native BLE advertising support or a firmware GATT control mode.
- Every command write is paired with a stop command and the UI enforces the user's intensity ceiling.
- The protocol workbook does not specify encryption, authentication or write-response behavior. The adapter tries both write modes, but each model must still be validated on real hardware.

## Hardware validation still needed

For each model selected for launch:

1. Confirm the write characteristic properties.
2. Confirm minimum and maximum safe values.
3. Test stop on disconnect and app backgrounding.
4. Test repeated writes and command rate.
5. Confirm heat, suction and stroke safety limits.
6. Test iOS with the future native adapter and Android with the current web adapter.
