/* ==========================================================================
   A line-art Xbox 360 pad for the Controller screen fallback.

   This is a reference drawing, in the spirit of RPCS3's pad diagram: every
   control is an outline, the active row from the list glows green, and a
   mouse click on a control starts the same rebind as its row. Keyboard users
   use the list; the drawing is aria-hidden so it adds no duplicate stops.
   ========================================================================== */

const BODY =
  "M 380 72 C 345 72 314 78 282 88 C 235 102 192 112 154 134 " +
  "C 98 166 66 220 64 282 C 62 344 86 404 132 426 " +
  "C 174 446 218 430 248 394 C 276 360 296 330 326 316 " +
  "C 344 308 362 304 380 304 C 398 304 416 308 434 316 " +
  "C 464 330 484 360 512 394 C 542 430 586 446 628 426 " +
  "C 674 404 698 344 696 282 C 694 220 662 166 606 134 " +
  "C 568 112 525 102 478 88 C 446 78 415 72 380 72 Z";

const PAD_LABELS = {
  lefttrigger: "LT",
  righttrigger: "RT",
  leftshoulder: "LB",
  rightshoulder: "RB"
} as const;

function keyClass(active: string | null, id: string) {
  return `x1-lab-pad-key${active === id ? " is-active" : ""}`;
}

export function ControllerDiagram({
  active,
  onPick
}: {
  active: string | null;
  onPick: (output: string) => void;
}) {
  return (
    <svg
      className="x1-lab-pad"
      viewBox="0 0 760 460"
      role="presentation"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="lab-pad-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.18" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="380" cy="440" rx="270" ry="14" fill="currentColor" opacity="0.08" />
      <path d={BODY} fill="currentColor" fillOpacity="0.025" stroke="currentColor" strokeWidth="2.2" />
      <path d={BODY} fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="7" />

      {/* Shoulders and triggers. */}
      <g className={keyClass(active, "lefttrigger")} onClick={() => onPick("lefttrigger")}>
        <rect x="116" y="24" width="92" height="30" rx="15" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="162" y="44" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700" letterSpacing="1">{PAD_LABELS.lefttrigger}</text>
      </g>
      <g className={keyClass(active, "righttrigger")} onClick={() => onPick("righttrigger")}>
        <rect x="552" y="24" width="92" height="30" rx="15" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="598" y="44" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700" letterSpacing="1">{PAD_LABELS.righttrigger}</text>
      </g>
      <g className={keyClass(active, "leftshoulder")} onClick={() => onPick("leftshoulder")}>
        <rect x="184" y="66" width="92" height="20" rx="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="230" y="80" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700" letterSpacing="1">{PAD_LABELS.leftshoulder}</text>
      </g>
      <g className={keyClass(active, "rightshoulder")} onClick={() => onPick("rightshoulder")}>
        <rect x="484" y="66" width="92" height="20" rx="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="530" y="80" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700" letterSpacing="1">{PAD_LABELS.rightshoulder}</text>
      </g>

      {/* Sticks. */}
      <g className={keyClass(active, "leftstick")} onClick={() => onPick("leftstick")}>
        <circle cx="235" cy="215" r="43" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="235" cy="215" r="33" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="235" cy="215" r="20" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="1.4" />
      </g>
      <g className={keyClass(active, "rightstick")} onClick={() => onPick("rightstick")}>
        <circle cx="520" cy="290" r="43" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="520" cy="290" r="33" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="520" cy="290" r="20" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="1.4" />
      </g>

      {/* D-pad: four independent arms. */}
      <g className={keyClass(active, "dpup")} onClick={() => onPick("dpup")}>
        <rect x="287" y="250" width="26" height="38" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      </g>
      <g className={keyClass(active, "dpdown")} onClick={() => onPick("dpdown")}>
        <rect x="287" y="288" width="26" height="38" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      </g>
      <g className={keyClass(active, "dpleft")} onClick={() => onPick("dpleft")}>
        <rect x="249" y="277" width="38" height="26" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      </g>
      <g className={keyClass(active, "dpright")} onClick={() => onPick("dpright")}>
        <rect x="313" y="277" width="38" height="26" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      </g>
      <circle cx="300" cy="290" r="17" fill="none" stroke="currentColor" strokeWidth="1.4" />

      {/* Face buttons. */}
      {(
        [
          ["y", 540, 175, "Y"],
          ["x", 508, 207, "X"],
          ["b", 572, 207, "B"],
          ["a", 540, 239, "A"]
        ] as const
      ).map(([id, x, y, label]) => (
        <g key={id} className={keyClass(active, id)} onClick={() => onPick(id)}>
          <circle cx={x} cy={y} r="20" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <text x={x} y={y + 5} textAnchor="middle" fill="currentColor" fontSize="14" fontWeight="800">{label}</text>
        </g>
      ))}

      {/* Guide, Back and Start. */}
      <g className={keyClass(active, "guide")} onClick={() => onPick("guide")}>
        <circle cx="380" cy="140" r="31" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <path
          d="M 368 129 L 392 151 M 392 129 L 368 151"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>
      <g className={keyClass(active, "back")} onClick={() => onPick("back")}>
        <circle cx="335" cy="185" r="14" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M 340 180 L 332 185 L 340 190" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className={keyClass(active, "start")} onClick={() => onPick("start")}>
        <circle cx="425" cy="185" r="14" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M 420 180 L 428 185 L 420 190" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Soft guide haze, under the buttons. */}
      <circle cx="380" cy="140" r="46" fill="url(#lab-pad-halo)" opacity="0.4" />
    </svg>
  );
}
