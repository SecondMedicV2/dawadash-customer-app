import React, { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { C } from '../theme';
import { Icon, Text } from '../ui';
import { productKind } from '../productKind.mjs';
import { Drawing } from './Drawing';

const PRODUCT_IMAGES = {
  dolo650: require('../../assets/products/dolo-650.webp'),
  glycomet500: require('../../assets/products/glycomet-500-sr.webp'),
  augmentin625: require('../../assets/products/augmentin-625.webp'),
  shelcal500: require('../../assets/products/shelcal-500.webp'),
  honitus: require('../../assets/products/dabur-honitus.webp'),
  crocin650: require('../../assets/products/crocin-650.webp'),
  calpol650: require('../../assets/products/calpol-650.webp'),
  azithral500: require('../../assets/products/azithral-500.webp'),
  bpMonitor: require('../../assets/products/omron-bp-monitor.webp'),
  glucoseMeter: require('../../assets/products/accu-chek-meter.webp'),
  pulseOximeter: require('../../assets/products/pulse-oximeter.webp'),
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

export function ProductThumb({ item, size = 64, style, onPress }) {
  const [failedUri, setFailedUri] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const remoteUri = item?.imageUrl && item.imageUrl !== failedUri ? item.imageUrl : null;
  const localAsset = resolveLocalProductImage(item);
  const source = remoteUri ? { uri: remoteUri } : localAsset;
  const hasImage = Boolean(source);
  const kind = productKind(item);

  const handlePress = () => {
    if (onPress) onPress(item);
  };

  const openExpanded = () => {
    if (hasImage) setExpanded(true);
    else handlePress();
  };

  const closeExpanded = () => setExpanded(false);

  const viewDetails = () => {
    closeExpanded();
    handlePress();
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={item?.name || 'Product image'} onPress={openExpanded}>
        <View style={[s.wrap, { width: size, height: size }, style, hasImage && s.withImage]}>
          {hasImage ? (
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
          ) : (
            <>
              <Drawing name={kind.key} size={Math.round(size * (size >= 60 && kind.label ? 0.6 : 0.72))} />
              {size >= 60 && kind.label ? <Text style={s.kind} numberOfLines={1}>{kind.label}</Text> : null}
            </>
          )}
        </View>
      </Pressable>

      {expanded && hasImage ? (
        <Modal transparent visible animationType="fade" onRequestClose={closeExpanded}>
          <Pressable style={s.modalBackdrop} accessibilityLabel="Close image" onPress={closeExpanded}>
            <Pressable style={s.modalCard} onPress={(e) => e?.stopPropagation?.()}>
              <Pressable accessibilityRole="button" accessibilityLabel="Close image" onPress={closeExpanded} style={s.close}>
                <Icon name="close" size={22} color={C.text} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={onPress ? `View ${item?.name || 'product'} details` : 'Close image'}
                onPress={onPress ? viewDetails : closeExpanded}
                style={s.modalImageWrap}
              >
                <Image source={source} style={s.modalImage} resizeMode="contain" accessibilityLabel={item?.name || 'Product image'} />
              </Pressable>
              <Text style={s.modalLabel}>{item?.name || 'Product image'}</Text>
              {onPress ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`View ${item?.name || 'product'} details`} onPress={viewDetails} style={s.detailsBtn}>
                  <Text style={s.detailsBtnText}>View product details</Text>
                </Pressable>
              ) : null}
            </Pressable>
          </Pressable>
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
  kind: {
    fontSize: 10,
    fontWeight: '700',
    color: C.text2,
    marginTop: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
  },
  close: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 5,
    backgroundColor: C.teal50,
    borderRadius: 18,
    padding: 6,
  },
  modalImageWrap: {
    width: '100%',
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  modalImage: {
    width: '100%',
    height: 280,
    resizeMode: 'contain',
    backgroundColor: C.white,
    borderRadius: 12,
  },
  modalLabel: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: '700',
    color: C.text,
    textAlign: 'center',
  },
  detailsBtn: {
    marginTop: 12,
    width: '100%',
    backgroundColor: C.primaryDark,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  detailsBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: C.white,
  },
});
