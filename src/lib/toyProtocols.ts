import svakomHannesNeoImage from "../assets/products/svakom-hannes-neo.webp?inline";
import svakomSf414aImage from "../assets/products/svakom-sf414a.webp?inline";
import joyhubJMirage3Image from "../assets/products/joyhub-j-mirage3.webp?inline";
import joyhubJMace2Image from "../assets/products/joyhub-j-mace2.webp?inline";
import cocCocImage from "../assets/products/coc-coc.webp?inline";
import svakomSl278bImage from "../assets/products/svakom-sl278b.webp?inline";
import handycumZeroImage from "../assets/products/handycum-zero.webp?inline";
import loveSpouseSustoryImage from "../assets/products/love-spouse-sustory.webp?inline";
import tingonXiyuImage from "../assets/products/tingon-xiyu.webp?inline";

export type ToyCommandFrame = Uint8Array;

export type ToyProtocol = {
  id: string;
  brand: string;
  model: string;
  connection: "gatt" | "advertising";
  serviceUuid?: string;
  writeUuid?: string;
  image: string;
  actuator: string;
  note: string;
  intensityCommand: (intensity: number) => ToyCommandFrame;
  strokeCommand?: (intensity: number) => ToyCommandFrame;
  strokeEnableCommand?: ToyCommandFrame;
  strokeDisableCommand?: ToyCommandFrame;
  stopCommand: ToyCommandFrame;
  strokeStopCommand?: ToyCommandFrame;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const svakomVibration10 = (intensity: number) => {
  const level = clamp(Math.round((intensity / 100) * 10), 1, 10);
  return Uint8Array.from([0x55, 0x03, 0x00, 0x00, 0x01, level === 10 ? 0x0a : level]);
};

const svakomStroke255 = (intensity: number) => {
  const value = clamp(Math.round(20 + (intensity / 100) * 235), 20, 255);
  return Uint8Array.from([0x55, 0x04, 0x00, 0x00, 0x01, value, 0xaa]);
};

export const toyProtocols: ToyProtocol[] = [
  {
    id: "svakom-hannes-neo",
    brand: "Svakom",
    model: "Hannes NEO",
    connection: "gatt",
    serviceUuid: "0000ffe0-0000-1000-8000-00805f9b34fb",
    writeUuid: "0000ffe1-0000-1000-8000-00805f9b34fb",
    image: svakomHannesNeoImage,
    actuator: "伸缩",
    note: "0–255 连续伸缩；文档中的 MAC 仅作测试样机参考。",
    intensityCommand: (intensity) => {
      const value = clamp(Math.round((intensity / 100) * 255), 1, 255);
      return Uint8Array.from([0x55, 0x04, 0x00, 0x00, 0x01, value, 0xaa]);
    },
    stopCommand: Uint8Array.from([0x55, 0x03, 0x00, 0x00, 0x00, 0x00])
  },
  {
    id: "svakom-sf414a",
    brand: "Svakom",
    model: "SF414A",
    connection: "gatt",
    serviceUuid: "0000ffe0-0000-1000-8000-00805f9b34fb",
    writeUuid: "0000ffe1-0000-1000-8000-00805f9b34fb",
    image: svakomSf414aImage,
    actuator: "震动 + 伸缩",
    note: "震动与伸缩双通道独立控制；伸缩范围为 20–255。",
    intensityCommand: svakomVibration10,
    strokeCommand: svakomStroke255,
    strokeEnableCommand: Uint8Array.from([0x55, 0x08, 0x00, 0x00, 0x01, 0xff]),
    strokeDisableCommand: Uint8Array.from([0x55, 0x08, 0x00, 0x00, 0x00, 0x00]),
    stopCommand: Uint8Array.from([0x55, 0x03, 0x00, 0x00, 0x00, 0x00]),
    strokeStopCommand: Uint8Array.from([0x55, 0x04, 0x00, 0x00, 0x00, 0x00, 0xaa])
  },
  {
    id: "joyhub-j-mirage3",
    brand: "JoyHub",
    model: "J-mirage3",
    connection: "gatt",
    serviceUuid: "0000ffa0-0000-1000-8000-00805f9b34fb",
    writeUuid: "0000ffa1-0000-1000-8000-00805f9b34fb",
    image: joyhubJMirage3Image,
    actuator: "震动",
    note: "震动强度映射到 80–255；吮吸暂不联动。",
    intensityCommand: (intensity) => {
      const value = clamp(Math.round(80 + (intensity / 100) * 175), 80, 255);
      return Uint8Array.from([0xa0, 0x03, 0x00, 0x00, 0x00, value, 0xaa]);
    },
    stopCommand: Uint8Array.from([0xa0, 0x03, 0x00, 0x00, 0x00, 0x00, 0xaa])
  },
  {
    id: "joyhub-j-mace2",
    brand: "JoyHub",
    model: "J-Mace2",
    connection: "gatt",
    serviceUuid: "0000ffa0-0000-1000-8000-00805f9b34fb",
    writeUuid: "0000ffa1-0000-1000-8000-00805f9b34fb",
    image: joyhubJMace2Image,
    actuator: "震动",
    note: "震动强度映射到 50–255；吮吸和加热由后续专用控件控制。",
    intensityCommand: (intensity) => {
      const value = clamp(Math.round(50 + (intensity / 100) * 205), 50, 255);
      return Uint8Array.from([0xa0, 0x03, value, 0x00, 0x00, 0x00, 0xaa]);
    },
    stopCommand: Uint8Array.from([0xa0, 0x03, 0x00, 0x00, 0x00, 0x00, 0xaa])
  },
  {
    id: "coc-coc",
    brand: "COC",
    model: "COC",
    connection: "gatt",
    serviceUuid: "00006000-0000-1000-8000-00805f9b34fb",
    writeUuid: "0000600a-0000-1000-8000-00805f9b34fb",
    image: cocCocImage,
    actuator: "震动",
    note: "1–100 连续震动档位。",
    intensityCommand: (intensity) => Uint8Array.from([0x01, clamp(Math.round(intensity), 1, 100)]),
    stopCommand: Uint8Array.from([0x01, 0x00])
  },
  {
    id: "svakom-sl278b",
    brand: "Svakom",
    model: "SL278B",
    connection: "gatt",
    serviceUuid: "0000ffe0-0000-1000-8000-00805f9b34fb",
    writeUuid: "0000ffe1-0000-1000-8000-00805f9b34fb",
    image: svakomSl278bImage,
    actuator: "震动",
    note: "当前版本控制双端震动；吮吸控制待硬件联调。",
    intensityCommand: svakomVibration10,
    stopCommand: Uint8Array.from([0x55, 0x03, 0x00, 0x00, 0x00, 0x00])
  },
  {
    id: "handycum-zero",
    brand: "HANDYCUM",
    model: "Zero",
    connection: "advertising",
    image: handycumZeroImage,
    actuator: "震动 + 旋转",
    note: "通过 BLE 广播控制，网页无法稳定发送；需要原生广播适配。",
    intensityCommand: () => new Uint8Array(),
    stopCommand: new Uint8Array()
  },
  {
    id: "love-spouse-sustory",
    brand: "Love Spouse",
    model: "sustory",
    connection: "advertising",
    image: loveSpouseSustoryImage,
    actuator: "震动 + 伸缩",
    note: "通过 BLE 广播与编码指令控制，需要原生广播适配。",
    intensityCommand: () => new Uint8Array(),
    stopCommand: new Uint8Array()
  },
  {
    id: "tingon-xiyu",
    brand: "TINGON",
    model: "XiYu",
    connection: "gatt",
    serviceUuid: "0000ee01-0000-1000-8000-00805f9b34fb",
    writeUuid: "0000ee02-0000-1000-8000-00805f9b34fb",
    image: tingonXiyuImage,
    actuator: "震动",
    note: "档位/速度组合命令尚需样机验证，暂不在网页端开放。",
    intensityCommand: () => new Uint8Array(),
    stopCommand: Uint8Array.from([0x0a, 0x02, 0x02, 0x06, 0x00, 0x00])
  }
];

export const gattToyProtocols = toyProtocols.filter((protocol) => protocol.connection === "gatt");
