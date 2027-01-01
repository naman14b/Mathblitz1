import { memo } from "react";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";
import type { OutfitId, PetKind, PetStage, PetState } from "@/src/game/pet";

type Coat = { body: string; dark: string; belly: string };

const COATS: Record<PetKind, Coat> = {
  cat: { body: "#FFB25B", dark: "#F0862E", belly: "#FFF0D9" },
  bunny: { body: "#E9E4F5", dark: "#B9A9DC", belly: "#FFFFFF" },
  bear: { body: "#C98F5E", dark: "#96613A", belly: "#F6DFC4" },
  dragon: { body: "#6FD08C", dark: "#2F9E5B", belly: "#E6F9D8" },
};
const INK = "#2B2140";
const GOLD = "#FFC93C";
const GOLD_DARK = "#E09A00";

function Ears({ kind, coat, grown }: { kind: PetKind; coat: Coat; grown: boolean }) {
  if (kind === "cat")
    return (
      <>
        <Path d="M56 74 L52 30 L88 50 Z" fill={coat.body} stroke={coat.body} strokeWidth={6} strokeLinejoin="round" />
        <Path d="M144 74 L148 30 L112 50 Z" fill={coat.body} stroke={coat.body} strokeWidth={6} strokeLinejoin="round" />
        <Path d="M62 62 L60 42 L77 52 Z" fill="#FF9BA8" />
        <Path d="M138 62 L140 42 L123 52 Z" fill="#FF9BA8" />
      </>
    );
  if (kind === "bunny")
    return (
      <>
        <Ellipse cx={66} cy={36} rx={13} ry={34} fill={coat.body} transform="rotate(-14 66 36)" />
        <Ellipse cx={134} cy={36} rx={13} ry={34} fill={coat.body} transform="rotate(14 134 36)" />
        <Ellipse cx={66} cy={38} rx={6} ry={24} fill="#FFC2D1" transform="rotate(-14 66 38)" />
        <Ellipse cx={134} cy={38} rx={6} ry={24} fill="#FFC2D1" transform="rotate(14 134 38)" />
      </>
    );
  if (kind === "bear")
    return (
      <>
        <Circle cx={58} cy={54} r={18} fill={coat.body} />
        <Circle cx={142} cy={54} r={18} fill={coat.body} />
        <Circle cx={58} cy={54} r={9} fill={coat.belly} />
        <Circle cx={142} cy={54} r={9} fill={coat.belly} />
      </>
    );
  return (
    <>
      <Path d={grown ? "M66 56 Q48 36 54 14 Q72 24 82 48 Z" : "M66 56 Q54 42 56 28 Q72 34 82 50 Z"} fill={GOLD} />
      <Path d={grown ? "M134 56 Q152 36 146 14 Q128 24 118 48 Z" : "M134 56 Q146 42 144 28 Q128 34 118 50 Z"} fill={GOLD} />
      <Path d="M48 92 Q26 84 30 70 Q44 70 54 80 Z" fill={coat.dark} />
      <Path d="M152 92 Q174 84 170 70 Q156 70 146 80 Z" fill={coat.dark} />
    </>
  );
}

function BehindBody({ kind, coat, stage }: { kind: PetKind; coat: Coat; stage: PetStage }) {
  if (kind === "dragon")
    return (
      <>
        {stage !== "baby" && (
          <>
            <Path d="M70 150 Q26 108 12 134 Q26 138 24 152 Q38 150 42 164 Q54 158 68 168 Z" fill={coat.dark} />
            <Path d="M130 150 Q174 108 188 134 Q174 138 176 152 Q162 150 158 164 Q146 158 132 168 Z" fill={coat.dark} />
          </>
        )}
        <Path d="M124 176 Q166 190 168 160 Q176 172 184 164 Q180 198 128 192 Z" fill={coat.body} />
      </>
    );
  if (kind === "cat") return <Path d="M130 178 Q172 184 166 142" fill="none" stroke={coat.dark} strokeWidth={13} strokeLinecap="round" />;
  return <Circle cx={138} cy={174} r={kind === "bunny" ? 13 : 9} fill={kind === "bunny" ? "#FFFFFF" : coat.dark} />;
}

