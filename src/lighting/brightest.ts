import { DataUtils, type DataTexture } from 'three';

/**
 * HDR 파노라마에서 가장 밝은 영역의 UV를 찾는다(태양 방향 후보).
 *
 * 한 픽셀이 아니라 작은 블록 평균으로 찾는다. 반사광 한 점보다 태양·창처럼 넓고 밝은 곳을 고르려고.
 * 주의: 실내 사진에서는 태양 자체가 안 보이고 창밖 하늘이나 햇빛 든 벽이 가장 밝을 수 있다.
 * 그래서 이 값은 "후보"이고, 미니맵을 눌러 직접 고칠 수 있다.
 *
 * 데이터 배치: HDRLoader는 RGBA half float(Uint16Array), 0번 행 = 이미지 맨 위.
 * 텍스처는 flipY = true라 0번 행이 v = 1이다.
 */
export function brightestUv(hdr: DataTexture, blocksX = 64): { u: number; v: number; luminance: number } {
  const { data, width, height } = hdr.image as { data: Uint16Array | Float32Array; width: number; height: number };
  const half = data instanceof Uint16Array;
  const blocksY = Math.max(1, Math.round(blocksX / 2));
  const bw = width / blocksX;
  const bh = height / blocksY;
  let best = { u: 0.5, v: 0.5, luminance: -1 };

  for (let by = 0; by < blocksY; by++) {
    for (let bx = 0; bx < blocksX; bx++) {
      let sum = 0;
      let n = 0;
      const y0 = Math.floor(by * bh);
      const y1 = Math.floor((by + 1) * bh);
      const x0 = Math.floor(bx * bw);
      const x1 = Math.floor((bx + 1) * bw);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          const r = half ? DataUtils.fromHalfFloat(data[i]) : data[i];
          const g = half ? DataUtils.fromHalfFloat(data[i + 1]) : data[i + 1];
          const b = half ? DataUtils.fromHalfFloat(data[i + 2]) : data[i + 2];
          sum += 0.2126 * r + 0.7152 * g + 0.0722 * b; // 선형 RGB의 상대 휘도(Rec. 709)
          n++;
        }
      }
      const lum = n > 0 ? sum / n : 0;
      if (lum > best.luminance) {
        best = { u: (bx + 0.5) / blocksX, v: 1 - (by + 0.5) / blocksY, luminance: lum };
      }
    }
  }
  return best;
}
