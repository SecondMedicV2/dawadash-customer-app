import * as ImagePicker from 'expo-image-picker';

/** The phone's own camera app. Resolves to { canceled } or { assets: [{ uri, width, height }] }. */
export async function openPhoneCamera(onRefused) {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    onRefused();
    return { canceled: true };
  }
  return ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false });
}
