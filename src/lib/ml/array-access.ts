/** Checked array access: a malformed feature vector must fail rather than silently corrupt a prediction. */
export function at<T>(values: ArrayLike<T>, index: number): T {
  const value = values[index];
  if (value === undefined) throw new Error(`Missing feature at index ${index}`);
  return value;
}
