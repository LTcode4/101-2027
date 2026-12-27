type PermissionFn = () => Promise<'granted' | 'denied'>;

export async function requestMotion(): Promise<boolean> {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return false;
  const DM = window.DeviceMotionEvent as unknown as { requestPermission?: PermissionFn };
  const DO = window.DeviceOrientationEvent as unknown as { requestPermission?: PermissionFn };
  try {
    if (DM.requestPermission) {
      const r = await DM.requestPermission();
      if (DO?.requestPermission) await DO.requestPermission().catch(() => 'denied');
      return r === 'granted';
    }
  } catch {
    return false;
  }
  return 'ontouchstart' in window;
}
