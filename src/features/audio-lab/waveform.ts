export const DURATION = 12
export const BINS = 720

// 本案的模拟音轨固定输出为单声道 24 kHz、16 位 PCM，文件头 44 字节。
// 每列保留 400 个样本中的正负峰值，以免短促的快门声被平均掉。
export function waveformPath(bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  if (
    bytes.byteLength !== 44 + DURATION * 24_000 * 2 ||
    view.getUint16(20, true) !== 1 ||
    view.getUint16(22, true) !== 1 ||
    view.getUint32(24, true) !== 24_000 ||
    view.getUint16(34, true) !== 16
  )
    throw new Error('模拟录音格式不匹配')

  const size = (bytes.byteLength - 44) / 2 / BINS
  let path = ''
  for (let x = 0; x < BINS; x++) {
    let min = 0
    let max = 0
    for (let index = x * size; index < (x + 1) * size; index++) {
      const sample = view.getInt16(44 + index * 2, true)
      min = Math.min(sample, min)
      max = Math.max(sample, max)
    }
    path += `M${x}.5 ${100 - Math.round(max / 256)}V${100 - Math.round(min / 256)}`
  }
  return path
}
