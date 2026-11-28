import { useTheme } from '../providers/theme';

export function Header() {
  const { colors } = useTheme();

  return (
    <box justifyContent="center" alignItems="center">
      <box flexDirection="row" justifyContent="center" alignItems="center" gap={1}>
        <ascii-font font="slick" text="VICE" color={colors.primary} />
        <ascii-font font="slick" text="CODE" color="#FFFFFF" />
      </box>
    </box>
  );
}
