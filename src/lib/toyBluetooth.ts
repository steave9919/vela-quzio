import type { ToyProtocol } from "./toyProtocols";

type BleCharacteristic = {
  writeValueWithResponse?: (value: Uint8Array) => Promise<void>;
  writeValueWithoutResponse?: (value: Uint8Array) => Promise<void>;
  properties?: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
};

type BleService = {
  getCharacteristic: (uuid: string) => Promise<BleCharacteristic>;
};

type BleServer = {
  connected: boolean;
  connect: () => Promise<BleServer>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<BleService>;
};

type BleDevice = {
  id: string;
  name?: string;
  gatt?: BleServer;
  addEventListener?: (type: string, listener: () => void) => void;
};

type BluetoothApi = {
  requestDevice: (options: {
    filters?: Array<{ services?: string[]; namePrefix?: string }>;
    optionalServices?: string[];
    acceptAllDevices?: boolean;
  }) => Promise<BleDevice>;
};

const getBluetoothApi = () => {
  const navigatorWithBluetooth = navigator as Navigator & { bluetooth?: BluetoothApi };
  return navigatorWithBluetooth.bluetooth;
};

export const webBluetoothSupported = () => Boolean(getBluetoothApi());

export class BluetoothToyAdapter {
  private protocol: ToyProtocol;
  private device: BleDevice | null = null;
  private characteristic: BleCharacteristic | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(protocol: ToyProtocol) {
    this.protocol = protocol;
  }

  async connect() {
    const bluetooth = getBluetoothApi();
    if (!bluetooth) {
      throw new Error("Web Bluetooth is not available. On iPhone, use the native VELA app when it is ready.");
    }
    if (!this.protocol.serviceUuid || !this.protocol.writeUuid) {
      throw new Error("This device protocol is not supported by the web adapter yet.");
    }

    const device = await bluetooth.requestDevice({
      filters: [{ services: [this.protocol.serviceUuid] }],
      optionalServices: [this.protocol.serviceUuid]
    });
    if (!device.gatt) throw new Error("This Bluetooth device does not expose a GATT server.");

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(this.protocol.serviceUuid);
    const characteristic = await service.getCharacteristic(this.protocol.writeUuid);
    this.device = device;
    this.characteristic = characteristic;
    device.addEventListener?.("gattserverdisconnected", () => {
      this.device = null;
      this.characteristic = null;
    });
    await this.write(this.protocol.stopCommand);
    return {
      id: device.id,
      name: device.name || `${this.protocol.brand} ${this.protocol.model}`
    };
  }

  async setIntensity(intensity: number) {
    if (intensity <= 0) return this.stop();
    await this.write(this.protocol.intensityCommand(intensity));
  }

  async setStroke(intensity: number) {
    if (!this.protocol.strokeCommand) {
      throw new Error("This device does not expose a stroke channel.");
    }
    if (intensity <= 0) {
      if (this.protocol.strokeStopCommand) await this.write(this.protocol.strokeStopCommand);
      if (this.protocol.strokeDisableCommand) await this.write(this.protocol.strokeDisableCommand);
      return;
    }
    if (this.protocol.strokeEnableCommand) {
      await this.write(this.protocol.strokeEnableCommand);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    await this.write(this.protocol.strokeCommand(intensity));
  }

  async setVibrationAndStroke(vibration: number, stroke: number) {
    await this.setIntensity(vibration);
    if (!this.protocol.strokeCommand) return;
    // Some BLE stacks drop back-to-back writes to the same characteristic.
    await new Promise((resolve) => setTimeout(resolve, 80));
    await this.setStroke(stroke);
  }

  async stop() {
    await this.write(this.protocol.stopCommand);
    if (this.protocol.strokeStopCommand) await this.write(this.protocol.strokeStopCommand);
    if (this.protocol.strokeDisableCommand) await this.write(this.protocol.strokeDisableCommand);
  }

  disconnect() {
    try {
      this.device?.gatt?.disconnect();
    } finally {
      this.device = null;
      this.characteristic = null;
    }
  }

  private async write(frame: Uint8Array) {
    const operation = this.writeQueue.then(async () => {
      if (!frame.length || !this.characteristic) return;
      const properties = this.characteristic.properties;
      const preferWithoutResponse = Boolean(properties?.writeWithoutResponse && properties?.write === false);
      const methods = preferWithoutResponse
        ? [this.characteristic.writeValueWithoutResponse, this.characteristic.writeValueWithResponse]
        : [this.characteristic.writeValueWithResponse, this.characteristic.writeValueWithoutResponse];
      for (const writeMethod of methods) {
        if (!writeMethod) continue;
        try {
          await writeMethod.call(this.characteristic, frame);
          return;
        } catch {
          // Some stacks expose both methods but only accept the one matching the characteristic properties.
        }
      }
      throw new Error("The device write characteristic does not support writing.");
    });
    this.writeQueue = operation.catch(() => undefined);
    return operation;
  }
}
