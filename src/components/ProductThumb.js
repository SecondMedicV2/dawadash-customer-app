import React, { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { C } from '../theme';
import { Icon } from '../ui';

const PRODUCT_IMAGES = {
  dolo650: require('../../assets/products/dolo-650.jpg'),
  glycomet500: require('../../assets/products/glycomet-500-sr.jpg'),
  augmentin625: require('../../assets/products/augmentin-625.jpg'),
  shelcal500: require('../../assets/products/shelcal-500.jpg'),
  honitus: require('../../assets/products/dabur-honitus.png'),
  crocin650: require('../../assets/products/crocin-650.png'),
  calpol650: require('../../assets/products/calpol-650.jpg'),
  azithral500: require('../../assets/products/azithral-500.jpg'),
  bpMonitor: require('../../assets/products/omron-bp-monitor.jpg'),
  glucoseMeter: require('../../assets/products/accu-chek-meter.png'),
  pulseOximeter: require('../../assets/products/pulse-oximeter.jpg'),
};

const ID_MAP = {
  m1: PRODUCT_IMAGES.dolo650,
  m2: PRODUCT_IMAGES.glycomet500,
  m3: PRODUCT_IMAGES.augmentin625,
  'dd_med-augmentin-625': PRODUCT_IMAGES.augmentin625,
  m4: PRODUCT_IMAGES.shelcal500,
  m5: PRODUCT_IMAGES.honitus,
  m6: PRODUCT_IMAGES.crocin650,
  m7: PRODUCT_IMAGES.calpol650,
  m8: PRODUCT_IMAGES.azithral500,
  m11: PRODUCT_IMAGES.bpMonitor,
  m12: PRODUCT_IMAGES.glucoseMeter,
  m13: PRODUCT_IMAGES.pulseOximeter,
};

const NAME_RULES = [
  [/dolo[\s-]*650/i, PRODUCT_IMAGES.dolo650],
  [/glycomet[\s-]*(?:500|sr)/i, PRODUCT_IMAGES.glycomet500],
  [/augmentin[\s-]*(?:625|duo)/i, PRODUCT_IMAGES.augmentin625],
  [/shelcal[\s-]*500/i, PRODUCT_IMAGES.shelcal500],
  [/honitus/i, PRODUCT_IMAGES.honitus],
  [/crocin[\s-]*650/i, PRODUCT_IMAGES.crocin650],
  [/calpol[\s-]*650/i, PRODUCT_IMAGES.calpol650],
  [/azithral[\s-]*500/i, PRODUCT_IMAGES.azithral500],
  [/blood pressure monitor|omron/i, PRODUCT_IMAGES.bpMonitor],
  [/glucose meter|glucometer|accu[\s-]*chek/i, PRODUCT_IMAGES.glucoseMeter],
  [/pulse oximeter/i, PRODUCT_IMAGES.pulseOximeter],
];

export function resolveLocalProductImage(item) {
  if (!item) return null;
  const byId = ID_MAP[item.id] || ID_MAP[item.itemId] || ID_MAP[item.medicineId];
  if (byId) return byId;
  const name = String(item.name || item.medicineName || '');
  for (const [pattern, asset] of NAME_RULES) {
    if (pattern.test(name)) return asset;
  }
  return null;
}

export function ProductThumb({ item, size = 64, iconSize = 28, iconColor = C.primary, style, onPress }) {
  const [failedUri, setFailedUri] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const remoteUri = item?.imageUrl && item.imageUrl !== failedUri ? item.imageUrl : null;
  const localAsset = resolveLocalProductImage(item);
  const source = remoteUri ? { uri: remoteUri } : localAsset;

  const handlePress = () => {
    if (onPress) onPress(item);
  };

  const openExpanded = () => {
    if (source) setExpanded(true);
  };

  const closeExpanded = () => setExpanded(false);

  const thumb = (
    <View style={[s.wrap, { width: size, height: size }, style, source && s.withImage]}>
      {source ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`View ${item?.name || 'product'} image`} onPress={openExpanded}>
          <Image
            source={source}
            style={s.img}
            resizeMode="contain"
            accessibilityLabel={item?.name || 'Product image'}
            accessibilityIgnoresInvertColors
            onError={() => {
              if (remoteUri) setFailedUri(remoteUri);
            }}
          />
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={item?.name || 'Product image'} onPress={handlePress}>
          <Icon name={item?.icon || 'pill'} size={iconSize} color={iconColor} />
        </Pressable>
      )}
    </View>
  );

  return (
    <>
      {source ? thumb : (
        <Pressable accessibilityRole="button" accessibilityLabel={item?.name || 'Product image'} onPress={handlePress}>
          {thumb}
        </Pressable>
      )}

      {expanded && source ? (
        <Modal transparent visible animationType="fade" onRequestClose={closeExpanded}>
          <Pressable style={s.modalBackdrop} accessibilityLabel="Close image" onPress={closeExpanded} />
          <View style={s.modalBox}>
            <Pressable accessibilityLabel="Close image" onPress={closeExpanded} style={s.close}>
              <Icon name="close-outline" size={24} color={C.text} />
            </Pressable>
            <Image source={source} style={s.modalImage} resizeMode="contain" accessibilityLabel={item?.name || 'Product image'} />
            <Text style={s.modalLabel}>{item?.name || 'Product image'}</Text>
          </View>
        </Modal>
      ) : null}
    </>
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBox: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  close: {
    position: 'absolute',
    top: 8, right: 8,
    zIndex: 5,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 22,
    padding: 6,
  },
  modalImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
    backgroundColor: C.white,
    borderRadius: 12,
  },
  modalLabel: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '700',
    color: C.text,
    textAlign: 'center',
  },
});