function OutfitArt({ id }: { id: OutfitId }) {
  switch (id) {
    case "party-hat":
      return (
        <G>
          <Path d="M76 50 L100 2 L124 50 Q100 60 76 50 Z" fill="#FF5C8A" />
          <Path d="M85 32 L108 18 L113 28 L80 43 Z" fill="#FFE066" />
          <Circle cx={100} cy={5} r={7} fill="#FFE066" />
        </G>
      );
    case "cap":
      return (
        <G>
          <Path d="M58 56 Q60 18 100 18 Q140 18 142 56 Q100 44 58 56 Z" fill="#2563EB" />
          <Path d="M60 55 Q100 42 140 55 Q168 58 170 68 Q124 56 62 62 Z" fill="#1D4ED8" />
          <Circle cx={100} cy={19} r={4} fill="#93C5FD" />
          <Circle cx={100} cy={36} r={8} fill={GOLD} />
        </G>
      );
    case "wizard-hat":
      return (
        <G>
          <Path d="M66 52 Q84 28 104 -4 Q112 22 134 52 Z" fill="#6D28D9" />
          <Ellipse cx={100} cy={53} rx={56} ry={10} fill="#5B21B6" />
          <Path d="M68 48 Q100 58 132 48 L128 41 Q100 50 73 41 Z" fill={GOLD} />
          <Path d="M102 16 l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 Z" fill="#FDE68A" />
        </G>
      );
    case "crown":
      return (
        <G>
          <Path d="M66 54 L60 18 L82 34 L100 8 L118 34 L140 18 L134 54 Q100 64 66 54 Z" fill={GOLD} stroke={GOLD_DARK} strokeWidth={3} strokeLinejoin="round" />
          <Circle cx={100} cy={42} r={6} fill="#EF4444" />
          <Circle cx={80} cy={44} r={4} fill="#3B82F6" />
          <Circle cx={120} cy={44} r={4} fill="#10B981" />
        </G>
      );
    case "headphones":
      return (
        <G>
          <Path d="M43 92 Q40 30 100 30 Q160 30 157 92" fill="none" stroke="#7C3AED" strokeWidth={11} strokeLinecap="round" />
          <Path d="M52 62 Q64 38 100 37" fill="none" stroke="#C4B5FD" strokeWidth={3.5} strokeLinecap="round" />
          <Rect x={30} y={74} width={24} height={42} rx={12} fill="#EC4899" />
          <Rect x={146} y={74} width={24} height={42} rx={12} fill="#EC4899" />
          <Path d="M42 85 l3 6.5 7 1 -5 5 1 7 -6 -3.4 -6 3.4 1 -7 -5 -5 7 -1 Z" fill={GOLD} />
          <Path d="M158 85 l3 6.5 7 1 -5 5 1 7 -6 -3.4 -6 3.4 1 -7 -5 -5 7 -1 Z" fill={GOLD} />
          <Path d="M100 15 l4.6 9.6 10.4 1.4 -7.6 7.4 1.9 10.4 -9.3 -5 -9.3 5 1.9 -10.4 -7.6 -7.4 10.4 -1.4 Z" fill={GOLD} stroke={GOLD_DARK} strokeWidth={2} strokeLinejoin="round" />
        </G>
      );
    case "glasses":
      return (
        <G stroke="#7C2D12" strokeWidth={5} fill="#FFFFFF" fillOpacity={0.25}>
          <Circle cx={78} cy={90} r={18} />
          <Circle cx={122} cy={90} r={18} />
          <Line x1={96} y1={88} x2={104} y2={88} />
        </G>
      );
    case "sunglasses":
      return (
        <G>
          <Rect x={50} y={76} width={100} height={7} rx={3.5} fill="#F43F5E" />
          <Rect x={56} y={76} width={40} height={27} rx={11} fill="#1F2937" stroke="#F43F5E" strokeWidth={4} />
          <Rect x={104} y={76} width={40} height={27} rx={11} fill="#1F2937" stroke="#F43F5E" strokeWidth={4} />
          <Path d="M64 96 L76 82 M112 96 L124 82" stroke="#6B7280" strokeWidth={4} strokeLinecap="round" />
        </G>
      );
    case "bow-tie":
      return (
        <G>
          <Path d="M100 144 L74 131 L74 158 Z" fill="#EF4444" stroke="#EF4444" strokeWidth={5} strokeLinejoin="round" />
          <Path d="M100 144 L126 131 L126 158 Z" fill="#EF4444" stroke="#EF4444" strokeWidth={5} strokeLinejoin="round" />
          <Circle cx={100} cy={144} r={7} fill="#B91C1C" />
        </G>
      );
    case "scarf":
      return (
        <G>
          <Path d="M112 142 L132 178 L114 184 L102 146 Z" fill="#0EA5E9" />
          <Path d="M117 164 L129 160 M121 174 L133 170" stroke="#FFFFFF" strokeWidth={4} />
          <Path d="M62 132 Q100 156 138 132 L142 144 Q100 170 58 144 Z" fill="#38BDF8" />
        </G>
      );
    case "medal":
      return (
        <G>
          <Path d="M74 134 L100 164 L126 134" fill="none" stroke="#DC2626" strokeWidth={8} strokeLinejoin="round" />
          <Circle cx={100} cy={168} r={14} fill={GOLD} stroke={GOLD_DARK} strokeWidth={3} />
          <Path d="M100 159 l3 6 6 1 -4 4 1 6 -6 -3 -6 3 1 -6 -4 -4 6 -1 Z" fill="#FFF7D6" />
        </G>
      );
  }
}

