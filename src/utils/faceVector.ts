/**
 * Computes the element-wise average of N face descriptors
 * (each a 128-float array) into a single reference vector:
 *   avg[i] = (v1[i] + v2[i] + ... + vn[i]) / n
 */
export function averageFaceDescriptors(descriptors: number[][]): number[] {
  if (descriptors.length === 0) {
    throw new Error('At least one face descriptor is required.');
  }

  const length = descriptors[0].length;
  const sum = new Array<number>(length).fill(0);

  for (const descriptor of descriptors) {
    if (descriptor.length !== length) {
      throw new Error('All face descriptors must have the same length.');
    }
    for (let i = 0; i < length; i += 1) {
      sum[i] += descriptor[i];
    }
  }

  return sum.map((total) => total / descriptors.length);
}
