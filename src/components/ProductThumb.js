import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { C } from '../theme';
import { Icon } from '../ui';

export function resolveLocalProductImage(item) {
  return null;
}

export function ProductThumb({ item, size = 64, iconSize = 28, iconColor = C.primary, style }) {
  const [failedUri, setFailedUri] = useState(null);
  const remoteUri = item?.imageUrl && item.imageUrl !== failedUri ? item.imageUrl : null;

  return (
    <View style={[s.wrap, { width: size, height: size }, style, remoteUri && s.withImage]}>
      {remoteUri ? (
        <Image
          source={{ uri: remoteUri }}
          style={s.img}
          resizeMode="contain"
          accessibilityLabel={item?.name || 'Product image'}
          accessibilityIgnoresInvertColors
          onError={() => {
            if (remoteUri) setFailedUri(remoteUri);
          }}
        />
      ) : (
        <Icon name={item?.icon || 'pill'} size={iconSize} color={iconColor} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    borderRadius: 14,
    backgroundColor: C.teal50,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  withImage: {
    backgroundColor: C.white,
    padding: 3,
  },
  img: {
    width: '100%',
    height: '100%',
  },
});
