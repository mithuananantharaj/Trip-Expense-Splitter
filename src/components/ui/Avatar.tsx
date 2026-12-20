import { getInitials } from "@/lib/text";

const avatarColors = ["lavender", "peach", "mint", "sky", "rose"];

export function Avatar({
  name,
  size = "md",
}: {
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const colorIndex = [...name].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const color = avatarColors[colorIndex % avatarColors.length];
  return (
    <span
      className={`avatar avatar-${size} avatar-${color}`}
      aria-label={name}
      title={name}
    >
      {getInitials(name)}
    </span>
  );
}
