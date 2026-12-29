import React from 'react';
import { Image } from 'react-native';
import { drawingUri } from '../drawings.mjs';

/** A drawing from drawings.mjs. The name next to it says what it is, so screen readers skip it. */
export function Drawing({ name, size }) {
  return <Image source={{ uri: drawingUri(name) }} style={{ width: size, height: size }} resizeMode="contain" accessible={false} aria-hidden />;
}
