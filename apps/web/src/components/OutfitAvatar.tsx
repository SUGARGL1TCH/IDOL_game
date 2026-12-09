import { useId } from 'react';
import type { MemberView, OutfitId } from '@label/shared-types';
import { getOutfitDefinition } from '@label/game-core';

const HAIR_COLORS = ['#221b2b', '#3a241e', '#6a402a', '#cfb27c', '#b7a6d9', '#17141f'];
const SKIN_TONES = ['#f4c7a5', '#e6ac84', '#c88961', '#8f5c41', '#f0d1b8'];
const SHOE_COLORS = ['#1b1724', '#221e2b', '#f2f0ea', '#b9bec7'];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

export function OutfitAvatar({
  member,
  outfitId,
  size = 'sm',
}: {
  member: Pick<MemberView, 'id' | 'name' | 'outfitId'>;
  outfitId?: OutfitId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const uid = useId().replace(/:/g, '');
  const id = outfitId ?? member.outfitId;
  const outfit = getOutfitDefinition(id);
  const seed = hash(`${member.id}:${member.name}`);
  const hair = HAIR_COLORS[seed % HAIR_COLORS.length]!;
  const skin = SKIN_TONES[(seed >> 3) % SKIN_TONES.length]!;
  const longHair = seed % 4 !== 0;
  const shoe = SHOE_COLORS[seed % SHOE_COLORS.length]!;
  const accent = outfit.accent;
  const secondary = outfit.secondary;
  const plaidId = `plaid-${uid}`;
  const fishnetId = `fishnet-${uid}`;
  const shineId = `shine-${uid}`;

  const outfitBottom = () => {
    switch (id) {
      case 'PREPPY':
        return (
          <>
            <path d="M34 125 L86 125 L93 154 L27 154 Z" fill={`url(#${plaidId})`} stroke="#17142f" strokeWidth="1.5" />
            <path d="M30 151 L90 151" stroke="#143f2e" strokeWidth="3" />
            <rect x="53" y="89" width="14" height="34" fill={secondary} />
            <path d="M60 93 L52 112 L60 108 L68 112 Z" fill="#183c2b" />
            <path d="M40 155 L46 155 L44 181 L38 181 Z M74 155 L80 155 L82 181 L76 181 Z" fill="#efece4" />
            <path d="M34 180 H49 V198 H31 Z M71 180 H86 V198 H68 Z" fill="#1b1724" stroke="#4a4350" strokeWidth="1" />
            <path d="M35 187 H48 M72 187 H85" stroke="#77717e" strokeWidth="1" />
          </>
        );
      case 'CYBER':
        return (
          <>
            <path d="M33 123 L87 123 L83 148 L37 148 Z" fill="#29233d" />
            <path d="M35 132 H85" stroke={accent} strokeWidth="2" />
            <path d="M39 148 L47 148 L44 179 L37 179 Z M73 148 L81 148 L84 179 L77 179 Z" fill="#211c2d" />
            <path d="M32 175 H51 V196 H30 Z M69 175 H88 V196 H67 Z" fill="#c8c9e8" stroke={accent} strokeWidth="2" />
            <path d="M35 187 H48 M72 187 H85" stroke="#f3f1ff" strokeWidth="1.5" />
            <path d="M33 103 L39 106 M87 103 L81 106" stroke={accent} strokeWidth="2" />
          </>
        );
      case 'ROYAL':
        return (
          <>
            <path d="M32 121 L88 121 L97 158 Q60 170 23 158 Z" fill={accent} stroke="#617fa6" strokeWidth="1" />
            <path d="M30 132 Q60 144 90 132" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="1.5" />
            <path d="M42 154 L46 154 L43 182 L38 182 Z M74 154 L78 154 L81 182 L76 182 Z" fill={skin} />
            <path d="M32 180 H50 L52 198 H29 Z M70 180 H88 L91 198 H68 Z" fill="#cdd7e5" stroke="#eef4ff" strokeWidth="1.5" />
            <path d="M55 82 L60 89 L65 82" fill="none" stroke="#e8efff" strokeWidth="2" />
          </>
        );
      case 'CAMPUS':
        return (
          <>
            <path d="M36 126 L84 126 L89 149 L31 149 Z" fill="#343d59" />
            <path d="M38 130 L82 130 M35 137 L85 137" stroke="#8e99b5" strokeWidth="1" />
            <path d="M39 148 L46 148 L44 179 L38 179 Z M74 148 L81 148 L83 179 L77 179 Z" fill="#e9e5df" />
            <path d="M32 176 H50 L51 192 H30 Z M70 176 H88 L90 192 H69 Z" fill="#f7f5f0" stroke="#c5c1b9" strokeWidth="1" />
            <path d="M34 146 H86" stroke="#17142f" strokeWidth="2" />
          </>
        );
      case 'NOIR':
        return (
          <>
            <path d="M34 123 L86 123 L91 148 L29 148 Z" fill="#17141f" />
            <path d="M37 147 L47 147 L46 181 L39 181 Z M73 147 L83 147 L84 181 L77 181 Z" fill={`url(#${fishnetId})`} />
            <path d="M32 179 H51 L53 198 H29 Z M69 179 H88 L91 198 H67 Z" fill="#0f0c14" stroke="#4d2935" strokeWidth="1.5" />
            <path d="M34 132 H86" stroke={accent} strokeWidth="3" />
            <circle cx="60" cy="137" r="3" fill={secondary} />
          </>
        );
      case 'PASTEL':
        return (
          <>
            <path d="M35 121 L85 121 L92 151 L28 151 Z" fill={accent} />
            <path d="M30 149 H91" stroke={secondary} strokeWidth="3" />
            <path d="M39 149 L46 149 L44 181 L38 181 Z M74 149 L81 149 L83 181 L77 181 Z" fill={skin} />
            <path d="M32 179 H51 L52 197 H29 Z M69 179 H88 L91 197 H68 Z" fill={secondary} stroke="#d7cbd2" strokeWidth="1.5" />
            <path d="M36 95 L28 99 L31 137 L39 136 Z M84 95 L92 99 L89 137 L81 136 Z" fill={accent} stroke="#d888a7" strokeWidth="1" />
            <path d="M52 93 Q60 101 68 93" fill="none" stroke={secondary} strokeWidth="2" />
          </>
        );
      case 'DENIM':
        return (
          <>
            <path d="M35 124 L85 124 L86 146 L34 146 Z" fill={accent} />
            <path d="M36 146 L48 146 L46 193 L36 193 Z M72 146 L84 146 L85 193 L74 193 Z" fill="#8db2d2" stroke="#5c82a4" strokeWidth="1" />
            <path d="M33 148 H87" stroke="#d8e9f5" strokeWidth="2" />
            <path d="M60 127 V145 M49 127 V145 M71 127 V145" stroke="#d8e9f5" strokeWidth="1" />
            <path d="M32 191 H51 L52 204 H30 Z M69 191 H88 L90 204 H68 Z" fill="#eef3f8" stroke="#bcc8d4" strokeWidth="1" />
            <path d="M34 99 Q60 116 86 99" fill="none" stroke="#d7e8f7" strokeWidth="2" />
          </>
        );
      case 'PUNK':
        return (
          <>
            <path d="M34 122 L86 122 L88 159 L32 159 Z" fill="#333139" stroke="#17142f" strokeWidth="1" />
            <path d="M36 158 L48 158 L47 191 L34 191 Z M72 158 L84 158 L87 191 L73 191 Z" fill="#4a4851" stroke="#2a2830" strokeWidth="1" />
            <path d="M35 168 L47 168 M73 168 L85 168" stroke="#77737f" strokeWidth="1" />
            <path d="M33 190 H52 L54 203 H31 Z M68 190 H87 L90 203 H66 Z" fill="#16131d" stroke="#4c4653" strokeWidth="1" />
            <path d="M36 130 H84" stroke="#0f0d13" strokeWidth="4" />
            <path d="M44 130 L40 143 M68 130 L72 143" stroke="#a6a0ae" strokeWidth="1.5" />
          </>
        );
      case 'ICE':
        return (
          <>
            <path d="M35 120 L85 120 L96 154 Q60 166 24 154 Z" fill={secondary} stroke={accent} strokeWidth="1.5" />
            <path d="M31 139 Q60 154 89 139" fill="none" stroke={accent} strokeWidth="2" />
            <path d="M29 149 Q60 164 91 149" fill="none" stroke="#eef4ff" strokeWidth="1.5" />
            <path d="M40 154 L46 154 L43 181 L37 181 Z M74 154 L80 154 L83 181 L77 181 Z" fill={skin} />
            <path d="M32 179 H50 L52 199 H29 Z M70 179 H88 L91 199 H68 Z" fill="#dbe7f4" stroke="#ffffff" strokeWidth="2" />
            <path d="M54 84 L60 90 L66 84" fill="none" stroke={accent} strokeWidth="2" />
          </>
        );
      default:
        return (
          <>
            <path d="M35 122 L85 122 L86 145 L34 145 Z" fill="#d8d5cf" />
            <path d="M36 143 L49 143 L47 191 L36 191 Z M71 143 L84 143 L85 191 L74 191 Z" fill="#8b8798" />
            <path d="M33 190 H50 L51 202 H31 Z M69 190 H87 L89 202 H68 Z" fill="#f7f4ec" stroke="#b9b4a9" strokeWidth="1" />
            <path d="M39 101 Q60 110 81 101" fill="none" stroke="#b7b2a7" strokeWidth="1.5" />
          </>
        );
    }
  };

  return (
    <div className={`outfit-avatar outfit-${size}`} aria-label={`${member.name} wearing ${outfit.name}`}>
      <svg viewBox="0 0 120 210" role="img">
        <defs>
          <pattern id={plaidId} width="9" height="9" patternUnits="userSpaceOnUse">
            <rect width="9" height="9" fill="#2e5b42" />
            <path d="M0 2 H9 M0 7 H9 M2 0 V9 M7 0 V9" stroke="#a7c37f" strokeWidth="1" opacity="0.7" />
            <path d="M0 4.5 H9" stroke="#e9e3ce" strokeWidth="0.6" opacity="0.5" />
          </pattern>
          <pattern id={fishnetId} width="7" height="7" patternUnits="userSpaceOnUse">
            <rect width="7" height="7" fill="#211b25" />
            <path d="M0 0 L7 7 M7 0 L0 7" stroke="#6d5f70" strokeWidth="0.6" opacity="0.8" />
          </pattern>
          <linearGradient id={shineId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <ellipse cx="60" cy="202" rx="33" ry="6" fill="rgba(23,20,47,0.18)" />

        {/* Back hair */}
        {longHair ? (
          <path
            d={`M34 50 Q27 13 60 13 Q93 13 86 50 L92 129 Q78 140 60 136 Q42 140 28 129 Z`}
            fill={hair}
          />
        ) : (
          <path d="M35 49 Q30 17 60 17 Q90 17 85 49 L84 77 Q60 87 36 77 Z" fill={hair} />
        )}

        {/* Legs / outfit lower */}
        {outfitBottom()}

        {/* Torso and top */}
        <path d="M41 88 Q60 79 79 88 L86 123 L34 123 Z" fill={id === 'CYBER' ? accent : secondary} stroke="#17142f" strokeWidth="1" opacity={id === 'CYBER' ? 0.9 : 1} />
        {id === 'PREPPY' && <path d="M41 91 Q60 82 79 91 L80 123 H40 Z" fill={secondary} />}
        {id === 'CYBER' && (
          <>
            <path d="M41 92 Q60 84 79 92 L81 116 H39 Z" fill={accent} />
            <path d="M43 92 L35 110 M77 92 L85 110" stroke="#c9c1ff" strokeWidth="2" />
          </>
        )}
        {id === 'NOIR' && (
          <>
            <path d="M41 91 Q60 84 79 91 L81 117 H39 Z" fill="#1d1822" />
            <path d="M45 92 L39 112 M75 92 L81 112" stroke="#5b455a" strokeWidth="1" />
          </>
        )}
        {id === 'CAMPUS' && (
          <>
            <path d="M41 91 Q60 82 79 91 L82 126 L35 126 Z" fill="#28364f" />
            <path d="M51 88 L60 107 L69 88" fill={secondary} />
            <path d="M60 106 L54 119 L66 119 Z" fill="#28364f" />
          </>
        )}
        {id === 'PASTEL' && (
          <>
            <path d="M41 91 Q60 82 79 91 L82 125 L36 125 Z" fill="#fff3f8" />
            <path d="M40 93 Q60 86 80 93 L82 116 L74 116 L72 100 L48 100 L46 116 L38 116 Z" fill={accent} />
          </>
        )}
        {id === 'PUNK' && (
          <>
            <path d="M43 92 Q60 85 77 92 L79 118 H41 Z" fill="#1f1d24" />
            <path d="M44 98 H76" stroke="#77737f" strokeWidth="1" />
          </>
        )}
        {id === 'ICE' && (
          <>
            <path d="M42 91 Q60 82 78 91 L80 119 H40 Z" fill="#ffffff" />
            <path d="M42 99 Q60 108 78 99" fill="none" stroke={accent} strokeWidth="1.5" />
          </>
        )}

        {/* Arms */}
        <path d="M41 91 Q33 93 31 111 L26 132 L34 135 L42 114 L45 98 Z" fill={skin} stroke="#17142f" strokeWidth="0.8" />
        <path d="M79 91 Q87 93 89 111 L94 132 L86 135 L78 114 L75 98 Z" fill={skin} stroke="#17142f" strokeWidth="0.8" />
        {id === 'PREPPY' && (
          <>
            <path d="M39 93 Q34 95 33 108 L31 122 L38 123 L43 104 Z" fill={secondary} />
            <path d="M81 93 Q86 95 87 108 L89 122 L82 123 L77 104 Z" fill={secondary} />
          </>
        )}
        {id === 'CAMPUS' && (
          <>
            <path d="M40 92 Q32 93 32 109 L28 127 L36 129 L43 108 Z" fill="#28364f" />
            <path d="M80 92 Q88 93 88 109 L92 127 L84 129 L77 108 Z" fill="#28364f" />
          </>
        )}

        {/* Neck and head */}
        <rect x="53" y="72" width="14" height="13" rx="5" fill={skin} />
        <ellipse cx="60" cy="53" rx="24" ry="26" fill={skin} />
        <ellipse cx="37" cy="57" rx="3" ry="5" fill={skin} />
        <ellipse cx="83" cy="57" rx="3" ry="5" fill={skin} />

        {/* Hair front */}
        <path d="M36 47 Q40 20 60 20 Q80 20 84 47 Q73 40 65 27 Q62 39 51 44 Q44 41 36 47 Z" fill={hair} />
        {longHair && (
          <>
            <path d="M35 42 Q28 60 32 82 Q38 78 38 51 Z" fill={hair} />
            <path d="M85 42 Q92 60 88 82 Q82 78 82 51 Z" fill={hair} />
          </>
        )}
        <path d="M44 28 Q52 16 67 20 Q57 27 44 45 Z" fill={`url(#${shineId})`} opacity="0.35" />

        {/* Face */}
        <ellipse cx="50" cy="57" rx="4.5" ry="5.6" fill="#2a1f35" />
        <ellipse cx="70" cy="57" rx="4.5" ry="5.6" fill="#2a1f35" />
        <circle cx="51.5" cy="55" r="1.5" fill="#fff" />
        <circle cx="71.5" cy="55" r="1.5" fill="#fff" />
        <path d="M45 66 Q50 69 54 66 M66 66 Q70 69 75 66" fill="none" stroke="#2a1f35" strokeWidth="1" />
        <ellipse cx="43" cy="64" rx="5" ry="2.5" fill="#ef8c9f" opacity="0.4" />
        <ellipse cx="77" cy="64" rx="5" ry="2.5" fill="#ef8c9f" opacity="0.4" />
        <path d="M57 70 Q60 73 63 70" fill="none" stroke="#b44461" strokeWidth="1.2" />

        {/* Outfit accessories */}
        {id === 'PREPPY' && (
          <>
            <path d="M39 93 L34 112 L39 113 L44 96 Z" fill="#1e4d37" />
            <path d="M81 93 L86 112 L81 113 L76 96 Z" fill="#1e4d37" />
          </>
        )}
        {id === 'CYBER' && (
          <>
            <path d="M48 92 V122 M72 92 V122" stroke="#d6d0ff" strokeWidth="1.2" />
            <circle cx="60" cy="92" r="2.2" fill="#d6d0ff" />
          </>
        )}
        {id === 'CAMPUS' && (
          <>
            <path d="M39 38 Q60 20 81 38 L85 45 Q60 32 35 45 Z" fill="#242d44" />
            <rect x="32" y="42" width="7" height="13" rx="3" fill="#242d44" />
            <rect x="81" y="42" width="7" height="13" rx="3" fill="#242d44" />
          </>
        )}
        {id === 'NOIR' && (
          <>
            <path d="M50 72 H70" stroke="#17111b" strokeWidth="3" />
            <circle cx="60" cy="73" r="2" fill={accent} />
            <path d="M41 98 L36 109 L39 111 L44 101 Z M79 98 L84 109 L81 111 L76 101 Z" fill="#2a222e" />
          </>
        )}
        {id === 'PASTEL' && (
          <>
            <path d="M46 90 Q60 98 74 90" fill="none" stroke="#f7d6e4" strokeWidth="1.5" />
            <path d="M60 62 Q64 58 68 62 Q64 66 60 62 Z" fill="#f4a7c3" opacity="0.8" />
          </>
        )}
        {id === 'PUNK' && (
          <>
            <path d="M38 128 L50 145 L46 148 L34 132 Z" fill="#8c8694" opacity="0.8" />
            <path d="M43 98 H77" stroke="#5a5560" strokeWidth="1" />
          </>
        )}
        {id === 'ROYAL' && <circle cx="60" cy="128" r="2.5" fill="#f7fbff" />}
        {id === 'ICE' && (
          <>
            <path d="M32 52 L36 48 L39 52 L35 56 Z M84 52 L80 48 L77 52 L81 56 Z" fill="#ffffff" opacity="0.8" />
            <path d="M57 31 L60 26 L63 31 L60 36 Z" fill="#ffffff" opacity="0.6" />
          </>
        )}
      </svg>
    </div>
  );
}