// Baby pets are drawn smaller in the same picture, so growing up is easy to see
const STAGE_SCALE: Record<PetStage, number> = { baby: 0.74, junior: 0.87, grown: 1 };

/** Draws the pet and what it wears. All outfits fit all pets, because the head never changes. */
export const PetArt = memo(function PetArt({
  kind,
  stage,
  wearing = {},
  size,
}: {
  kind: PetKind;
  stage: PetStage;
  wearing?: PetState["wearing"];
  size: number;
}) {
  const coat = COATS[kind];
  const scale = STAGE_SCALE[stage];
  return (
    <Svg width={size} height={size} viewBox="0 -8 200 216">
      <G transform={`translate(${100 * (1 - scale)} ${204 * (1 - scale)}) scale(${scale})`}>
        <Ellipse cx={100} cy={201} rx={48} ry={5} fill="#000000" opacity={0.12} />
        <BehindBody kind={kind} coat={coat} stage={stage} />
        <Ears kind={kind} coat={coat} grown={stage === "grown"} />
        <Ellipse cx={100} cy={164} rx={40} ry={36} fill={coat.body} />
        <Ellipse cx={100} cy={170} rx={25} ry={25} fill={coat.belly} />
        <Ellipse cx={78} cy={196} rx={16} ry={8} fill={coat.dark} />
        <Ellipse cx={122} cy={196} rx={16} ry={8} fill={coat.dark} />
        <Ellipse cx={62} cy={156} rx={9} ry={16} fill={coat.body} transform="rotate(28 62 156)" />
        <Ellipse cx={138} cy={156} rx={9} ry={16} fill={coat.body} transform="rotate(-28 138 156)" />

        <Ellipse cx={100} cy={92} rx={58} ry={50} fill={coat.body} />
        {kind === "cat" && <Path d="M100 44 V58 M86 46 L89 58 M114 46 L111 58" stroke={coat.dark} strokeWidth={5} strokeLinecap="round" />}
        <Ellipse cx={100} cy={112} rx={25} ry={18} fill={coat.belly} />
        <Circle cx={78} cy={90} r={10} fill={INK} />
        <Circle cx={122} cy={90} r={10} fill={INK} />
        <Circle cx={81.5} cy={86} r={3.6} fill="#FFFFFF" />
        <Circle cx={125.5} cy={86} r={3.6} fill="#FFFFFF" />
        <Ellipse cx={59} cy={108} rx={8} ry={5} fill="#FF7A8A" opacity={0.45} />
        <Ellipse cx={141} cy={108} rx={8} ry={5} fill="#FF7A8A" opacity={0.45} />
        {kind === "dragon" ? (
          <Path d="M94 104 h0.1 M106 104 h0.1" stroke={coat.dark} strokeWidth={5} strokeLinecap="round" />
        ) : (
          <Ellipse cx={100} cy={104} rx={6} ry={4.5} fill={kind === "bunny" ? "#F48FB1" : INK} />
        )}
        <Path d="M89 112 Q94 120 100 113 Q106 120 111 112" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />

        {(["neck", "face", "head"] as const).map((slot) => {
          const id = wearing[slot];
          return id ? <OutfitArt key={slot} id={id} /> : null;
        })}
      </G>
      {stage === "grown" && (
        <G fill={GOLD}>
          <Path d="M18 52 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
          <Path d="M182 88 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" />
        </G>
      )}
    </Svg>
  );
});

/** One outfit by itself, for the shop. */
export function OutfitIcon({ id, slot, size }: { id: OutfitId; slot: "head" | "face" | "neck"; size: number }) {
  // Headphones reach down to the cheeks
  const viewBox = id === "headphones" ? "16 8 168 114" : slot === "head" ? "42 -10 132 84" : slot === "face" ? "44 56 112 68" : "48 122 104 68";
  return (
    <Svg width={size * 1.5} height={size} viewBox={viewBox}>
      <OutfitArt id={id} />
    </Svg>
  );
}
