// Items are keyed by bundle and index together: two bundles can share a
// typeIndex, and one runtime is fed by every bundle of the activity.
// Every tick asks for the same few hundred.
const keys = new Map<number, Map<number, string>>();

export function itemKey(bundle: number, typeIndex: number): string {
  let ofBundle = keys.get(bundle);
  if (ofBundle === undefined) {
    ofBundle = new Map();
    keys.set(bundle, ofBundle);
  }
  let key = ofBundle.get(typeIndex);
  if (key === undefined) {
    key = `${(bundle >>> 0).toString(16)}:${typeIndex}`;
    ofBundle.set(typeIndex, key);
  }
  return key;
}
