import React from "react";
import { StyleProp, ViewStyle } from "react-native";

export type AdMobBannerProps = {
  style?: StyleProp<ViewStyle>;
  isActive?: boolean;
};

export const AdMobBanner = React.memo(function AdMobBanner(_props: AdMobBannerProps) {
  return null;
});
