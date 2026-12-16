/**
 * The Gallery's screen frame on the docs site. Gallery examples get it in
 * place of `example/components/gallery/GalleryScreen.tsx` (see
 * plugins/react-native-web.js). The docs page shows the title and summary
 * itself and scrolls on its own, so this frame keeps only the themed
 * background and spacing. The cards and controls are the app's own.
 */
import type { PropsWithChildren } from "react";
import { View } from "react-native";
import { useChartTheme } from "../../../example/design";

export {
  GalleryButton,
  GalleryCard,
  GallerySegmented,
} from "../../../example/components/gallery/GalleryScreen";

type Props = PropsWithChildren<{
  title: string;
  summary: string;
  scroll?: boolean;
}>;

export function GalleryScreen({ children }: Props) {
  const { colors, space } = useChartTheme();
  return (
    <View
      style={{
        backgroundColor: colors.background,
        padding: space.l,
        gap: space.l,
      }}
    >
      {children}
    </View>
  );
}
