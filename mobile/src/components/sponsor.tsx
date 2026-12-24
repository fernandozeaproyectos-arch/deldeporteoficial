// Espacio de patrocinio no intrusivo. Desactivado por defecto (FLAGS.sponsorSlots).
import { View } from 'react-native';

import { FLAGS } from '@/lib/flags';
import { radius, space, useTheme } from '@/lib/theme';
import { T } from './ui';

export function SponsorSlot({ label = 'Patrocinado' }: { label?: string }) {
  const t = useTheme();
  if (!FLAGS.sponsorSlots) return null;
  return (
    <View
      style={{
        marginHorizontal: space.lg,
        marginVertical: space.md,
        padding: space.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: t.border,
      }}
    >
      <T variant="label">{label}</T>
    </View>
  );
}
